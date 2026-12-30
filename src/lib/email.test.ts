import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanDraft, dollars, EMPTY_DRAFT, PACKS, pickRecipients, priceCents, readSignature, readTestAddresses, whyNotAdd, type Blocked, type EmailDraft } from "./email.ts";
import { richText } from "./richText.ts";
import type { Signup } from "./signups.ts";

const good: EmailDraft = { subject: "January workshop", message: richText("Hi everyone"), signature: null, buttonLabel: "", buttonLink: "" };
const signup = (email: string, day = "2026-12-01"): Signup => ({
  id: `${email}-${day}`, firstName: "Ana", lastName: "Cruz", email, phone: "", createdAt: new Date(`${day}T12:00:00Z`),
});
const blocked = (email: string, reason: Blocked["reason"], day = "2026-12-10"): Blocked => ({ email, reason, at: new Date(`${day}T12:00:00Z`) });

test("packs have a set price, never under Stripe's 50 cent minimum", () => {
  assert.deepEqual(PACKS, [1000, 5000, 10000]);
  assert.deepEqual([1000, 5000, 10000, 25000, 100000].map(priceCents), [70, 116, 173, 346, 1209]);
  assert.ok(priceCents(1000)! >= 50);
});

test("every amount leaves 25 cents, even with a foreign card and the longest emails", () => {
  for (let emails = 1000; emails <= 100000; emails += 1) {
    const cents = priceCents(emails)!;
    const data = (emails * 80 * 12) / 1_000_000; // 80 KB each, at 12 cents a gigabyte.
    const kept = cents - (cents * 0.044 + 30) - emails * 0.01 - data;
    assert.ok(kept >= 25 && kept < 31, `${emails} emails keeps ${kept} cents`);
  }
});

test("only whole amounts from 1,000 to 100,000 have a price", () => {
  assert.deepEqual([999, 100001, 1500.5, NaN, -5000].map(priceCents), [null, null, null, null, null]);
});

test("prices are written in dollars", () => {
  assert.deepEqual([50, 83, 1061].map(dollars), ["$0.50", "$0.83", "$10.61"]);
});

test("a subject is always one line, so it can't add headers to the email", () => {
  assert.equal(cleanDraft({ ...good, subject: " Hi\r\nBcc: x@y.co " }).value.subject, "Hi Bcc: x@y.co");
});

test("a message keeps its lines, without empty ones around it", () => {
  assert.deepEqual(cleanDraft({ ...good, message: richText("\nHi\n\nBye\n ") }).value.message, richText("Hi\n\nBye"));
});

test("a signature is optional, and an empty one is no signature", () => {
  const signature = { signOff: " Best \n regards, ", logo: true, body: richText("\nAna\nTake 2") };
  assert.deepEqual(cleanDraft({ ...good, signature }).value.signature, { signOff: "Best regards,", logo: true, body: richText("Ana\nTake 2") });
  assert.equal(cleanDraft({ ...good, signature: { signOff: " ", logo: false, body: richText(" \n") } }).value.signature, null);
  assert.ok(cleanDraft({ ...good, signature: { ...signature, body: richText("a".repeat(2001)) } }).errors.signature);
  assert.ok(cleanDraft({ ...good, signature: { ...signature, signOff: "a".repeat(101) } }).errors.signature);
});

test("only a whole signature is read", () => {
  const signature = { signOff: "Bye", logo: false, body: richText("Ana") };
  assert.deepEqual(readSignature({ ...signature, name: "Front desk" }), signature);
  for (const bad of [null, "Ana", {}, { ...signature, signOff: 5 }, { ...signature, logo: "yes" }, { ...signature, body: "Ana" }]) assert.equal(readSignature(bad), null, JSON.stringify(bad));
});

test("an email needs a subject and a message that aren't too long", () => {
  assert.deepEqual(Object.keys(cleanDraft({ ...EMPTY_DRAFT, signature: null }).errors).sort(), ["message", "subject"]);
  assert.deepEqual(cleanDraft(good).errors, {});
  assert.ok(cleanDraft({ ...good, subject: "a".repeat(151) }).errors.subject);
  assert.ok(cleanDraft({ ...good, message: richText("a".repeat(20001)) }).errors.message);
  assert.ok(cleanDraft({ ...good, message: richText(`a${"\n".repeat(2001)}a`) }).errors.message, "too many lines for the server");
});

test("a button needs both its words and its link", () => {
  assert.deepEqual(Object.keys(cleanDraft({ ...good, buttonLabel: "Sign up" }).errors), ["buttonLink"]);
  assert.deepEqual(Object.keys(cleanDraft({ ...good, buttonLink: "https://a.co" }).errors), ["buttonLabel"]);
  assert.ok(cleanDraft({ ...good, buttonLabel: "a".repeat(41), buttonLink: "https://a.co" }).errors.buttonLabel);
});

test("a button link gets its https, and anything that isn't a web address is refused", () => {
  assert.equal(cleanDraft({ ...good, buttonLabel: "Go", buttonLink: "take2company.com/media/" }).value.buttonLink, "https://take2company.com/media/");
  for (const buttonLink of ["javascript:alert(1)", "/media/", "https://", "https://a.co/a b", "mailto:a@b.co", 'https://a.co/"x']) {
    assert.ok(cleanDraft({ ...good, buttonLabel: "Go", buttonLink }).errors.buttonLink, buttonLink);
  }
});

test("someone who signed up more than once gets one email", () => {
  assert.deepEqual(pickRecipients([signup("Bo@x.co"), signup("ana@x.co"), signup("ANA@x.co", "2026-12-05")], []), ["ana@x.co", "bo@x.co"]);
});

test("someone who unsubscribed is left out", () => {
  assert.deepEqual(pickRecipients([signup("ana@x.co"), signup("bo@x.co")], [blocked("Ana@x.co", "unsubscribed")]), ["bo@x.co"]);
});

test("someone who signs up again after unsubscribing is back in", () => {
  assert.deepEqual(pickRecipients([signup("ana@x.co"), signup("ana@x.co", "2026-12-20")], [blocked("ana@x.co", "unsubscribed")]), ["ana@x.co"]);
});

test("bounces and complaints stay out, even after signing up again", () => {
  const people = [signup("ana@x.co", "2026-12-20"), signup("bo@x.co", "2026-12-20")];
  assert.deepEqual(pickRecipients(people, [blocked("ana@x.co", "bounced"), blocked("bo@x.co", "complained")]), []);
});

test("choosing people sends to them and nobody else", () => {
  const people = [signup("ana@x.co"), signup("bo@x.co"), signup("cy@x.co")];
  assert.deepEqual(pickRecipients(people, [], ["CY@x.co", " ana@x.co"]), ["ana@x.co", "cy@x.co"]);
});

test("someone who isn't on the list or is blocked can't be chosen", () => {
  assert.deepEqual(pickRecipients([signup("ana@x.co")], [blocked("ana@x.co", "unsubscribed")], ["ana@x.co", "stranger@x.co"]), []);
});

test("choosing nobody is nobody, not everybody", () => {
  assert.deepEqual(pickRecipients([signup("ana@x.co")], [], []), []);
});

test("test addresses can be typed on lines or with commas, and each counts once", () => {
  assert.deepEqual(readTestAddresses(" Ana@x.co \n\nbo@x.co, ana@x.co;cy@x.co "), { value: ["ana@x.co", "bo@x.co", "cy@x.co"] });
  assert.deepEqual(readTestAddresses(" \n "), { value: [] });
});

test("a test address that isn't one, or more than five, is pointed out", () => {
  assert.match(readTestAddresses("ana@x.co\nbo.x.co").error!, /bo\.x\.co/);
  assert.ok(readTestAddresses("a@b").error && readTestAddresses("<ana@x.co>").error && readTestAddresses(`${"a".repeat(250)}@x.co`).error);
  assert.match(readTestAddresses([1, 2, 3, 4, 5, 6].map((n) => `a${n}@x.co`).join("\n")).error!, /5/);
});

test("someone who can't be emailed can't be added by an admin", () => {
  const at = new Date();
  const blocked: Blocked[] = [{ email: "ana@x.co", reason: "unsubscribed", at }, { email: "bo@x.co", reason: "bounced", at }, { email: "cy@x.co", reason: "complained", at }];
  assert.match(whyNotAdd("Ana@x.co ", blocked)!, /unsubscribed.*homepage/);
  assert.match(whyNotAdd("bo@x.co", blocked)!, /bounce/);
  assert.match(whyNotAdd("cy@x.co", blocked)!, /spam/);
  assert.equal(whyNotAdd("dee@x.co", blocked), undefined);
});
