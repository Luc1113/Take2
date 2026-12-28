import { formatTime } from "./calendar.ts";
import { cleanSignup } from "./signups.ts";
import type { Cleaned } from "./content.ts";

export type Day = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
export const DAYS: Day[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Names are saved with the plan, so it still reads right after a course is renamed or removed.
export type PlanItem = {
  kind: "class" | "break"; day: Day; start: number; length: number; name: string; category: string; levels: string[];
  room: string; // Empty when the plan only uses one
};
export type ContactInput = { firstName: string; lastName: string; studio: string; email: string; phone: string; message: string };

export const STATUSES = [
  { id: "new", label: "New" }, { id: "contacted", label: "Contacted" }, { id: "booked", label: "Booked" }, { id: "closed", label: "Closed" },
] as const;
export type Status = (typeof STATUSES)[number]["id"];
export type Submission = ContactInput & { id: string; items: PlanItem[]; status: Status; createdAt: Date };

export function cleanContact(input: ContactInput): Cleaned<ContactInput> {
  const { value, errors } = cleanSignup(input);
  const cleaned = { ...value, studio: input.studio.trim().replace(/\s+/g, " "), message: input.message.trim() };
  const all: Cleaned<ContactInput>["errors"] = { ...errors };
  if (cleaned.studio.length > 120) all.studio = "Keep the studio name under 120 characters.";
  if (cleaned.message.length > 2000) all.message = "Keep the message under 2,000 characters.";
  return { value: cleaned, errors: all };
}

export const trainingMinutes = (items: PlanItem[]) =>
  items.reduce((total, item) => total + (item.kind === "class" ? item.length : 0), 0);

export const hoursLabel = (minutes: number) => `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

export const planByDay = (items: PlanItem[]) =>
  DAYS.map((day) => ({ day, items: items.filter((item) => item.day === day).sort((a, b) => a.start - b.start) })).filter((entry) => entry.items.length);

/** The rooms a plan uses, in the order they were built. Empty when it only uses one. */
export const planRooms = (items: PlanItem[]): string[] => [...new Set(items.map((item) => item.room))].filter(Boolean);

/** Such as "6 classes in 2 rooms, 7h 30m". */
export function sizeLabel(items: PlanItem[]): string {
  const classes = items.filter((item) => item.kind === "class").length;
  const rooms = planRooms(items).length;
  return `${classes} ${classes === 1 ? "class" : "classes"}${rooms > 1 ? ` in ${rooms} rooms` : ""}, ${hoursLabel(trainingMinutes(items))}`;
}

/** The plan as plain text, for sharing. */
export function planText(items: PlanItem[]): string {
  const line = ({ kind, start, length, name, category, levels, room }: PlanItem) => {
    const time = kind === "break" ? `${formatTime(start)}–${formatTime(start + length)}` : formatTime(start);
    const details = kind === "break" ? "" : ` (${category}, ${length} min)${levels.length ? ` [${levels.join("/")}]` : ""}`;
    return `- ${time}${room && `, ${room}`}: ${name}${details}`;
  };
  return [
    "My Take 2 Intensive Plan",
    "",
    ...planByDay(items).flatMap((entry) => [entry.day, ...entry.items.map(line), ""]),
    `Total training time${planRooms(items).length > 1 ? ", all rooms" : ""}: ${hoursLabel(trainingMinutes(items))}`,
    "",
    "All times, levels, and details are just a starting point — happy to talk through and adjust anything together.",
  ].join("\n");
}

const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 300) : "");
const minutes = (value: unknown) => (typeof value === "number" && value >= 0 && value <= 1440 ? value : 0);

/** Anyone can submit a plan, so only keep the parts that make sense. */
export function readItems(raw: unknown): PlanItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    const day = DAYS.find((name) => name === item.day);
    if (!day) return [];
    return [{
      kind: item.kind === "break" ? "break" as const : "class" as const, day, start: minutes(item.start), length: minutes(item.length),
      name: text(item.name) || "Untitled", category: text(item.category),
      levels: Array.isArray(item.levels) ? item.levels.map(text).filter(Boolean).slice(0, 4) : [],
      room: text(item.room),
    }];
  });
}

/** How often each course has been asked for, most popular first. */
export function popularCourses(submissions: { items: PlanItem[] }[]) {
  const counts = new Map<string, { name: string; category: string; count: number }>();
  for (const { items } of submissions) for (const item of items) {
    if (item.kind !== "class") continue;
    const key = `${item.category}\n${item.name}`;
    counts.set(key, { name: item.name, category: item.category, count: (counts.get(key)?.count ?? 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
