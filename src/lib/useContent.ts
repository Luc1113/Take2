import { useCallback, useEffect, useState } from "react";
import { byOrder, listCategories, type Catalog, type Category, type Course, type General, type StaffMember } from "./content";
import { copyOr, type CopyKey, type CopyText } from "./copy";
import { cleanCode, codeKey, isDropboxLink, newestFirst, readListed, toListed, type ListedEvent } from "./dropbox";
import { fetchCollection, fetchDocument } from "./firestoreRest";
import { readEvents, type MediaEvent } from "./media";
import { hasPhoto, MEDIA_EVENTS } from "./mediaEvents";
import { previewDraft } from "./preview";

type Remote<T> = { data: T | null; failed: boolean; retry: () => void };

const memory = new Map<string, unknown>();
const underway = new Map<string, Promise<unknown>>();

function recall<T>(key: string, keep: boolean): T | null {
  if (memory.has(key)) return memory.get(key) as T;
  if (!keep) return null;
  try {
    return JSON.parse(localStorage.getItem(`take-2-${key}`) ?? "null") as T | null;
  } catch {
    return null;
  }
}

function load<T>(key: string, keep: boolean, read: () => Promise<T>): Promise<T> {
  const current = underway.get(key) as Promise<T> | undefined;
  if (current) return current;
  const request = read().then((value) => {
    memory.set(key, value);
    try {
      if (keep) localStorage.setItem(`take-2-${key}`, JSON.stringify(value));
    } catch {
      // Remembering is only a speed-up.
    }
    return value;
  }).finally(() => underway.delete(key));
  underway.set(key, request);
  return request;
}

/** Shows the last known version straight away, then the current one. `keep` remembers it between visits. */
function useRemote<T>(key: string, draft: T | undefined, read: () => Promise<T>, keep = false): Remote<T> {
  const [data, setData] = useState<T | null>(() => draft ?? recall<T>(key, keep));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const isDraft = draft !== undefined;

  useEffect(() => {
    if (isDraft) return;
    let live = true;
    setFailed(false);
    load(key, keep, read).then((value) => live && setData(value), () => live && setFailed(true));
    return () => { live = false; };
    // `read` never changes for a given key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, keep, isDraft, attempt]);

  return { data, failed: failed && data === null, retry: useCallback(() => setAttempt((count) => count + 1), []) };
}

export const readStaff = async () => byOrder(await fetchCollection<StaffMember>("staff"));
/** Categories are saved on their own as well, so they can have a color and exist before they have any courses. */
export async function readCatalog(): Promise<Catalog> {
  const [stored, saved] = await Promise.all([fetchCollection<Course>("courses"), fetchDocument<{ categories: (Category | string)[] }>("site/courses")]);
  const courses = byOrder(stored);
  return { courses, categories: listCategories(saved?.categories ?? [], courses) };
}
export const readGeneral = () => fetchDocument<General>("site/general");
export const readCopy = async () => (await fetchDocument<CopyText>("site/copy")) ?? {};

/** Until someone saves changes in the admin, this is the arrangement that ships with the site. */
export async function readMedia(): Promise<MediaEvent[]> {
  const saved = await fetchDocument<{ events: unknown }>("site/media");
  return saved ? readEvents(saved.events, hasPhoto) : MEDIA_EVENTS;
}

export const useStaff = () => useRemote("staff", previewDraft()?.staff, readStaff);
export const useCatalog = () => useRemote("catalog", previewDraft()?.catalog, readCatalog);
export const useGeneral = () => useRemote<General | null>("general", previewDraft()?.general, readGeneral, true);

export function useMedia(): MediaEvent[] | null {
  const { data, failed } = useRemote("media", previewDraft()?.media, readMedia, true);
  return failed ? MEDIA_EVENTS : data;
}

const readDropbox = async () => newestFirst(readListed(await fetchCollection("dropbox")));
export function useDropbox() {
  const draft = previewDraft()?.dropbox;
  return useRemote<ListedEvent[]>("dropbox", draft && newestFirst(draft.map(toListed)), readDropbox, true);
}

/** The Dropbox link for a locked event, or null if the code is wrong. */
export async function unlockDropbox(id: string, code: string): Promise<string | null> {
  const draft = previewDraft()?.dropbox;
  if (draft) return draft.find((event) => event.id === id && event.code === cleanCode(code))?.link ?? null;
  const link = (await fetchDocument<{ link: string }>(`dropboxLinks/${codeKey(id, code)}`))?.link;
  return link && isDropboxLink(link) ? link : null;
}

export function useCopy() {
  const { data } = useRemote("copy", previewDraft()?.copy, readCopy, true);
  return (key: CopyKey) => copyOr(data, key);
}

const CONTACT = { email: "connect@take2company.com", phones: "(631)-702-5234 | (516)-273-2685", instagram: "@take2company", youtube: "", tiktok: "" };
/** Contact details, with the originals as a stand-in until the database answers. */
export function useContact() {
  const { data } = useGeneral();
  return data ? { email: data.email || CONTACT.email, phones: data.phones, instagram: data.instagram, youtube: data.youtube, tiktok: data.tiktok } : CONTACT;
}
