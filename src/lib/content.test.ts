import { test } from "node:test";
import assert from "node:assert/strict";
import {
  arrangeCourses, BLANK_GENERAL, changedFields, cleanCategory, cleanCourse, cleanGeneral, cleanInstagram, cleanStaff, diffRecords, eventLabels, freeColor, grouped, isEventField, isEventUpcoming, isNoticeOn, listCategories, recentDays,
  moveWithinGroup, newYorkDay, newYorkTime, richParagraphs, staffIn, type General, type StaffMember,
} from "./content.ts";

const general: General = {
  ...BLANK_GENERAL, email: "connect@take2company.com", phones: "", instagram: "@take2company", showEvent: true, eventName: "The Performers’ Lab",
  eventStreet: "385 Sunrise Hwy", eventCity: "West Babylon, NY 11704", eventDate: "2026-12-27", eventStart: "13:45", eventEnd: "19:30",
};

test("Instagram handles work however they are typed", () => {
  for (const typed of ["@jennapwolfe", "jennapwolfe", " https://www.instagram.com/jennapwolfe/?hl=en ", "instagram.com/jennapwolfe"]) {
    assert.equal(cleanInstagram(typed), "@jennapwolfe");
  }
  assert.equal(cleanInstagram("  "), "");
  assert.ok(cleanStaff({ name: "A", section: "team", title: "Mentor", instagram: "not a handle", bio: "", photo: "" }).errors.instagram);
});

test("staff need a name and title, but not Instagram or a bio", () => {
  const blank = cleanStaff({ name: " ", section: "team", title: "", instagram: "", bio: "", photo: "" });
  assert.deepEqual(Object.keys(blank.errors).sort(), ["name", "title"]);
});

test("courses need every field and keep levels in order", () => {
  const { value, errors } = cleanCourse({ name: " Jazz  Funk ", category: "Fusion", levels: ["Open", "Beginner"], duration: 75, description: "Fun." });
  assert.deepEqual(errors, {});
  assert.equal(value.name, "Jazz Funk");
  assert.deepEqual(value.levels, ["Beginner", "Open"]);
  assert.deepEqual(Object.keys(cleanCourse({ name: "", category: "", levels: [], duration: 50, description: "" }).errors).sort(),
    ["category", "description", "duration", "levels", "name"]);
});

test("New York times are right in winter and summer", () => {
  assert.equal(newYorkTime("2026-12-27", "19:30").toISOString(), "2026-12-28T00:30:00.000Z");
  assert.equal(newYorkTime("2027-07-04", "19:30").toISOString(), "2027-07-04T23:30:00.000Z");
  assert.equal(newYorkDay(new Date("2026-12-28T03:00:00Z")), "2026-12-27");
});

test("the event shows until it ends, and its labels match the original page", () => {
  assert.equal(isEventUpcoming(general, new Date("2026-12-27T19:29:59-05:00")), true);
  assert.equal(isEventUpcoming(general, new Date("2026-12-27T19:30:00-05:00")), false);
  assert.equal(isEventUpcoming({ ...general, showEvent: false }, new Date("2026-12-01T00:00:00Z")), false);
  const labels = eventLabels(general);
  assert.equal(labels.date, "Sunday, December 27, 2026");
  assert.equal(labels.time, "1:45pm - 7:30pm");
});

test("event details are only required while the event is showing", () => {
  const empty = { ...general, eventName: "", eventStreet: "", eventCity: "", eventDate: "", eventStart: "", eventEnd: "" };
  assert.equal(Object.keys(cleanGeneral(empty).errors).length, 6);
  assert.deepEqual(cleanGeneral({ ...empty, showEvent: false }).errors, {});
  assert.ok(cleanGeneral({ ...general, eventEnd: "13:00" }).errors.eventEnd);
});

test("line breaks make paragraphs and stars make italics", () => {
  assert.deepEqual(richParagraphs("At *TV Eyes* now.\n\nNext"), [
    [{ text: "At ", italic: false }, { text: "TV Eyes", italic: true }, { text: " now.", italic: false }],
    [{ text: "Next", italic: false }],
  ]);
  assert.deepEqual(richParagraphs("5 * 3 * 2"), [[{ text: "5 * 3 * 2", italic: false }]]);
});

test("moving stays inside the group", () => {
  const list = [{ id: "a", g: "1" }, { id: "x", g: "2" }, { id: "b", g: "1" }];
  const move = (id: string, step: -1 | 1) => moveWithinGroup(list, id, step, (item) => item.g).map((item) => item.id).join("");
  assert.equal(move("a", 1), "bxa");
  assert.equal(move("a", -1), "axb");
  assert.equal(move("x", 1), "axb");
  assert.deepEqual(grouped(list, (item) => item.g).map((group) => group.items.length), [2, 1]);
});

test("a new category gets a color no other category has", () => {
  let categories = listCategories([], ["Hip Hop", "Contemporary", "Movement Quality", "Camera Work", "Art of Taking Class", "Mindfulness", "Seminar", "Fusion"].map((category) => ({ category })));
  assert.equal(categories[0].color, "red");
  for (let count = 1; count <= 8; count++) categories = listCategories([...categories, `New ${count}`], []);
  assert.equal(new Set(categories.map((item) => item.color)).size, 16);
  assert.ok(freeColor(categories.map((item) => item.color))); // All 16 taken: still gets one.
});

test("chosen colors stick, and an original color someone else took isn't reused", () => {
  assert.deepEqual(listCategories([{ name: "Tap", color: "red" }], [{ category: "Hip Hop" }]).map((item) => item.color === "red"), [true, false]);
  assert.deepEqual(listCategories([{ name: "Hip Hop", color: "sky" }, { name: "Tap", color: "sky" }], []), [{ name: "Hip Hop", color: "sky" }, { name: "Tap", color: "sky" }]);
  assert.notEqual(listCategories([{ name: "Odd", color: "plaid" as never }], [])[0].color, "plaid");
});

test("only changed records are saved, and removed ones deleted", () => {
  const before = [{ id: "a", n: 1 }, { id: "b", n: 1 }, { id: "c", n: 1 }];
  assert.deepEqual(diffRecords(before, [{ id: "a", n: 1 }, { id: "c", n: 2 }, { id: "d", n: 1 }]), { saved: [{ id: "c", n: 2 }, { id: "d", n: 1 }], removed: ["b"] });
  assert.deepEqual(diffRecords(before, before), { saved: [], removed: [] });
});

test("recent days end today in New York and cross month ends", () => {
  assert.deepEqual(recentDays(3, new Date("2027-03-02T03:00:00Z")), ["2027-02-27", "2027-02-28", "2027-03-01"]);
});

test("categories keep their saved order, and unsaved ones follow", () => {
  assert.deepEqual(listCategories(["Tap", "Hip Hop"], [{ category: "Hip Hop" }, { category: "Jazz" }, { category: "Jazz" }]).map((item) => item.name), ["Tap", "Hip Hop", "Jazz"]);
  assert.deepEqual(listCategories([], []), []);
});

test("a course moved to another category lands at its end, and everything is renumbered", () => {
  const course = (id: string, category: string, order: number) => ({ id, category, order, name: id, levels: [], duration: 60, description: "" });
  const moved = [course("a", "Two", 0), course("b", "One", 1), course("c", "Two", 2)];
  assert.deepEqual(arrangeCourses(moved, [{ name: "One" }, { name: "Empty" }, { name: "Two" }]).map((item) => `${item.id}${item.order}`), ["b0", "a1", "c2"]);
});

test("category names are tidied and can't repeat", () => {
  assert.deepEqual(cleanCategory("  Tap   Basics ", ["Jazz"]), { value: "Tap Basics" });
  assert.ok(cleanCategory("jazz", ["Jazz"]).error);
  assert.ok(cleanCategory(" ", []).error);
  assert.ok(cleanCategory("x".repeat(61), []).error);
});

test("announcements stop after their last day in New York", () => {
  const notice = { ...BLANK_GENERAL, showNotice: true, noticeText: "Spots open", noticeUntil: "2026-12-27" };
  assert.equal(isNoticeOn(notice, new Date("2026-12-28T04:59:00Z")), true); // 11:59 PM on the 27th
  assert.equal(isNoticeOn(notice, new Date("2026-12-28T05:01:00Z")), false);
  assert.equal(isNoticeOn({ ...notice, noticeUntil: "" }, new Date("2030-01-01T00:00:00Z")), true);
  assert.equal(isNoticeOn({ ...notice, showNotice: false }, new Date()), false);
});

test("announcement links and social handles are checked", () => {
  const check = (over: Partial<General>) => cleanGeneral({ ...BLANK_GENERAL, email: "a@b.co", showNotice: true, noticeText: "Hi", ...over });
  assert.deepEqual(check({ noticeLink: "/media/" }).errors, {});
  assert.equal(check({ noticeLink: "example.com/x" }).value.noticeLink, "https://example.com/x");
  for (const noticeLink of ["javascript:alert(1)", "//evil.com", "not a link", "https://"]) assert.ok(check({ noticeLink }).errors.noticeLink, noticeLink);
  assert.ok(check({ noticeText: " " }).errors.noticeText);
  assert.ok(check({ noticeText: "x".repeat(161) }).errors.noticeText);
  assert.equal(check({ showNotice: false, noticeText: "" }).errors.noticeText, undefined);
  assert.equal(check({ youtube: "https://www.youtube.com/@Take2Company/videos" }).value.youtube, "@Take2Company");
  assert.equal(check({ tiktok: "tiktok.com/@take2company?lang=en" }).value.tiktok, "@take2company");
  assert.ok(check({ youtube: "Take 2 Company" }).errors.youtube);
});

test("saving settings only writes what changed, so an older page can't undo someone else's edits", () => {
  assert.deepEqual(changedFields(general, { ...general, phones: "(631) 555-0100", showEvent: false }), { phones: "(631) 555-0100", showEvent: false });
  assert.deepEqual(changedFields(general, { ...general }), {});
});

test("the event and announcement fields are told apart from the other settings", () => {
  assert.deepEqual((Object.keys(BLANK_GENERAL) as (keyof General)[]).filter(isEventField),
    ["showNotice", "noticeText", "noticeLink", "noticeUntil", "showEvent", "eventName", "eventStreet", "eventCity", "eventDate", "eventStart", "eventEnd"]);
});

test("assistants get a short one-paragraph description and no title of their own", () => {
  const assistant = { name: "Sam Lee", section: "assistants" as const, title: "", instagram: "samlee", bio: "Loves jazz.\n\nTeaches  kids. ", photo: "" };
  const { value, errors } = cleanStaff(assistant);
  assert.deepEqual(errors, {});
  assert.equal(value.title, "Assistant");
  assert.equal(value.bio, "Loves jazz. Teaches kids.");
  assert.equal(value.instagram, "@samlee");
  assert.equal(cleanStaff({ ...assistant, bio: "x".repeat(160) }).errors.bio, undefined);
  assert.ok(cleanStaff({ ...assistant, bio: "x".repeat(161) }).errors.bio);
  assert.equal(cleanStaff({ ...assistant, section: "team", title: "Mentor", bio: "x".repeat(161) }).errors.bio, undefined);
});

test("everyone shows in exactly one section", () => {
  const people = ["founders", "team", "assistants", "something old"].map((section) => ({ id: section, section })) as StaffMember[];
  assert.deepEqual(staffIn(people, "founders").map(({ id }) => id), ["founders"]);
  assert.deepEqual(staffIn(people, "team").map(({ id }) => id), ["team", "something old"]);
  assert.deepEqual(staffIn(people, "assistants").map(({ id }) => id), ["assistants"]);
});
