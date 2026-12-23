import { test } from "node:test";
import assert from "node:assert/strict";
import { blockBox, DAY_END, DAY_START, GRID_HEIGHT, TIME_STEP } from "./calendar.ts";

test("a block always ends above whatever starts right after it", () => {
  for (let start = DAY_START; start < DAY_END; start += TIME_STEP) {
    for (let length = TIME_STEP; start + length < DAY_END; length += TIME_STEP) {
      const box = blockBox(start, length);
      assert.ok(box.top + box.height < blockBox(start + length, TIME_STEP).top, `${start} + ${length}`);
    }
  }
});

test("a 15-minute block still has room for a line of text", () => {
  assert.ok(blockBox(DAY_START, 15).height >= 16);
});

test("the last block of the day stays inside the grid", () => {
  const box = blockBox(DAY_END - 15, 15);
  assert.ok(box.top + box.height <= GRID_HEIGHT);
});
