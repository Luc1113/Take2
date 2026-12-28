import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanCode, cleanDropboxEvent, codeKey, isDropboxLink, joinCodes, newCode, newestFirst, oldCodeKeys, readListed, searchEvents, toListed,
  type DropboxEvent, type ListedEvent,
} from "./dropbox.ts";

const FOLDER = "https://www.dropbox.com/scl/fo/abc123/AAxyz?rlkey=k1&dl=0";
const event = (id: string, over: Partial<DropboxEvent> = {}): DropboxEvent => ({ id, name: id, date: "", link: FOLDER, code: "", ...over });
const listed = (id: string, over: Partial<ListedEvent> = {}): ListedEvent => ({ id, name: id, date: "", link: FOLDER, locked: false, ...over });
const ids = (events: { id: string }[]) => events.map(({ id }) => id).join(" ");

test("only secure links to Dropbox count as Dropbox links", () => {
  for (const link of [FOLDER, "https://dropbox.com/sh/abc/def", "https://www.dropbox.com/t/abc"]) assert.equal(isDropboxLink(link), true, link);
  for (const link of ["", "http://www.dropbox.com/sh/abc", "https://www.dropbox.com/", "https://dropbox.com.evil.com/sh/abc", "https://evil.com/dropbox.com/sh/abc",
    "https://user@evil.com/sh/abc", "javascript:alert(1)//https://www.dropbox.com/sh/abc"]) assert.equal(isDropboxLink(link), false, link);
});

test("a pasted link is tidied", () => {
  assert.equal(cleanDropboxEvent(event("a", { link: ` ${FOLDER} ` })).value.link, FOLDER);
  assert.equal(cleanDropboxEvent(event("a", { link: "www.dropbox.com/sh/abc/def" })).value.link, "https://www.dropbox.com/sh/abc/def");
  assert.equal(cleanDropboxEvent(event("a", { link: "http://www.dropbox.com/sh/abc/def" })).value.link, "https://www.dropbox.com/sh/abc/def");
});

test("links parents couldn't open are refused", () => {
  assert.match(cleanDropboxEvent(event("a", { link: "" })).errors.link!, /Paste/);
  assert.match(cleanDropboxEvent(event("a", { link: "https://drive.google.com/x" })).errors.link!, /isn't a Dropbox link/);
  for (const page of ["home/Take 2/Platinum", "work/Photos", "request/abc"])
    assert.match(cleanDropboxEvent(event("a", { link: `https://www.dropbox.com/${page}` })).errors.link!, /Copy link/, page);
});

test("an event needs a name", () => {
  assert.ok(cleanDropboxEvent(event("a", { name: "  " })).errors.name);
  assert.deepEqual(cleanDropboxEvent(event("a", { name: " Platinum  Dance " })), { value: event("a", { name: "Platinum Dance" }), errors: {} });
});

test("codes ignore case, spaces and dashes", () => {
  assert.equal(cleanCode(" plat-2026 x"), "PLAT2026X");
  assert.equal(codeKey("a", "plat 2026"), codeKey("a", "PLAT-2026"));
});

test("a locked event needs a code of 6 to 20 letters and numbers", () => {
  const check = (code: string) => cleanDropboxEvent(event("a", { code }), true);
  assert.equal(check("plat-2026").value.code, "PLAT2026");
  assert.deepEqual(check("plat-2026").errors, {});
  for (const code of ["", "ab-12", "A".repeat(21)]) assert.ok(check(code).errors.code, code);
});

test("an event that isn't locked has no code", () => {
  assert.deepEqual(cleanDropboxEvent(event("a", { code: "abc" }), false), { value: event("a"), errors: {} });
});

test("new codes are valid, differ, and avoid characters that look alike", () => {
  const codes = Array.from({ length: 200 }, newCode);
  assert.equal(new Set(codes).size, 200);
  for (const code of codes) assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/);
});

test("the public list never holds a locked event's link or code", () => {
  const shown = toListed(event("a", { name: "Platinum", date: "2026-11-15", code: "PLAT2026" }));
  assert.deepEqual(shown, { id: "a", name: "Platinum", date: "2026-11-15", link: "", locked: true });
  assert.deepEqual(toListed(event("b")), listed("b"));
});

test("the admin gets each locked event back with its link and code", () => {
  const events = [event("a", { code: "PLAT2026" }), event("b")];
  const stored = [{ key: codeKey("a", "PLAT2026"), link: FOLDER }, { key: codeKey("gone", "OLDCODE1"), link: FOLDER }];
  assert.deepEqual(joinCodes(events.map(toListed), stored), events);
});

test("a changed, unlocked or removed event drops its old codes and nobody else's", () => {
  const keys = [codeKey("a", "OLDCODE1"), codeKey("a", "NEWCODE1"), codeKey("b", "BBBBBB22"), codeKey("c", "CCCCCC22")];
  assert.deepEqual(oldCodeKeys(keys, [event("a", { code: "NEWCODE1" })], []), [keys[0]]);
  assert.deepEqual(oldCodeKeys(keys, [event("b")], ["c"]), [keys[2], keys[3]]);
});

test("newest events come first, and ones without a date last", () => {
  assert.equal(ids(newestFirst([event("none"), event("old", { date: "2026-08-30" }), event("new", { date: "2026-11-15" })])), "new old none");
});

test("search finds events by name or by any way of writing the date", () => {
  const events = [listed("platinum", { name: "Platinum Dance Studio", date: "2026-11-15" }), listed("workshop", { name: "Workshop", date: "2026-10-25" })];
  for (const query of ["platinum", "  DANCE plat ", "11/15/26", "11/15/2026", "11/15", "november", "Nov 15", "platinum 2026"]) assert.equal(ids(searchEvents(events, query)), "platinum", query);
  assert.equal(ids(searchEvents(events, "")), "platinum workshop");
  assert.equal(ids(searchEvents(events, "2026")), "platinum workshop");
  assert.equal(ids(searchEvents(events, "recital")), "");
});

test("search forgives how people type", () => {
  const events = [listed("lab", { name: "The Performers' Lab", date: "2026-01-05" }), listed("hop", { name: "Hip-Hop 11 Intensive", date: "2026-11-15" })];
  for (const query of ["performers\u2019 lab", "performers lab", "01/05/26", "1-5-26", "1.5.26", "January 5th", "jan 5, 2026"]) assert.equal(ids(searchEvents(events, query)), "lab", query);
  for (const query of ["hip-hop", "hop", "11"]) assert.equal(ids(searchEvents(events, query)), "hop", query);
  assert.equal(ids(searchEvents(events, "1/15")), "");
});

test("the public page skips entries it couldn't show safely", () => {
  assert.deepEqual(readListed([
    listed("a"), listed("b", { link: "", locked: true }), listed("c", { link: "javascript:alert(1)" }), listed("d", { name: "" }), { id: "e" },
  ]), [listed("a"), listed("b", { link: "", locked: true })]);
});
