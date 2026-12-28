import { test } from "node:test";
import assert from "node:assert/strict";
import { addRoom, isRoomFree, MAX_ROOMS, ONE_ROOM, readRooms, roomIn, roomNames, type Room } from "./rooms.ts";

const named = (...names: string[]): Room[] => names.map((name, index) => ({ id: String(index + 1), name }));

test("rooms are numbered as they're added, reusing a number that was removed", () => {
  const three = addRoom(addRoom(ONE_ROOM));
  assert.deepEqual(roomNames(three), ["Room 1", "Room 2", "Room 3"]);
  assert.deepEqual(roomNames(addRoom(three.filter(({ name }) => name !== "Room 2"))), ["Room 1", "Room 3", "Room 2"]);
});

test("every room has its own id, and there's a most", () => {
  let rooms = ONE_ROOM;
  for (let count = 0; count < 10; count++) rooms = addRoom(rooms);
  assert.equal(rooms.length, MAX_ROOMS);
  assert.equal(new Set(rooms.map(({ id }) => id)).size, MAX_ROOMS);
});

test("rooms without a name of their own still get one", () => {
  assert.deepEqual(roomNames(named(" Studio  A ", "", "studio a")), ["Studio A", "Room 2", "studio a (2)"]);
  assert.deepEqual(roomNames(named("Room 2", "")), ["Room 2", "Room 2 (2)"]);
});

test("a saved plan from before there were rooms opens with one", () => {
  for (const raw of [undefined, null, "x", [], [{ name: "No id" }]]) assert.deepEqual(readRooms(raw), ONE_ROOM);
  assert.deepEqual(readRooms([{ id: "1", name: "Studio A", extra: 1 }, { id: "1", name: "Same id" }, { id: "2" }]), [{ id: "1", name: "Studio A" }, { id: "2", name: "" }]);
});

test("anything in a room that's gone belongs to the first one", () => {
  const rooms = named("A", "B");
  assert.equal(roomIn(rooms, "2"), "2");
  assert.equal(roomIn(rooms, "9"), "1");
  assert.equal(roomIn(rooms, undefined), "1");
});

test("two rooms can be busy at once, but one room can't be booked twice", () => {
  const bookings = [{ key: "a", day: "Monday", room: "1", start: 540, end: 600 }];
  const free = (over: object, except?: string) => isRoomFree(bookings, { day: "Monday", room: "1", start: 540, length: 60, ...over }, except);
  assert.equal(free({}), false);
  assert.equal(free({ start: 585, length: 15 }), false);
  assert.equal(free({ room: "2" }), true);
  assert.equal(free({ day: "Tuesday" }), true);
  assert.equal(free({ start: 600 }), true);
  assert.equal(free({ start: 480 }), true);
  assert.equal(free({ start: 555 }, "a"), true);
});
