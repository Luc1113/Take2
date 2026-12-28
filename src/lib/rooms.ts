// The rooms an intensive runs in at the same time. No React in here.

export type Room = { id: string; name: string };
export const MAX_ROOMS = 4;
export const ONE_ROOM: Room[] = [{ id: "1", name: "Room 1" }];

export function addRoom(rooms: Room[]): Room[] {
  if (rooms.length >= MAX_ROOMS) return rooms;
  let number = 1;
  while (rooms.some(({ id, name }) => id === String(number) || name === `Room ${number}`)) number++;
  return [...rooms, { id: String(number), name: `Room ${number}` }];
}

/** The names to show. Empty ones get a number, and no two are the same, so a plan always says which room it means. */
export function roomNames(rooms: Room[]): string[] {
  const names: string[] = [];
  rooms.forEach((room, index) => {
    const base = room.name.trim().replace(/\s+/g, " ") || `Room ${index + 1}`;
    const isTaken = (name: string) => names.some((used) => used.toLowerCase() === name.toLowerCase());
    let name = base;
    for (let copy = 2; isTaken(name); copy++) name = `${base} (${copy})`;
    names.push(name);
  });
  return names;
}

/** Rooms from a plan saved in the browser. Plans from before there were rooms have none. */
export function readRooms(raw: unknown): Room[] {
  const rooms: Room[] = [];
  for (const entry of Array.isArray(raw) ? raw as Record<string, unknown>[] : []) {
    const id = entry?.id;
    if (typeof id !== "string" || !id || rooms.some((room) => room.id === id)) continue;
    rooms.push({ id, name: typeof entry.name === "string" ? entry.name : "" });
  }
  return rooms.length ? rooms.slice(0, MAX_ROOMS) : ONE_ROOM;
}

/** The room's id if it still exists, and otherwise the first room. */
export const roomIn = (rooms: Room[], id: unknown): string => rooms.find((room) => room.id === id)?.id ?? rooms[0].id;

export type Booking = { key: string; day: string; room: string; start: number; end: number };
export type Spot = { day: string; room: string; start: number; length: number };
/** `except` is the booking being moved, so it doesn't block itself. */
export const isRoomFree = (bookings: Booking[], { day, room, start, length }: Spot, except?: string) =>
  !bookings.some((entry) => entry.key !== except && entry.day === day && entry.room === room && start < entry.end && start + length > entry.start);
