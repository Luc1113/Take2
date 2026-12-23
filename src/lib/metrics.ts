import { newYorkDay } from "./content";
import { addOne, EMULATOR } from "./firestoreRest";
import { previewDraft } from "./preview";

export const PAGES = [
  { id: "home", path: "/", label: "Home" }, { id: "staff", path: "/staff/", label: "Staff" },
  { id: "media", path: "/media/", label: "Media" }, { id: "courses", path: "/build-schedule/", label: "Build Your Experience" },
] as const;

const LAST_VISIT = "take-2-last-visit";
export const ADMIN_BROWSER = "take-2-admin";

/** Adds one to today's count for the page. Nothing about the visitor is stored or sent. */
export function trackView(path: string) {
  const page = PAGES.find((entry) => entry.path === path);
  if (!page || previewDraft() || navigator.webdriver && !EMULATOR) return;
  if (!EMULATOR && window.location.hostname !== "take2company.com") return;
  const today = newYorkDay(new Date());
  const counters: string[] = [page.id];
  try {
    if (localStorage.getItem(ADMIN_BROWSER)) return; // Don't count the team's own visits.
    if (localStorage.getItem(LAST_VISIT) !== today) counters.push("visitors");
    localStorage.setItem(LAST_VISIT, today);
  } catch {
    // Without storage we can't tell a new visitor from a returning one, so only count the page.
  }
  addOne(`metrics/${today}`, counters).catch(() => {});
}
