import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import {
  collection, deleteDoc, doc, documentId, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch,
} from "firebase/firestore/lite";
import { changedFields, diffRecords, type General } from "./content";
import { codeKey, joinCodes, newestFirst, oldCodeKeys, toListed, type DropboxEvent, type ListedEvent } from "./dropbox";
import { app, db } from "./firebase";
import { EMULATOR } from "./firestoreRest";
import { ADMIN_BROWSER } from "./metrics";
import type { Here } from "./presence";
import { readItems, STATUSES, type Status, type Submission } from "./schedule";
import type { Signup, SignupInput } from "./signups";

export type Role = "owner" | "editor";
export type AdminInput = { email: string; name: string; role: Role; active: boolean; photo: string };
export type AdminUser = AdminInput & { googlePhoto: string; favorites: string[]; createdAt: Date | null; lastSignInAt: Date | null };
export type AdminState =
  | { status: "checking" }
  | { status: "signedOut" }
  | { status: "denied" | "inactive" | "failed"; email: string }
  | { status: "ready"; me: AdminUser };
export type DayCounts = Partial<Record<"visitors" | "home" | "staff" | "media" | "courses", number>>;

const auth = getAuth(app);
if (EMULATOR) connectAuthEmulator(auth, "http://127.0.0.1:9199", { disableWarnings: true });

const text = (value: unknown) => (typeof value === "string" ? value : "");
const date = (value: unknown) => (value instanceof Timestamp ? value.toDate() : null);
const emailOf = (user: User) => (user.email ?? "none").toLowerCase();

const toAdmin = (email: string, data: Record<string, unknown>): AdminUser => ({
  email, name: text(data.name) || email, role: data.role === "owner" ? "owner" : "editor", active: data.active === true,
  photo: text(data.photo), googlePhoto: text(data.googlePhoto),
  favorites: Array.isArray(data.favorites) ? data.favorites.filter((id) => typeof id === "string") : [], createdAt: date(data.createdAt), lastSignInAt: date(data.lastSignInAt),
});

export function watchAdmin(onChange: (state: AdminState) => void) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) return onChange({ status: "signedOut" });
    onChange({ status: "checking" });
    const email = emailOf(user);
    let state: AdminState;
    try {
      const ref = doc(db, "admins", email);
      const entry = await getDoc(ref);
      const me = entry.exists() ? toAdmin(email, entry.data()) : null;
      if (!me) state = { status: "denied", email };
      else if (!me.active) state = { status: "inactive", email };
      else {
        state = { status: "ready", me: { ...me, googlePhoto: user.photoURL ?? "" } };
        updateDoc(ref, { lastSignInAt: serverTimestamp(), googlePhoto: user.photoURL ?? "" }).catch(() => {});
        try { localStorage.setItem(ADMIN_BROWSER, "true"); } catch { /* Only used to leave the team out of the visitor count. */ }
      }
    } catch {
      state = { status: "failed", email };
    }
    // Ignore the answer if the person switched accounts while it was loading.
    if (auth.currentUser?.uid === user.uid) onChange(state);
  });
}

const SIGN_IN_ERRORS: Record<string, string> = {
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/operation-not-allowed": "Google sign-in isn't turned on for this site yet.",
  "auth/configuration-not-found": "Google sign-in isn't turned on for this site yet.",
  "auth/unauthorized-domain": "This web address isn't approved for sign-in yet.",
  "auth/network-request-failed": "Couldn't reach Google. Check your connection and try again.",
};

/** Returns a message to show, or null when sign-in worked or the person closed the window. */
export async function signIn(): Promise<string | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
    return null;
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return null;
    return SIGN_IN_ERRORS[code] ?? "Sign-in didn't work. Please try again.";
  }
}
export async function signOutAdmin() {
  if (auth.currentUser) {
    // Tells the others you've left. A slow connection shouldn't hold up signing out, and they'd stop seeing you soon anyway.
    const leaving = deleteDoc(doc(db, "presence", emailOf(auth.currentUser))).catch(() => {});
    await Promise.race([leaving, new Promise((resolve) => setTimeout(resolve, 1500))]);
  }
  await signOut(auth);
}

// --- Your own menu, and who else is here

export const saveFavorites = (email: string, favorites: string[]) => updateDoc(doc(db, "admins", email), { favorites });

const toHere = (email: string, data: Record<string, unknown>): Here =>
  ({ email, name: text(data.name), tab: text(data.tab), browser: text(data.browser), seenAt: date(data.seenAt) ?? new Date(0) });

/** Notes that you're here and in which tab. Returns everyone who has done the same, and what your own entry said before. */
export async function checkIn({ email, name }: AdminUser, tab: string, browser: string): Promise<{ before: Here | null; list: Here[] }> {
  const ref = doc(db, "presence", email);
  const before = await getDoc(ref);
  await setDoc(ref, { name: name.slice(0, 80), tab, browser, seenAt: serverTimestamp() });
  const { docs } = await getDocs(collection(db, "presence"));
  return { before: before.exists() ? toHere(email, before.data()) : null, list: docs.map((item) => toHere(item.id, item.data())) };
}

// --- Content

export async function publishRecords<T extends { id: string }>(
  kind: "staff" | "courses", changes: { saved: T[]; removed: string[] }, settings?: Record<string, unknown>,
) {
  // One batch, so visitors never see half of an update.
  const batch = writeBatch(db);
  for (const { id, ...data } of changes.saved) batch.set(doc(db, kind, id), data);
  for (const id of changes.removed) batch.delete(doc(db, kind, id));
  if (settings) batch.set(doc(db, "site", kind), settings);
  await batch.commit();
}
export const publishSite = (id: "copy" | "media", data: Record<string, unknown>) => setDoc(doc(db, "site", id), data);
/** Saves only what changed, so a page opened earlier can't undo a newer event, or bring the site back online. */
export const publishGeneral = (before: General, after: General) => setDoc(doc(db, "site", "general"), changedFields(before, after), { merge: true });

/** Every Dropbox event, with the links and codes visitors can't see. */
export async function listDropbox(): Promise<DropboxEvent[]> {
  const [events, links] = await Promise.all([getDocs(collection(db, "dropbox")), getDocs(collection(db, "dropboxLinks"))]);
  const listed = events.docs.map((item): ListedEvent => {
    const data = item.data();
    return { id: item.id, name: text(data.name), date: text(data.date), link: text(data.link), locked: data.locked === true };
  });
  return newestFirst(joinCodes(listed, links.docs.map((item) => ({ key: item.id, link: text(item.data().link) }))));
}

export async function publishDropbox(before: DropboxEvent[], after: DropboxEvent[]) {
  const { saved, removed } = diffRecords(before, after);
  // Looked up again rather than taken from `before`, so a code someone else just set can't be left working.
  const { docs } = await getDocs(collection(db, "dropboxLinks"));
  const batch = writeBatch(db);
  for (const key of oldCodeKeys(docs.map((item) => item.id), saved, removed)) batch.delete(doc(db, "dropboxLinks", key));
  for (const event of saved) {
    const { id, ...data } = toListed(event);
    batch.set(doc(db, "dropbox", id), data);
    if (event.code) batch.set(doc(db, "dropboxLinks", codeKey(id, event.code)), { link: event.link });
  }
  for (const id of removed) batch.delete(doc(db, "dropbox", id));
  await batch.commit();
}

// --- Outreach

export async function listSignups(): Promise<Signup[]> {
  const { docs } = await getDocs(collection(db, "signups"));
  return docs.map((item) => {
    const data = item.data();
    return {
      id: item.id, firstName: text(data.firstName), lastName: text(data.lastName), email: text(data.email), phone: text(data.phone),
      createdAt: date(data.createdAt) ?? new Date(0),
    };
  });
}
/** Puts someone on the mailing list from the admin. */
export async function addSignup(value: SignupInput): Promise<Signup> {
  const entry = doc(collection(db, "signups"));
  await setDoc(entry, { ...value, createdAt: serverTimestamp() });
  return { ...value, id: entry.id, createdAt: new Date() };
}
export const removeSignups = async (ids: string[]) => { await Promise.all(ids.map((id) => deleteDoc(doc(db, "signups", id)))); };

/** `olderIds` are earlier signups by the same person. They get the new email too, or they'd show up as someone else. */
export async function saveSignup(id: string, value: SignupInput, olderIds: string[]) {
  const batch = writeBatch(db);
  batch.update(doc(db, "signups", id), value);
  for (const older of olderIds) batch.update(doc(db, "signups", older), { email: value.email });
  await batch.commit();
}

export async function listSchedules(): Promise<Submission[]> {
  const { docs } = await getDocs(collection(db, "schedules"));
  return docs.map((item) => {
    const data = item.data();
    return {
      id: item.id, firstName: text(data.firstName), lastName: text(data.lastName), studio: text(data.studio), email: text(data.email),
      phone: text(data.phone), message: text(data.message), items: readItems(data.items),
      status: STATUSES.find(({ id }) => id === data.status)?.id ?? "new", createdAt: date(data.createdAt) ?? new Date(0),
    };
  }).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}
export const setScheduleStatus = (id: string, status: Status) => updateDoc(doc(db, "schedules", id), { status });
export const removeSchedule = (id: string) => deleteDoc(doc(db, "schedules", id));

export async function listMetrics(sinceDay: string): Promise<Record<string, DayCounts>> {
  const { docs } = await getDocs(query(collection(db, "metrics"), where(documentId(), ">=", sinceDay)));
  return Object.fromEntries(docs.map((item) => [item.id, item.data() as DayCounts]));
}

// --- Users

export async function listAdmins(): Promise<AdminUser[]> {
  const { docs } = await getDocs(collection(db, "admins"));
  return docs.map((item) => toAdmin(item.id, item.data())).sort((a, b) => a.name.localeCompare(b.name));
}

/** `before` is the user being edited, or null for a new one. Changing the email moves them to a new entry. */
export async function saveAdmin({ email, ...input }: AdminInput, before: AdminUser | null) {
  const ref = doc(db, "admins", email);
  if (before?.email === email) return updateDoc(ref, input);
  const batch = writeBatch(db);
  batch.set(ref, { ...input, favorites: before?.favorites ?? [], createdAt: before?.createdAt ? Timestamp.fromDate(before.createdAt) : serverTimestamp() });
  if (before) {
    batch.delete(doc(db, "admins", before.email));
    batch.delete(doc(db, "presence", before.email));
  }
  return batch.commit();
}
export function removeAdmin(email: string) {
  const batch = writeBatch(db);
  batch.delete(doc(db, "admins", email));
  batch.delete(doc(db, "presence", email));
  return batch.commit();
}

// --- Danger zone. The database only lets owners do these, apart from the first two deletes, which editors can do one at a time.

export const setOffline = (offline: boolean) => setDoc(doc(db, "site", "general"), { offline }, { merge: true });

/** Deletes everything in a collection, and returns how many there were. */
export async function deleteAll(kind: "schedules" | "signups" | "metrics"): Promise<number> {
  const { docs } = await getDocs(collection(db, kind));
  for (let start = 0; start < docs.length; start += 400) {
    const batch = writeBatch(db);
    for (const item of docs.slice(start, start + 400)) batch.delete(item.ref);
    await batch.commit();
  }
  return docs.length;
}

/** Stops every editor from signing in. Returns how many were switched off. */
export async function switchOffEditors(): Promise<number> {
  const editors = (await listAdmins()).filter((user) => user.role === "editor" && user.active);
  const batch = writeBatch(db);
  for (const { email } of editors) batch.update(doc(db, "admins", email), { active: false });
  await batch.commit();
  return editors.length;
}

/** Everything in the database, as plain data. */
export async function readEverything(): Promise<Record<string, Record<string, unknown>>> {
  const names = ["site", "staff", "courses", "dropbox", "dropboxLinks", "schedules", "signups", "metrics", "admins", "email", "emailPurchases", "emailSends", "emailBlocked", "emailSignatures", "emailSettings"];
  const plain = (value: unknown) => (value instanceof Timestamp ? value.toDate().toISOString() : value);
  const all = await Promise.all(names.map((name) => getDocs(collection(db, name))));
  return Object.fromEntries(names.map((name, index) => [name, Object.fromEntries(all[index].docs.map((item) =>
    [item.id, Object.fromEntries(Object.entries(item.data()).map(([key, value]) => [key, plain(value)]))]))]));
}
