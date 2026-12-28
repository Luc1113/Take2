import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanContact, hoursLabel, planByDay, planRooms, planText, popularCourses, readItems, sizeLabel, trainingMinutes, type PlanItem } from "./schedule.ts";
import { fromFields, toFields } from "./firestoreValue.ts";

const item = (over: Partial<PlanItem>): PlanItem => ({ kind: "class", day: "Monday", start: 540, length: 60, name: "Textures", category: "Movement Quality", levels: ["Open"], room: "", ...over });

test("a plan survives the trip to the database and back", () => {
  const data = { firstName: "Ana", ok: true, ratio: 1.5, at: new Date("2026-12-24T00:00:00Z"), items: [item({}), item({ kind: "break", levels: [] })] };
  assert.deepEqual(fromFields(toFields(data)), data);
});

test("contact details use the same checks as the mailing list", () => {
  const { value, errors } = cleanContact({ firstName: "Ana", lastName: "Cruz", studio: " Platinum  Dance ", email: "A@B.co", phone: "", message: " Hi " });
  assert.deepEqual(errors, {});
  assert.deepEqual([value.studio, value.email, value.message], ["Platinum Dance", "a@b.co", "Hi"]);
  assert.ok(cleanContact({ ...value, email: "nope" }).errors.email);
  assert.ok(cleanContact({ ...value, message: "x".repeat(2001) }).errors.message);
});

test("days are in order, sorted by time, and breaks don't count as training", () => {
  const items = [item({ day: "Friday" }), item({ start: 600, length: 90 }), item({ start: 500, kind: "break", length: 15 })];
  assert.deepEqual(planByDay(items).map((entry) => [entry.day, entry.items.map((entry) => entry.start)]), [["Monday", [500, 600]], ["Friday", [540]]]);
  assert.equal(hoursLabel(trainingMinutes(items)), "2h 30m");
});

test("junk in a submitted plan is dropped instead of breaking the admin", () => {
  assert.deepEqual(readItems("nope"), []);
  assert.deepEqual(readItems([null, 5, { day: "Someday" }, { day: "Monday", start: "x", length: 1e9, levels: "Open" }]),
    [{ kind: "class", day: "Monday", start: 0, length: 0, name: "Untitled", category: "", levels: [], room: "" }]);
});

test("popular courses keep same-named courses in different styles apart", () => {
  const top = popularCourses([{ items: [item({}), item({ name: "Combo Class", category: "Hip Hop" })] }, { items: [item({}), item({ name: "Combo Class", category: "Fusion" }), item({ kind: "break" })] }]);
  assert.deepEqual(top.map((course) => [course.name, course.count]), [["Textures", 2], ["Combo Class", 1], ["Combo Class", 1]]);
});

test("rooms are listed in the order they were built, and older plans have none", () => {
  assert.deepEqual(planRooms([item({ room: "Studio B" }), item({ room: "Studio A" }), item({ room: "Studio B", start: 600 })]), ["Studio B", "Studio A"]);
  assert.deepEqual(planRooms([item({})]), []);
  assert.deepEqual(planRooms(readItems([{ day: "Monday", name: "Textures" }])), []);
  assert.deepEqual(planRooms(readItems([item({ room: "Studio A" })])), ["Studio A"]);
});

test("the size of a plan only mentions rooms when there's more than one", () => {
  assert.equal(sizeLabel([item({}), item({ kind: "break" })]), "1 class, 1h 0m");
  assert.equal(sizeLabel([item({ room: "A" }), item({ room: "B", length: 90 })]), "2 classes in 2 rooms, 2h 30m");
  assert.equal(sizeLabel([]), "0 classes, 0h 0m");
});

test("an exported plan reads the same as before when there's one room", () => {
  const text = planText([item({ start: 600, length: 90, levels: ["Beginner", "Intermediate"] }), item({ kind: "break", name: "Lunch", start: 720, length: 30, category: "", levels: [] }), item({ levels: [] })]);
  assert.equal(text, [
    "My Take 2 Intensive Plan", "", "Monday", "- 9:00 AM: Textures (Movement Quality, 60 min)", "- 10:00 AM: Textures (Movement Quality, 90 min) [Beginner/Intermediate]",
    "- 12:00 PM–12:30 PM: Lunch", "", "Total training time: 2h 30m", "", "All times, levels, and details are just a starting point — happy to talk through and adjust anything together.",
  ].join("\n"));
});

test("an exported plan says which room everything is in when there are more", () => {
  const text = planText([item({ room: "Studio A" }), item({ room: "Studio B", name: "Combo Class", category: "Hip Hop", levels: [] }), item({ kind: "break", name: "Lunch", room: "Studio B", start: 720, length: 30 })]);
  assert.match(text, /- 9:00 AM, Studio A: Textures/);
  assert.match(text, /- 9:00 AM, Studio B: Combo Class \(Hip Hop, 60 min\)/);
  assert.match(text, /- 12:00 PM–12:30 PM, Studio B: Lunch/);
  assert.match(text, /Total training time, all rooms: 2h 0m/);
});
