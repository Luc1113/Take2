import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanContact, hoursLabel, planByDay, popularCourses, readItems, trainingMinutes, type PlanItem } from "./schedule.ts";
import { fromFields, toFields } from "./firestoreValue.ts";

const item = (over: Partial<PlanItem>): PlanItem => ({ kind: "class", day: "Monday", start: 540, length: 60, name: "Textures", category: "Movement Quality", levels: ["Open"], ...over });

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
    [{ kind: "class", day: "Monday", start: 0, length: 0, name: "Untitled", category: "", levels: [] }]);
});

test("popular courses keep same-named courses in different styles apart", () => {
  const top = popularCourses([{ items: [item({}), item({ name: "Combo Class", category: "Hip Hop" })] }, { items: [item({}), item({ name: "Combo Class", category: "Fusion" }), item({ kind: "break" })] }]);
  assert.deepEqual(top.map((course) => [course.name, course.count]), [["Textures", 2], ["Combo Class", 1], ["Combo Class", 1]]);
});
