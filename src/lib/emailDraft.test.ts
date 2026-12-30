import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_DRAFT } from "./email.ts";
import { isStopped, readDraft, saveDraft } from "./emailDraft.ts";
import { richText } from "./richText.ts";

function storage(start: Record<string, string> = {}) {
  const items = new Map(Object.entries(start));
  return { items, getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => { items.set(key, value); }, removeItem: (key: string) => { items.delete(key); } };
}
const draft = { subject: "Winter", message: richText("Hi\n\nall"), buttonLabel: "Go", buttonLink: "take2company.com" };
const saved = { id: "one", draft, isPicking: true, signatureId: "sig" };

test("a half-written email is still there after signing out and back in, with the same id", () => {
  const box = storage();
  saveDraft(box, "ana@x.co", saved);
  assert.deepEqual(readDraft(box, "ana@x.co", () => "new"), saved);
});

test("each admin has their own", () => {
  const box = storage();
  saveDraft(box, "ana@x.co", saved);
  assert.deepEqual(readDraft(box, "bo@x.co", () => "new"), { id: "new", draft: EMPTY_DRAFT, isPicking: false, signatureId: "" });
});

test("the people someone chose aren't kept in the browser", () => {
  const box = storage();
  saveDraft(box, "ana@x.co", { ...saved, chosen: ["cy@x.co"] } as typeof saved);
  assert.ok(!JSON.stringify([...box.items]).includes("cy@x.co"));
});

test("anything unreadable starts a new email instead of breaking the page", () => {
  const fresh = { id: "new", draft: EMPTY_DRAFT, isPicking: false, signatureId: "" };
  const box = storage();
  saveDraft(box, "ana@x.co", saved);
  const [key] = box.items.keys();
  for (const value of ["", "{nope", "null", "5", "{}", '{"id":5,"draft":{}}', '{"id":"one","draft":{"subject":5}}', '{"id":"one","draft":{"subject":"a","message":"old","buttonLabel":"","buttonLink":""}}']) assert.deepEqual(readDraft(storage({ [key]: value }), "ana@x.co", () => "new"), fresh, value);
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); }, removeItem: () => {} };
  assert.deepEqual(readDraft(broken, "ana@x.co", () => "new"), fresh);
  assert.doesNotThrow(() => saveDraft(broken, "ana@x.co", saved));
});

test("a send has stopped when nothing has moved for longer than its automatic tries take", () => {
  const now = new Date("2026-12-30T12:00:00Z").getTime();
  const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000);
  assert.equal(isStopped({ isSending: true, movedAt: minutesAgo(40) }, now), false);
  assert.equal(isStopped({ isSending: true, movedAt: minutesAgo(46) }, now), true);
  assert.equal(isStopped({ isSending: false, movedAt: minutesAgo(500) }, now), false);
});
