import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { block, readSesEvent, readUnsubscribe, unsubscribeUrl } from "../src/blocked.ts";
import { unsubscribePage } from "../src/unsubscribePage.ts";
import { client, db, reset } from "./local.ts";

beforeEach(reset);
after(() => db.terminate());
const BASE = "https://x.lambda-url.us-east-2.on.aws";
const SECRET = "a-long-secret";
const parts = (email: string, secret = SECRET) => { const { searchParams } = new URL(unsubscribeUrl(BASE, secret, email)); return [searchParams.get("e")!, searchParams.get("s")!] as const; };
const day = (text: string) => new Date(`${text}T12:00:00Z`);
const all = async () => (await db.collection("emailBlocked").get()).docs.map((item) => { const { at, ...rest } = item.data(); return { ...rest, at: at.toDate().toISOString().slice(0, 10) }; });

test("an unsubscribe link knows who it's for", () => {
  for (const email of ["ana+dance@x.co", "o'neil@x.co", "zoë@x.co"]) assert.equal(readUnsubscribe(SECRET, ...parts(email)), email);
  assert.ok(unsubscribeUrl(BASE, SECRET, "ana@x.co").startsWith(`${BASE}/unsubscribe?e=`));
});

test("a link can't be changed to unsubscribe someone else", () => {
  const [ana, signature] = parts("ana@x.co");
  const [bo] = parts("bo@x.co");
  assert.equal(readUnsubscribe(SECRET, bo, signature), null);
  assert.equal(readUnsubscribe(SECRET, ana, `${signature.slice(0, -2)}AA`), null);
  assert.equal(readUnsubscribe(SECRET, ...parts("ana@x.co", "another-secret")), null);
  for (const [e, s] of [[undefined, undefined], [ana, undefined], [ana, ""], ["", signature], ["%%%", signature]]) assert.equal(readUnsubscribe(SECRET, e, s), null);
});

test("each address is blocked once, whatever its letter case", async () => {
  await block(db, "Ana@x.co", "unsubscribed", day("2026-12-10"));
  await block(db, "ana@x.co", "unsubscribed", day("2026-12-12"));
  assert.deepEqual(await all(), [{ email: "ana@x.co", reason: "unsubscribed", at: "2026-12-12" }]);
});

test("unsubscribing doesn't undo a bounce or a complaint", async () => {
  await block(db, "ana@x.co", "complained", day("2026-12-10"));
  await block(db, "ana@x.co", "unsubscribed", day("2026-12-12"));
  assert.deepEqual(await all(), [{ email: "ana@x.co", reason: "complained", at: "2026-12-10" }]);
});

test("a bounce or a complaint replaces an unsubscribe", async () => {
  await block(db, "ana@x.co", "unsubscribed", day("2026-12-10"));
  await block(db, "ana@x.co", "bounced", day("2026-12-12"));
  assert.deepEqual(await all(), [{ email: "ana@x.co", reason: "bounced", at: "2026-12-12" }]);
});

const bounce = (bounceType: string) => JSON.stringify({ eventType: "Bounce", bounce: { bounceType, bouncedRecipients: [{ emailAddress: "Ana@x.co" }, { emailAddress: "bo@x.co" }] } });
const complaint = (over: object) => JSON.stringify({ eventType: "Complaint", complaint: { complainedRecipients: [{ emailAddress: "ana@x.co" }], ...over } });

test("addresses that don't exist and spam reports are blocked", () => {
  assert.deepEqual(readSesEvent(bounce("Permanent")), [{ email: "Ana@x.co", reason: "bounced" }, { email: "bo@x.co", reason: "bounced" }]);
  assert.deepEqual(readSesEvent(complaint({ complaintFeedbackType: "abuse" })), [{ email: "ana@x.co", reason: "complained" }]);
  assert.deepEqual(readSesEvent(complaint({})), [{ email: "ana@x.co", reason: "complained" }]);
});

test("a full inbox, someone marking it as not spam, and other news block nobody", () => {
  assert.deepEqual(readSesEvent(bounce("Transient")), []);
  assert.deepEqual(readSesEvent(bounce("Undetermined")), []);
  assert.deepEqual(readSesEvent(complaint({ complaintFeedbackType: "not-spam" })), []);
  assert.deepEqual(readSesEvent(JSON.stringify({ eventType: "Delivery" })), []);
  assert.deepEqual(readSesEvent("Successfully validated SNS topic for Amazon SES event publishing."), []);
});

test("the page asks before doing anything, and isn't in search results", () => {
  const ask = unsubscribePage("ask", client);
  assert.match(ask, /<form method="post">/);
  assert.ok(ask.includes("Unsubscribe from Take 2 emails?") && ask.includes('name="robots" content="noindex"'));
  assert.ok(unsubscribePage("done", client).includes("You&#39;re unsubscribed") && !unsubscribePage("done", client).includes("<form"));
  assert.ok(unsubscribePage("invalid", client).includes("connect@take2company.com") && !unsubscribePage("invalid", client).includes("<form"));
});
