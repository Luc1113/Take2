// Shapes, checks and formatting for everything the admin can edit. No Firebase or React in here.

export type Level = "Beginner" | "Intermediate" | "Advanced" | "Open";
export const ALL_LEVELS: Level[] = ["Beginner", "Intermediate", "Advanced", "Open"];

export type StaffSection = "founders" | "team" | "assistants";
export type StaffInput = { name: string; section: StaffSection; title: string; instagram: string; bio: string; photo: string };
export type StaffMember = StaffInput & { id: string; order: number };

export type CourseInput = { name: string; category: string; levels: Level[]; duration: number; description: string };
export type Course = CourseInput & { id: string; order: number };

export type General = {
  email: string;
  phones: string;
  instagram: string;
  youtube: string;
  tiktok: string;
  showNotice: boolean;
  noticeText: string;
  noticeLink: string; // A page like /media/, a full web address, or empty
  noticeUntil: string; // The last day it shows, or empty
  pauseSchedules: boolean;
  pauseSignups: boolean;
  offline?: boolean; // Only owners can change this, so it is saved apart from the rest.
  showEvent: boolean;
  eventName: string;
  eventStreet: string;
  eventCity: string;
  eventDate: string; // 2026-12-27
  eventStart: string; // 13:45, New York time
  eventEnd: string;
};
export const BLANK_GENERAL: General = {
  email: "", phones: "", instagram: "", youtube: "", tiktok: "", showNotice: false, noticeText: "", noticeLink: "", noticeUntil: "",
  pauseSchedules: false, pauseSignups: false, showEvent: false, eventName: "", eventStreet: "", eventCity: "", eventDate: "", eventStart: "", eventEnd: "",
};

export type Errors<T> = Partial<Record<keyof T, string>>;
export type Cleaned<T> = { value: T; errors: Errors<T> };

const squeeze = (text: string) => text.trim().replace(/\s+/g, " ");
const tidyLong = (text: string) => text.trim().replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");

/** Accepts "@name", "name" or a profile link, and returns "@name". */
export function cleanHandle(raw: string) {
  const handle = raw.trim().replace(/^https?:\/\//i, "").replace(/^(www\.|m\.)?(instagram|youtube|tiktok)\.com\//i, "").replace(/[/?#].*$/, "").replace(/^@+/, "");
  return handle ? `@${handle}` : "";
}
export const cleanInstagram = cleanHandle;
const isInstagram = (handle: string) => !handle || /^@[A-Za-z0-9._]{1,30}$/.test(handle);
export const instagramUrl = (handle: string) => `https://instagram.com/${handle.replace(/^@/, "")}`;
const isHandle = (handle: string) => !handle || /^@[\w.-]{2,30}$/.test(handle);

/** Accepts a page on this site or a web address, with or without the https. */
export function cleanLink(raw: string) {
  const link = raw.trim();
  return !link || link.startsWith("/") || /^https?:\/\//i.test(link) ? link : `https://${link}`;
}
const isLink = (link: string) => !link || /^\/(?!\/)\S*$/.test(link) || (/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(link) && !/\s/.test(link));

/** Anyone who isn't a founder or an assistant is on the team. */
export const staffIn = (people: StaffMember[], section: StaffSection) =>
  people.filter((person) => (person.section === "founders" || person.section === "assistants" ? person.section : "team") === section);

export const ASSISTANT_BIO_LIMIT = 160;

export function cleanStaff(input: StaffInput): Cleaned<StaffInput> {
  const isAssistant = input.section === "assistants";
  const value = {
    ...input, name: squeeze(input.name), title: isAssistant ? "Assistant" : squeeze(input.title),
    instagram: cleanInstagram(input.instagram), bio: isAssistant ? squeeze(input.bio) : tidyLong(input.bio),
  };
  const errors: Errors<StaffInput> = {};
  if (!value.name) errors.name = "Enter a name.";
  else if (value.name.length > 80) errors.name = "Keep the name under 80 characters.";
  if (!value.title) errors.title = "Enter a title, like Mentor.";
  else if (value.title.length > 60) errors.title = "Keep the title under 60 characters.";
  if (!isInstagram(value.instagram)) errors.instagram = "Enter an Instagram handle, like @take2company.";
  if (isAssistant && value.bio.length > ASSISTANT_BIO_LIMIT) errors.bio = `That's ${value.bio.length} characters. Keep it to ${ASSISTANT_BIO_LIMIT}, about one or two sentences.`;
  else if (value.bio.length > 6000) errors.bio = "Keep the bio under 6,000 characters.";
  return { value, errors };
}

export function cleanCourse(input: CourseInput): Cleaned<CourseInput> {
  const value = {
    name: squeeze(input.name), category: squeeze(input.category), duration: input.duration,
    levels: ALL_LEVELS.filter((level) => input.levels.includes(level)), description: tidyLong(input.description),
  };
  const errors: Errors<CourseInput> = {};
  if (!value.name) errors.name = "Enter a course name.";
  else if (value.name.length > 100) errors.name = "Keep the name under 100 characters.";
  if (!value.category) errors.category = "Pick a category.";
  else if (value.category.length > 60) errors.category = "Keep the category under 60 characters.";
  if (!value.levels.length) errors.levels = "Pick at least one level.";
  if (!Number.isInteger(value.duration / 15) || value.duration < 15 || value.duration > 240) errors.duration = "Pick a length.";
  if (!value.description) errors.description = "Enter a description.";
  else if (value.description.length > 2000) errors.description = "Keep the description under 2,000 characters.";
  return { value, errors };
}

/** The next event and the announcement have their own page in the admin, but are saved with the other settings. */
export const isEventField = (key: keyof General) => key === "showEvent" || key === "showNotice" || key.startsWith("event") || key.startsWith("notice");

export const changedFields = <T extends object>(before: T, after: T) =>
  Object.fromEntries(Object.entries(after).filter(([key, value]) => value !== before[key as keyof T])) as Partial<T>;

export function cleanGeneral(input: General): Cleaned<General> {
  const value = {
    ...input, email: input.email.trim().toLowerCase(), phones: squeeze(input.phones), instagram: cleanInstagram(input.instagram),
    youtube: cleanHandle(input.youtube), tiktok: cleanHandle(input.tiktok), noticeText: squeeze(input.noticeText), noticeLink: cleanLink(input.noticeLink),
    eventName: squeeze(input.eventName), eventStreet: squeeze(input.eventStreet), eventCity: squeeze(input.eventCity),
  };
  const errors: Errors<General> = {};
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.email)) errors.email = "Enter a full email address.";
  if (!isInstagram(value.instagram)) errors.instagram = "Enter an Instagram handle, like @take2company.";
  if (!isHandle(value.youtube)) errors.youtube = "Enter a YouTube handle, like @Take2Company.";
  if (!isHandle(value.tiktok)) errors.tiktok = "Enter a TikTok handle, like @take2company.";
  if (value.showNotice) {
    if (!value.noticeText) errors.noticeText = "Enter what the announcement should say.";
    else if (value.noticeText.length > 160) errors.noticeText = "Keep it under 160 characters.";
    if (!isLink(value.noticeLink)) errors.noticeLink = "Enter a full web address, like https://example.com.";
  }
  if (value.showEvent) {
    if (!value.eventName) errors.eventName = "Enter the event or venue name.";
    if (!value.eventStreet) errors.eventStreet = "Enter the street address.";
    if (!value.eventCity) errors.eventCity = "Enter the town, state and ZIP.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value.eventDate)) errors.eventDate = "Pick a date.";
    if (!/^\d{2}:\d{2}$/.test(value.eventStart)) errors.eventStart = "Pick a start time.";
    if (!/^\d{2}:\d{2}$/.test(value.eventEnd)) errors.eventEnd = "Pick an end time.";
    else if (value.eventEnd <= value.eventStart) errors.eventEnd = "The end time must be after the start time.";
  }
  return { value, errors };
}

/** The moment a New York wall-clock time happens, whatever the season or the visitor's time zone. */
export function newYorkTime(date: string, time: string): Date {
  const asUtc = new Date(`${date}T${time}:00Z`);
  const offset = (at: Date) =>
    new Date(`${at.toLocaleString("sv-SE", { timeZone: "America/New_York" }).replace(" ", "T")}Z`).getTime() - at.getTime();
  const firstGuess = new Date(asUtc.getTime() - offset(asUtc));
  return new Date(asUtc.getTime() - offset(firstGuess));
}

/** Today's date in New York, as 2026-12-27. */
export const newYorkDay = (at: Date) => at.toLocaleDateString("sv-SE", { timeZone: "America/New_York" });

export const isEventUpcoming = (general: General, now: Date) =>
  general.showEvent && Boolean(general.eventDate && general.eventEnd) && now < newYorkTime(general.eventDate, general.eventEnd);

export const isNoticeOn = (general: General, now: Date) =>
  Boolean(general.showNotice && general.noticeText) && (!general.noticeUntil || newYorkDay(now) <= general.noticeUntil);

const clock = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")}${hour < 12 ? "am" : "pm"}`;
};

export const eventLabels = (general: General) => ({
  date: new Date(`${general.eventDate}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  }),
  time: `${clock(general.eventStart)} - ${clock(general.eventEnd)}`,
  mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${general.eventStreet}, ${general.eventCity}`)}`,
});

export type RichPart = { text: string; italic: boolean };

/** Each line break starts a paragraph, and *stars* make italics. */
export function richParagraphs(text: string): RichPart[][] {
  return text.split(/\n+/).filter((line) => line.trim()).map((line) =>
    line.split(/(\*\S(?:[^*]*\S)?\*)/).filter(Boolean).map((part) => {
      const italic = /^\*\S(?:[^*]*\S)?\*$/.test(part);
      return { text: italic ? part.slice(1, -1) : part, italic };
    }),
  );
}

export const byOrder = <T extends { order: number }>(items: T[]) => [...items].sort((a, b) => a.order - b.order);

/** Keeps each group together, in the order the groups first appear. */
export function grouped<T>(items: T[], groupOf: (item: T) => string): { name: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(groupOf(item), [...(groups.get(groupOf(item)) ?? []), item]);
  return [...groups].map(([name, list]) => ({ name, items: list }));
}

/** The colors a category can have, in the order they're offered. */
export const COLORS = [
  { id: "red", label: "Red", bar: "bg-red-600" }, { id: "orange", label: "Orange", bar: "bg-orange-500" },
  { id: "amber", label: "Amber", bar: "bg-amber-500" }, { id: "yellow", label: "Yellow", bar: "bg-yellow-300" },
  { id: "lime", label: "Lime", bar: "bg-lime-400" }, { id: "green", label: "Green", bar: "bg-emerald-500" },
  { id: "teal", label: "Teal", bar: "bg-teal-500" }, { id: "cyan", label: "Cyan", bar: "bg-cyan-500" },
  { id: "sky", label: "Light blue", bar: "bg-sky-300" }, { id: "blue", label: "Blue", bar: "bg-blue-500" },
  { id: "indigo", label: "Indigo", bar: "bg-indigo-700" }, { id: "violet", label: "Violet", bar: "bg-violet-500" },
  { id: "magenta", label: "Magenta", bar: "bg-fuchsia-500" }, { id: "pink", label: "Pink", bar: "bg-pink-500" },
  { id: "peach", label: "Peach", bar: "bg-orange-200" }, { id: "white", label: "White", bar: "bg-white" },
] as const;
export type ColorId = (typeof COLORS)[number]["id"];
export type Category = { name: string; color: ColorId };
export type Catalog = { courses: Course[]; categories: Category[] };

const ORIGINAL_COLORS: Record<string, ColorId> = {
  "Hip Hop": "red", Contemporary: "violet", "Movement Quality": "amber", "Camera Work": "cyan",
  "Art of Taking Class": "green", Mindfulness: "pink", Seminar: "blue", Fusion: "teal",
};
/** What a new category gets first: the colors the original eight don't use. */
const NEW_COLORS: ColorId[] = ["orange", "lime", "magenta", "white", "sky", "yellow", "indigo", "peach"];

/** A color no category has. Once all of them are taken, one of the least used. */
export function freeColor(taken: (ColorId | undefined)[]): ColorId {
  const uses = (id: ColorId) => taken.filter((color) => color === id).length;
  return [...NEW_COLORS, ...Object.values(ORIGINAL_COLORS)].sort((a, b) => uses(a) - uses(b))[0];
}

/** Every category: the saved ones in their own order, then any a course uses that isn't saved yet. Each one has a color. */
export function listCategories(saved: (Category | string)[], courses: { category: string }[]): Category[] {
  const colors = new Map<string, ColorId | undefined>();
  for (const item of saved) {
    const { name, color } = typeof item === "string" ? { name: item, color: undefined } : item;
    colors.set(name, COLORS.find(({ id }) => id === color)?.id);
  }
  for (const { category } of courses) if (!colors.has(category)) colors.set(category, undefined);
  const isTaken = (color: ColorId) => [...colors.values()].includes(color);
  for (const [name, color] of colors) {
    const original = ORIGINAL_COLORS[name];
    if (!color && original && !isTaken(original)) colors.set(name, original);
  }
  for (const [name, color] of colors) if (!color) colors.set(name, freeColor([...colors.values()]));
  return [...colors].map(([name, color]) => ({ name, color: color! }));
}

export const colorBar = (color: ColorId | undefined) => COLORS.find(({ id }) => id === color)?.bar ?? "bg-white/30";

/** Puts courses in category order and numbers them. Within a category they keep the order they had. */
export const arrangeCourses = (courses: Course[], categories: { name: string }[]): Course[] =>
  categories.flatMap(({ name }) => courses.filter((course) => course.category === name)).map((course, order) => ({ ...course, order }));

/** Checks a category name. `others` are the names already taken. */
export function cleanCategory(input: string, others: string[]): { value: string; error?: string } {
  const value = squeeze(input);
  if (!value) return { value, error: "Enter a category name." };
  if (value.length > 60) return { value, error: "Keep the name under 60 characters." };
  if (others.some((name) => name.toLowerCase() === value.toLowerCase())) return { value, error: "There's already a category with that name." };
  return { value };
}

/** Moves an item one place within its group. Returns the same list if it is already at the end. */
export function moveWithinGroup<T extends { id: string }>(items: T[], id: string, step: -1 | 1, groupOf: (item: T) => string): T[] {
  const from = items.findIndex((item) => item.id === id);
  if (from < 0) return items;
  let to = from + step;
  while (items[to] && groupOf(items[to]) !== groupOf(items[from])) to += step;
  if (!items[to]) return items;
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** What to save and delete to turn one list of records into another. */
export function diffRecords<T extends { id: string }>(before: T[], after: T[]): { saved: T[]; removed: string[] } {
  const old = new Map(before.map((item) => [item.id, JSON.stringify(item)]));
  const kept = new Set(after.map((item) => item.id));
  return {
    saved: after.filter((item) => old.get(item.id) !== JSON.stringify(item)),
    removed: before.filter((item) => !kept.has(item.id)).map((item) => item.id),
  };
}

/** The last few New York dates, oldest first, ending today. */
export function recentDays(count: number, now: Date): string[] {
  const today = new Date(`${newYorkDay(now)}T12:00:00Z`).getTime();
  return Array.from({ length: count }, (_, index) => new Date(today - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10));
}
