import { test } from "node:test";
import assert from "node:assert/strict";
import { isUpcoming, NEXT_EVENT } from "./nextEvent.ts";

test("shows the event until 7:30pm New York time on 12/27/2026", () => {
  assert.equal(isUpcoming(new Date("2026-12-23T12:00:00-05:00")), true);
  assert.equal(isUpcoming(new Date("2026-12-27T19:29:59-05:00")), true);
  assert.equal(isUpcoming(new Date("2026-12-27T19:30:00-05:00")), false);
});

test("the written weekday matches the date", () => {
  const weekday = new Date(NEXT_EVENT.starts).toLocaleDateString("en-US", { weekday: "long", timeZone: "America/New_York" });
  assert.ok(NEXT_EVENT.dateLabel.startsWith(weekday));
});
