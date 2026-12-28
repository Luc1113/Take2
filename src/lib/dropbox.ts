// Shapes and checks for the event folders on Dropbox. No Firebase or React in here.
import type { Errors } from "./content.ts";
import { cleanEvent, shortEventDate } from "./media.ts";

/** What the admin edits. Anyone can open an event that has no code. */
export type DropboxEvent = { id: string; name: string; date: string; link: string; code: string }; // date: 2026-08-30, or empty
/** What visitors can read. A locked event's link is kept apart, under its code. */
export type ListedEvent = { id: string; name: string; date: string; link: string; locked: boolean };

function parseUrl(text: string): URL | null {
  try {
    return new URL(text);
  } catch {
    return null;
  }
}

export function isDropboxLink(link: string) {
  const url = parseUrl(link);
  return url !== null && url.protocol === "https:" && /^(www\.)?dropbox\.com$/.test(url.host) && url.pathname.length > 1;
}
/** Pages in someone's own Dropbox. They look like links but only open for the person signed in. */
const PRIVATE_PAGE = /^\/(home|work|personal|request|requests|h|login)(\/|$)/;

const cleanLink = (raw: string) => {
  const text = raw.trim();
  return text && (parseUrl(`https://${text.replace(/^https?:\/\//i, "")}`)?.href ?? text);
};

/** Letters and numbers only, so a code works however it's typed. */
export const cleanCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Where a locked event's link is stored. Visitors have to know the code to ask for it. */
export const codeKey = (id: string, code: string) => `${id}_${cleanCode(code)}`;
const idOf = (key: string) => key.slice(0, key.lastIndexOf("_"));

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // Without I, L, O, 0 and 1, which look alike.
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(8))].map((number) => LETTERS[number % LETTERS.length]).join("");

export function cleanDropboxEvent(input: DropboxEvent, locked = false): { value: DropboxEvent; errors: Errors<DropboxEvent> } {
  const { value: { name, date }, errors: found } = cleanEvent(input);
  const value = { id: input.id, name, date, link: cleanLink(input.link), code: locked ? cleanCode(input.code) : "" };
  const errors: Errors<DropboxEvent> = { ...found };
  if (!value.link) errors.link = "Paste the Dropbox link.";
  else if (!isDropboxLink(value.link) || value.link.length > 2000) errors.link = "That isn't a Dropbox link.";
  else if (PRIVATE_PAGE.test(new URL(value.link).pathname)) errors.link = "That link only opens for you. In Dropbox, open the folder's Share menu and choose Copy link.";
  if (locked && (value.code.length < 6 || value.code.length > 20)) errors.code = "Use 6 to 20 letters and numbers.";
  return { value, errors };
}

export const toListed = ({ id, name, date, link, code }: DropboxEvent): ListedEvent => ({ id, name, date, link: code ? "" : link, locked: Boolean(code) });

/** Puts locked events back together with their links and codes, for the admin. */
export function joinCodes(events: ListedEvent[], stored: { key: string; link: string }[]): DropboxEvent[] {
  const secrets = new Map(stored.map(({ key, link }) => [idOf(key), { link, code: key.slice(idOf(key).length + 1) }]));
  return events.map(({ locked, ...event }) => ({ ...event, code: "", ...(locked ? secrets.get(event.id) : {}) }));
}

/** The stored codes that stop working once these events are saved and removed. */
export function oldCodeKeys(keys: string[], saved: DropboxEvent[], removed: string[]): string[] {
  const changed = new Set([...saved.map(({ id }) => id), ...removed]);
  const current = new Set(saved.filter(({ code }) => code).map(({ id, code }) => codeKey(id, code)));
  return keys.filter((key) => changed.has(idOf(key)) && !current.has(key));
}

export const newestFirst = <T extends { date: string }>(events: T[]): T[] => [...events].sort((a, b) => b.date.localeCompare(a.date));

const plain = (text: string) => text.toLowerCase().replace(/['’]/g, "");

/** Every way someone might write a date: 11/15/26, 11/15/2026, november 15 2026. */
function dateWords(date: string): string[] {
  if (!date) return [];
  const [year, month, day] = date.split("-").map(Number);
  const monthName = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  return [shortEventDate(date), `${month}/${day}/${year}`, monthName.toLowerCase(), String(day), String(year)];
}
/** 01-05-26 becomes 1/5/26, and 5th becomes 5. */
const asDateWord = (word: string) => word.replace(/[-.]/g, "/").replace(/(^|\/)0+(?=\d)/g, "$1").replace(/^(\d+)(st|nd|rd|th)$/, "$1");

/** Events where every word is in the name or starts part of the date. */
export function searchEvents(events: ListedEvent[], query: string): ListedEvent[] {
  const words = plain(query).split(/[\s,]+/).filter(Boolean);
  return events.filter((event) => {
    const name = plain(event.name);
    const dates = dateWords(event.date);
    return words.every((word) => name.includes(word) || dates.some((part) => part.startsWith(asDateWord(word))));
  });
}

/** Drops anything the page couldn't show, or shouldn't link to. */
export function readListed(raw: unknown[]): ListedEvent[] {
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return (raw as Record<string, unknown>[]).map((event) => ({
    id: text(event.id), name: text(event.name), date: /^\d{4}-\d{2}-\d{2}$/.test(text(event.date)) ? text(event.date) : "",
    link: event.locked === true ? "" : text(event.link), locked: event.locked === true,
  })).filter((event) => event.id && event.name && (event.locked || isDropboxLink(event.link)));
}
