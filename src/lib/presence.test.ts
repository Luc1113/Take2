import assert from "node:assert/strict";
import { test } from "node:test";
import { isStillHere, othersHere, seenElsewhere, whoIs } from "./presence.ts";

const now = Date.parse("2026-12-29T15:00:00Z");
const here = (email: string, secondsAgo: number, tab = "staff") => ({ email, name: email.split("@")[0], tab, browser: "laptop", seenAt: new Date(now - secondsAgo * 1000) });

test("leaves out yourself and lists the others by name", () => {
  const list = [here("sam@example.com", 20), here("me@example.com", 0), here("ana@example.com", 5)];
  assert.deepEqual(othersHere(list, "me@example.com").map(({ name }) => name), ["ana", "sam"]);
});

test("someone who hasn't checked in for two and a half minutes has left", () => {
  const list = [here("me@example.com", 0), here("sam@example.com", 149), here("ana@example.com", 151)];
  assert.deepEqual(othersHere(list, "me@example.com").map(({ name }) => name), ["sam"]);
});

test("time is measured from your own check-in, so a wrong clock on this computer doesn't matter", () => {
  const old = Date.parse("2020-01-01T00:00:00Z") - now;
  const list = [here("me@example.com", -old / 1000), here("sam@example.com", -old / 1000 + 30)];
  assert.equal(othersHere(list, "me@example.com").length, 1);
});

test("shows nobody when your own check-in is missing", () => {
  assert.deepEqual(othersHere([here("sam@example.com", 0)], "me@example.com"), []);
});

test("names read as a sentence", () => {
  assert.equal(whoIs(["Sam"]), "Sam is");
  assert.equal(whoIs(["Ana", "Sam"]), "Ana and Sam are");
  assert.equal(whoIs(["Ana", "Lee", "Sam"]), "Ana, Lee and Sam are");
});

test("another browser on your account is noticed, but your own last check-in isn't", () => {
  const mine = here("me@example.com", 30);
  assert.deepEqual(seenElsewhere(mine, "phone", null), mine.seenAt);
  assert.equal(seenElsewhere(mine, "laptop", null), null);
  assert.equal(seenElsewhere(null, "laptop", null), null);
});

test("a check-in from before browsers were noted doesn't count as another one", () => {
  assert.equal(seenElsewhere({ ...here("me@example.com", 30), browser: "" }, "laptop", null), null);
});

test("checking in twice in a row doesn't forget the other browser until it has been gone a while", () => {
  const known = new Date(now - 100_000);
  assert.equal(seenElsewhere(here("me@example.com", 5), "laptop", known), known);
  assert.equal(isStillHere(known, new Date(now)), true);
  assert.equal(isStillHere(new Date(now - 151_000), new Date(now)), false);
  assert.equal(isStillHere(null, new Date(now)), false);
});
