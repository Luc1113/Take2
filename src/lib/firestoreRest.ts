// Reads and writes for public pages. Uses Firestore's web API directly so visitors never download the Firebase library.
import { fromFields, toFields, type FirestoreFields } from "./firestoreValue";
import { previewDraft } from "./preview";

export const PROJECT = "take2-company";
export const API_KEY = "AIzaSyCe0maSs13YfQspAFTUcNmbGhnXhyBeSXk"; // Public by design. firestore.rules controls access.
export const EMULATOR = import.meta.env.VITE_EMULATOR === "true";

const host = EMULATOR ? "http://127.0.0.1:8181" : "https://firestore.googleapis.com";
const documents = `projects/${PROJECT}/databases/(default)/documents`;
const url = (path: string, query = "") => `${host}/v1/${documents}${path}?key=${API_KEY}${query}`;
type Stored = { name: string; fields?: FirestoreFields };

async function send(address: string, init?: RequestInit) {
  const response = await fetch(address, { signal: AbortSignal.timeout(15000), ...init });
  if (!response.ok && response.status !== 404) throw new Error(`Firestore answered ${response.status}`);
  return response;
}

export async function fetchCollection<T>(name: string): Promise<T[]> {
  const items: T[] = [];
  let page = "";
  do {
    const response = await send(url(`/${name}`, `&pageSize=300${page && `&pageToken=${encodeURIComponent(page)}`}`));
    const body = (await response.json()) as { documents?: Stored[]; nextPageToken?: string };
    for (const item of body.documents ?? []) items.push({ ...fromFields(item.fields ?? {}), id: item.name.split("/").pop() } as T);
    page = body.nextPageToken ?? "";
  } while (page);
  return items;
}

export async function fetchDocument<T>(path: string): Promise<T | null> {
  const response = await send(url(`/${path}`));
  return response.status === 404 ? null : (fromFields(((await response.json()) as Stored).fields ?? {}) as T);
}

type Transform = { fieldPath: string; setToServerValue?: "REQUEST_TIME"; increment?: { integerValue: string } };
async function commit(path: string, write: { fields?: FirestoreFields; updateMask?: { fieldPaths: string[] }; updateTransforms: Transform[]; currentDocument?: { exists: boolean } }, keepalive = false) {
  if (previewDraft()) return; // Trying out a form in the admin preview must not save anything.
  const { fields = {}, ...rest } = write;
  const response = await send(url(":commit"), {
    method: "POST", keepalive, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ writes: [{ update: { name: `${documents}/${path}`, fields }, ...rest }] }),
  });
  if (!response.ok) throw new Error(`Firestore answered ${response.status}`);
}

/** Adds a document stamped with the server's time as `createdAt`. */
export const createDocument = (collection: string, data: Record<string, unknown>) =>
  commit(`${collection}/${crypto.randomUUID()}`, {
    fields: toFields(data), currentDocument: { exists: false }, updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }],
  });

export const addOne = (path: string, counters: string[]) =>
  commit(path, { updateMask: { fieldPaths: [] }, updateTransforms: counters.map((fieldPath) => ({ fieldPath, increment: { integerValue: "1" } })) }, true);
