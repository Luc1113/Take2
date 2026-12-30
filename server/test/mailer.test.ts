import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { richText } from "../../src/lib/richText.ts";
import { carefulSes, lockTo, NoAnswer, Rejected, sesMailer, withLock, type Mailer } from "../src/mailer.ts";
import type { Client } from "../src/client.ts";

const client: Client = { id: "take2", name: "Take 2", siteUrl: "https://take2company.com", from: "connect@take2company.com", firebaseProject: "demo-take2" };
const draft = { subject: "Hello", message: richText("Hi {{name}}"), signature: null, buttonLabel: "", buttonLink: "" };
const link = (email: string) => `https://x.on.aws/unsubscribe?e=${email}`;
/** Stands in for Amazon's client: records what it was asked and answers with `reply`. */
function amazon(reply: (input: any, name: string) => unknown) {
  const asked: { name: string; input: any }[] = [];
  const ses = { send: async (command: any) => { const name = command.constructor.name; asked.push({ name, input: command.input }); return reply(command.input, name); } };
  return { asked, mailer: sesMailer(ses as any, client, link) };
}
const statuses = (...list: string[]) => () => ({ BulkEmailEntryResults: list.map((Status) => ({ Status })) });
const fails = (error: object) => amazon(() => { throw Object.assign(new Error("no"), error); }).mailer.send(draft, ["ana@x.co", "bo@x.co"]);

test("one request emails everyone, each with their own way to unsubscribe", async () => {
  const { asked, mailer } = amazon(statuses("SUCCESS", "SUCCESS"));
  assert.deepEqual(await mailer.send(draft, ["ana@x.co", "bo@x.co"]), ["sent", "sent"]);
  assert.equal(asked.length, 1);
  const { input } = asked[0];
  assert.equal(input.FromEmailAddress, "Take 2 <connect@take2company.com>");
  assert.deepEqual(input.ReplyToAddresses, ["connect@take2company.com"]);
  assert.equal(input.ConfigurationSetName, "take2-email");
  assert.deepEqual(input.BulkEmailEntries.map((entry: any) => entry.Destination), [{ ToAddresses: ["ana@x.co"] }, { ToAddresses: ["bo@x.co"] }]);
  for (const [index, email] of ["ana@x.co", "bo@x.co"].entries()) {
    const entry = input.BulkEmailEntries[index];
    assert.deepEqual(JSON.parse(entry.ReplacementEmailContent.ReplacementTemplate.ReplacementTemplateData), { unsubscribe: link(email) });
    assert.deepEqual(entry.ReplacementHeaders, [
      { Name: "List-Unsubscribe", Value: `<${link(email)}>` }, { Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" },
    ]);
  }
  const { TemplateContent, TemplateData } = input.DefaultContent.Template;
  assert.equal(TemplateContent.Subject, "Hello");
  assert.deepEqual(TemplateContent.Html.match(/\{\{.*?\}\}/g), ["{{unsubscribe}}"]);
  assert.deepEqual(TemplateContent.Text.match(/\{\{.*?\}\}/g), ["{{unsubscribe}}"]);
  assert.deepEqual(JSON.parse(TemplateData), { unsubscribe: "https://take2company.com" });
});

test("each person's result is their own", async () => {
  const { mailer } = amazon(statuses("SUCCESS", "ACCOUNT_THROTTLED", "TRANSIENT_FAILURE", "MESSAGE_REJECTED", "FAILED"));
  assert.deepEqual(await mailer.send(draft, ["a@x.co", "b@x.co", "c@x.co", "d@x.co", "e@x.co"]), ["sent", "busy", "busy", "refused", "refused"]);
});

test("when Amazon says to slow down, everyone waits", async () => {
  assert.deepEqual(await fails({ name: "TooManyRequestsException", $metadata: { httpStatusCode: 429 } }), ["busy", "busy"]);
  assert.deepEqual(await fails({ name: "ThrottlingException", $metadata: { httpStatusCode: 400 } }), ["busy", "busy"]);
});

test("when Amazon can't read a request, it says so, because one address could be the reason", async () => {
  for (const name of ["BadRequestException", "MessageRejected"]) await assert.rejects(fails({ name, $metadata: { httpStatusCode: 400 } }), Rejected);
});

test("when Amazon won't let this account send, everyone is refused", async (context) => {
  context.mock.method(console, "error", () => {});
  assert.deepEqual(await fails({ name: "AccessDeniedException", $metadata: { httpStatusCode: 403 } }), ["refused", "refused"]);
  assert.deepEqual(await fails({ name: "SendingPausedException", $metadata: { httpStatusCode: 400 } }), ["refused", "refused"]);
});

test("if Amazon never answers, it gives up in time and doesn't ask again", { timeout: 8000 }, async () => {
  let asked = 0;
  const silent = createServer(() => { asked += 1; });
  await new Promise<void>((resolve) => { silent.listen(0, "127.0.0.1", resolve); });
  const ses = carefulSes(400, { region: "us-east-2", endpoint: `http://127.0.0.1:${(silent.address() as AddressInfo).port}`, credentials: { accessKeyId: "local", secretAccessKey: "local" } });
  try {
    await assert.rejects(sesMailer(ses, client, link).send(draft, ["ana@x.co"]), NoAnswer);
    assert.equal(asked, 1);
  } finally {
    silent.closeAllConnections();
    silent.close();
  }
});

test("when there's no clear answer, it says so instead of guessing", async () => {
  await assert.rejects(fails({ name: "TimeoutError" }), NoAnswer);
  await assert.rejects(fails({ name: "InternalServiceErrorException", $metadata: { httpStatusCode: 500 } }), NoAnswer);
  await assert.rejects(amazon(statuses("SUCCESS")).mailer.send(draft, ["a@x.co", "b@x.co"]), NoAnswer);
});

test("limits come from Amazon", async () => {
  const { mailer } = amazon(() => ({ ProductionAccessEnabled: true, SendingEnabled: true, SendQuota: { Max24HourSend: 50000, SentLast24Hours: 120, MaxSendRate: 14 } }));
  assert.deepEqual(await mailer.limits(), { approved: true, perSecond: 14, leftToday: 49880 });
  const waiting = amazon(() => ({ ProductionAccessEnabled: false, SendingEnabled: true, SendQuota: { Max24HourSend: 200, SentLast24Hours: 0, MaxSendRate: 1 } }));
  assert.equal((await waiting.mailer.limits()).approved, false);
  const paused = amazon(() => ({ ProductionAccessEnabled: true, SendingEnabled: false, SendQuota: { Max24HourSend: 200, SentLast24Hours: 0, MaxSendRate: 1 } }));
  assert.equal((await paused.mailer.limits()).approved, false);
});

test("the test lock only lets the allowed address through", async () => {
  const emailed: string[][] = [];
  const mailer: Mailer = { limits: async () => ({ approved: true, perSecond: 14, leftToday: 100 }), send: async (_, people) => { emailed.push(people); return people.map(() => "sent" as const); } };
  const locked = lockTo(mailer, ["Luca@x.co"]);
  assert.deepEqual(await locked.send(draft, ["ana@x.co", "luca@x.co", "bo@x.co"]), ["refused", "sent", "refused"]);
  assert.deepEqual(emailed, [["luca@x.co"]]);
  assert.deepEqual(await locked.send(draft, ["ana@x.co"]), ["refused"]);
  assert.equal(emailed.length, 1, "Amazon isn't asked at all");
});

test("an empty lock lets nobody through", async () => {
  const { asked, mailer } = amazon(statuses("SUCCESS"));
  assert.deepEqual(await lockTo(mailer, []).send(draft, ["ana@x.co"]), ["refused"]);
  assert.equal(asked.length, 0);
});

test("the test lock works before Amazon approves the account", async () => {
  const { mailer } = amazon(() => ({ ProductionAccessEnabled: false, SendingEnabled: true, SendQuota: { Max24HourSend: 200, SentLast24Hours: 0, MaxSendRate: 1 } }));
  assert.deepEqual(await lockTo(mailer, ["luca@x.co"]).limits(), { approved: true, perSecond: 1, leftToday: 200 });
});

test("the lock setting: missing locks everyone out, an address allows it, and only \"everyone\" opens it", async () => {
  const people = ["ana@x.co", "luca@x.co"];
  const through = async (setting?: string) => withLock(amazon((input) => ({ BulkEmailEntryResults: input.BulkEmailEntries.map(() => ({ Status: "SUCCESS" })) })).mailer, setting).send(draft, people);
  assert.deepEqual(await through(undefined), ["refused", "refused"]);
  assert.deepEqual(await through(""), ["refused", "refused"]);
  assert.deepEqual(await through("luca@x.co"), ["refused", "sent"]);
  assert.deepEqual(await through("luca@x.co, ana@x.co"), ["sent", "sent"]);
  assert.deepEqual(await through("everyone"), ["sent", "sent"]);
});
