// Runs the files that get uploaded, against stand-ins for Amazon's services and the emulators.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, generateKeyPairSync } from "node:crypto";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { Timestamp } from "firebase-admin/firestore";
import { richText } from "../../src/lib/richText.ts";
import { addAdmin, client, db, readLeft, reset, setLeft, tokenFor } from "./local.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const load = createRequire(import.meta.url);
const googleKey = JSON.stringify({
  type: "service_account", project_id: client.firebaseProject, client_email: "email@demo-take2.iam.gserviceaccount.com",
  private_key: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }),
});
const settings: Record<string, string> = {
  "/email/take2/google-key": googleKey, "/email/take2/stripe-key": "rk_test_x", "/email/take2/stripe-webhook": "whsec_x",
  "/email/take2/unsubscribe": "secret", "/email/take2/only-to": "luca@x.co",
};
const emailed: any[] = [];
const queued: any[] = [];
let amazon: Server;
let web: any, worker: any, events: any;

before(async () => {
  await reset();
  amazon = createServer((request, response) => {
    let body = "";
    request.on("data", (part) => { body += part; }).on("end", () => {
      const target = String(request.headers["x-amz-target"] ?? "");
      const input = body ? JSON.parse(body) : {};
      let reply: unknown = {};
      if (target === "AmazonSSM.GetParameters") {
        reply = { Parameters: input.Names.filter((name: string) => settings[name]).map((Name: string) => ({ Name, Value: settings[Name] })), InvalidParameters: input.Names.filter((name: string) => !settings[name]) };
      } else if (target === "AmazonSQS.SendMessage") {
        queued.push(input);
        reply = { MessageId: "1", MD5OfMessageBody: createHash("md5").update(input.MessageBody).digest("hex") };
      } else if (request.url === "/v2/email/account") {
        reply = { ProductionAccessEnabled: true, SendingEnabled: true, SendQuota: { Max24HourSend: 50000, SentLast24Hours: 0, MaxSendRate: 14 } };
      } else if (request.url === "/v2/email/outbound-bulk-emails") {
        emailed.push(input);
        reply = { BulkEmailEntryResults: input.BulkEmailEntries.map(() => ({ Status: "SUCCESS", MessageId: "m" })) };
      } else {
        response.statusCode = 404;
      }
      response.setHeader("content-type", "application/json").end(JSON.stringify(reply));
    });
  });
  await new Promise<void>((resolve) => { amazon.listen(0, "127.0.0.1", resolve); });
  const address = `http://127.0.0.1:${(amazon.address() as AddressInfo).port}`;
  Object.assign(process.env, {
    CLIENT: JSON.stringify(client), QUEUE_URL: `${address}/queue.fifo`, WEB_URL: "https://x.on.aws/", AWS_REGION: "us-east-2",
    AWS_ACCESS_KEY_ID: "local", AWS_SECRET_ACCESS_KEY: "local", AWS_ENDPOINT_URL: address,
  });
  delete process.env.AWS_PROFILE;
  execFileSync("node", ["build.mjs"], { cwd: root });
  [web, worker, events] = ["web", "worker", "events"].map((name) => load(`${root}build/${name}/index.js`).handler);
});
after(async () => { amazon.close(); await db.terminate(); });

const post = async (path: string, body: unknown, authorization: string) =>
  web({ rawPath: path, requestContext: { http: { method: "POST" }, domainName: "x.on.aws" }, headers: { authorization }, body: JSON.stringify(body), isBase64Encoded: false });

test("a send goes from the page to the queue to Amazon, and the lock holds", async () => {
  await Promise.all([addAdmin("ana@x.co"), setLeft(10), ...["ana@x.co", "luca@x.co"].map((email) =>
    db.collection("signups").add({ firstName: "A", lastName: "B", email, phone: "", createdAt: Timestamp.now() }))]);
  const id = "3f0c8f0e-6d53-4b0a-9f0e-2f4e6f1f7a10";
  const draft = { subject: "Hello", message: richText("Hi"), signature: null, buttonLabel: "", buttonLink: "" };
  const reply = await post("/send", { id, draft, to: null, expected: 2 }, await tokenFor("ana@x.co"));
  assert.deepEqual([reply.statusCode, reply.body], [200, JSON.stringify({ status: "started", count: 2 })]);
  assert.deepEqual([queued.length, queued[0].MessageBody, queued[0].MessageGroupId], [1, id, "send"]);
  assert.equal(emailed.length, 0, "the page doesn't wait for the emails to go");

  await worker({ Records: [{ body: id }] });
  assert.deepEqual(emailed.flatMap((sent) => sent.BulkEmailEntries.map((entry: any) => entry.Destination.ToAddresses[0])), ["luca@x.co"]);
  assert.match(emailed[0].BulkEmailEntries[0].ReplacementHeaders[0].Value, /^<https:\/\/x\.on\.aws\/unsubscribe\?e=/);
  assert.equal(await readLeft(), 9);
});

test("a bounce report blocks the address", async () => {
  await events({ Records: [{ Sns: { Timestamp: "2026-12-30T12:00:00.000Z", Message: JSON.stringify({ eventType: "Bounce", bounce: { bounceType: "Permanent", bouncedRecipients: [{ emailAddress: "gone@x.co" }] } }) } }] });
  const saved = (await db.collection("emailBlocked").get()).docs.map((item) => item.data());
  assert.deepEqual(saved.map(({ email, reason, at }) => [email, reason, at.toDate().toISOString()]), [["gone@x.co", "bounced", "2026-12-30T12:00:00.000Z"]]);
});

test("someone without a sign-in is turned away", async () => {
  assert.equal((await post("/buy", { emails: 5000 }, "Bearer nope")).statusCode, 401);
});

test("changing the lock works straight away, in both directions", async () => {
  await Promise.all([setLeft(10), addAdmin("bo@x.co")]);
  const authorization = await tokenFor("bo@x.co");
  const draft = { subject: "Lock", message: richText("Hi"), signature: null, buttonLabel: "", buttonLink: "" };
  const reached = () => emailed.splice(0).flatMap((sent) => sent.BulkEmailEntries.map((entry: any) => entry.Destination.ToAddresses[0]));
  const send = async () => {
    const id = crypto.randomUUID();
    await post("/send", { id, draft, to: null, expected: 2 }, authorization);
    await worker({ Records: [{ body: id }] });
    return reached();
  };
  const test = async () => { const { body } = await post("/test", { draft, to: ["bo@x.co"] }, authorization); return [JSON.parse(body).sent, reached()]; };
  reached();
  try {
    assert.deepEqual([await send(), await test()], [["luca@x.co"], [0, []]]);
    settings["/email/take2/only-to"] = "everyone";
    assert.deepEqual([await send(), await test()], [["ana@x.co", "luca@x.co"], [1, ["bo@x.co"]]]);
    settings["/email/take2/only-to"] = "luca@x.co";
    assert.deepEqual([await send(), await test()], [["luca@x.co"], [0, []]]);
  } finally {
    settings["/email/take2/only-to"] = "luca@x.co";
  }
});
