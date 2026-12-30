import { test } from "node:test";
import assert from "node:assert/strict";
import { richText } from "../../src/lib/richText.ts";
import { answer, type Services } from "../src/routes.ts";
import { unsubscribeUrl } from "../src/blocked.ts";
import type { Client } from "../src/client.ts";

const client: Client = { id: "take2", name: "Take 2", siteUrl: "https://take2company.com", from: "connect@take2company.com", firebaseProject: "demo-take2" };
const ana = { email: "ana@x.co", name: "Ana" };
const draft = { subject: " Hello ", message: richText("Hi"), signature: null, buttonLabel: "", buttonLink: "" };
const clean = { ...draft, subject: "Hello" };
const ID = "3f0c8f0e-6d53-4b0a-9f0e-2f4e6f1f7a10";
const SECRET = "secret";

function services(over: Partial<Services> = {}) {
  const calls: unknown[][] = [];
  const note = (name: string, result?: unknown) => async (...given: unknown[]) => { calls.push([name, ...given]); return result; };
  const all = {
    client, unsubscribeSecret: SECRET, whoIs: async (header?: string) => (header === "Bearer good" ? ana : null),
    buy: note("buy", "https://checkout.stripe.com/x"), readPayment: () => null, addPurchase: note("addPurchase", true),
    sendTest: note("sendTest", { status: "done", sent: 2, refused: 0, unsure: 0 }), startSend: note("startSend", { status: "started", count: 3 }), resumeSend: note("resumeSend", true), block: note("block"), ...over,
  } as unknown as Services;
  return { calls, all };
}
const request = (method: string, path: string, { body, headers = {}, query = {}, base64 = false }: { body?: string; headers?: Record<string, string>; query?: Record<string, string>; base64?: boolean } = {}) =>
  ({ rawPath: path, requestContext: { http: { method }, domainName: "x.on.aws" }, headers, queryStringParameters: query, body, isBase64Encoded: base64 });
const post = (path: string, body: unknown, authorization = "Bearer good") => request("POST", path, { body: JSON.stringify(body), headers: { authorization } });

test("buying, testing and sending all need an admin", async () => {
  const { calls, all } = services();
  for (const path of ["/buy", "/test", "/send", "/resume"]) {
    assert.equal((await answer(all, post(path, { emails: 5000, draft, id: ID, to: null, expected: 3 }, "Bearer bad"))).statusCode, 401, path);
    assert.equal((await answer(all, request("POST", path, { body: "{}" }))).statusCode, 401, path);
  }
  assert.deepEqual(calls, []);
});

test("buying returns Stripe's page", async () => {
  const { calls, all } = services();
  const reply = await answer(all, post("/buy", { emails: 5000 }));
  assert.deepEqual([reply.statusCode, JSON.parse(reply.body)], [200, { url: "https://checkout.stripe.com/x" }]);
  assert.deepEqual(calls, [["buy", 5000, "ana@x.co"]]);
  for (const emails of [999, "5000", null, 1e9]) assert.equal((await answer(all, post("/buy", { emails }))).statusCode, 400);
  assert.equal(calls.length, 1);
});

test("a test and a send get a checked draft and the person who asked", async () => {
  const { calls, all } = services();
  assert.deepEqual(JSON.parse((await answer(all, post("/test", { draft, to: ["Ana@x.co", "bo@x.co"] }))).body), { status: "done", sent: 2, refused: 0, unsure: 0 });
  assert.deepEqual(JSON.parse((await answer(all, post("/send", { id: ID, draft, to: ["bo@x.co"], expected: 1 }))).body), { status: "started", count: 3 });
  assert.deepEqual(calls, [["sendTest", clean, ["ana@x.co", "bo@x.co"], "https://x.on.aws"], ["startSend", { id: ID, draft: clean, to: ["bo@x.co"], expected: 1, by: ana }, "https://x.on.aws"]]);
});

test("a send that isn't filled in properly goes nowhere", async () => {
  const { calls, all } = services();
  const good = { id: ID, draft, to: null, expected: 3 };
  const bad = [
    { ...good, id: "../admins/x" }, { ...good, id: undefined }, { ...good, draft: { ...draft, subject: "" } }, { ...good, draft: null }, { ...good, draft: { ...draft, message: 5 } }, { ...good, draft: { ...draft, message: "Hi" } }, { ...good, draft: { ...draft, message: richText(" ") } }, { ...good, draft: { ...draft, signature: "Ana" } }, { ...good, draft: { ...draft, signature: { signOff: "", logo: true } } }, { ...good, draft: { ...draft, signature: undefined } },
    { ...good, to: undefined }, { ...good, to: "everyone" }, { ...good, to: [5] }, { ...good, expected: "3" }, { ...good, expected: 1.5 },
  ];
  for (const body of bad) assert.equal((await answer(all, post("/send", body))).statusCode, 400, JSON.stringify(body));
  assert.equal((await answer(all, request("POST", "/send", { body: "{nope", headers: { authorization: "Bearer good" } }))).statusCode, 400);
  assert.deepEqual(calls, []);
});

test("Stripe's report is checked against exactly what it sent", async () => {
  const seen: unknown[] = [];
  const payment = { sessionId: "cs_1", emails: 5000, cents: 83, buyer: "ana@x.co" };
  const { calls, all } = services({ readPayment: (body, signature) => { seen.push([body, signature]); return payment; } });
  const body = '{"a": "é"}';
  assert.equal((await answer(all, request("POST", "/stripe", { body: Buffer.from(body).toString("base64"), base64: true, headers: { "stripe-signature": "sig" } }))).statusCode, 200);
  assert.deepEqual(seen, [[body, "sig"]]);
  assert.deepEqual(calls, [["addPurchase", payment]]);
});

test("a fake Stripe report is turned away, and a real one with nothing to add is accepted", async () => {
  const fake = services({ readPayment: () => { throw new Error("bad signature"); } });
  assert.equal((await answer(fake.all, request("POST", "/stripe", { body: "{}" }))).statusCode, 400);
  const other = services();
  assert.equal((await answer(other.all, request("POST", "/stripe", { body: "{}" }))).statusCode, 200);
  assert.deepEqual([...fake.calls, ...other.calls], []);
});

test("if a payment can't be saved, Stripe is told to try again", async (context) => {
  context.mock.method(console, "error", () => {});
  const { all } = services({ readPayment: () => ({ sessionId: "cs_1", emails: 5000, cents: 83, buyer: "" }), addPurchase: async () => { throw new Error("database is down"); } });
  assert.equal((await answer(all, request("POST", "/stripe", { body: "{}" }))).statusCode, 500);
});

test("opening an unsubscribe link changes nothing until they press the button", async () => {
  const { calls, all } = services();
  const query = Object.fromEntries(new URL(unsubscribeUrl("https://x.on.aws", SECRET, "bo@x.co")).searchParams);
  const page = await answer(all, request("GET", "/unsubscribe", { query }));
  assert.ok(page.statusCode === 200 && page.headers["content-type"].startsWith("text/html") && page.body.includes("<form"));
  assert.deepEqual(calls, []);
  const done = await answer(all, request("POST", "/unsubscribe", { query }));
  assert.ok(done.body.includes("unsubscribed"));
  assert.deepEqual(calls.map((call) => call.slice(0, 3)), [["block", "bo@x.co", "unsubscribed"]]);
});

test("one-click unsubscribe from Gmail works too", async () => {
  const { calls, all } = services();
  const query = Object.fromEntries(new URL(unsubscribeUrl("https://x.on.aws", SECRET, "bo@x.co")).searchParams);
  const reply = await answer(all, request("POST", "/unsubscribe", { query, body: Buffer.from("List-Unsubscribe=One-Click").toString("base64"), base64: true, headers: { "content-type": "application/x-www-form-urlencoded" } }));
  assert.equal(reply.statusCode, 200);
  assert.equal(calls.length, 1);
});

test("a broken unsubscribe link unsubscribes nobody", async () => {
  const { calls, all } = services();
  for (const method of ["GET", "POST"]) assert.equal((await answer(all, request(method, "/unsubscribe", { query: { e: "x", s: "y" } }))).statusCode, 400);
  assert.deepEqual(calls, []);
});

test("anything else isn't there", async () => {
  const { all } = services();
  for (const [method, path] of [["GET", "/"], ["GET", "/send"], ["DELETE", "/unsubscribe"], ["POST", "/admin"]]) assert.equal((await answer(all, request(method, path))).statusCode, 404);
});

test("a failure is logged without anyone's address", async (context) => {
  const logged = context.mock.method(console, "error", () => {});
  const { all } = services({ startSend: async () => { throw new Error("couldn't email ana@x.co"); } });
  const reply = await answer(all, post("/send", { id: ID, draft, to: null, expected: 3 }));
  assert.equal(reply.statusCode, 500);
  assert.ok(!JSON.stringify([reply, logged.mock.calls.map((call) => call.arguments)]).includes("ana@x.co"));
});

test("carrying on with a stopped send needs its id", async () => {
  const { calls, all } = services();
  assert.deepEqual(JSON.parse((await answer(all, post("/resume", { id: ID }))).body), { resumed: true });
  assert.equal((await answer(all, post("/resume", { id: "../x" }))).statusCode, 400);
  assert.deepEqual(calls, [["resumeSend", ID]]);
});

test("a test only goes to a few real addresses", async () => {
  const { calls, all } = services();
  for (const to of [undefined, null, "ana@x.co", [], [5], ["ana"], ["a@x.co,b@x.co"], [1, 2, 3, 4, 5, 6].map((n) => `a${n}@x.co`)]) assert.equal((await answer(all, post("/test", { draft, to }))).statusCode, 400, JSON.stringify(to));
  assert.deepEqual(calls, []);
});
