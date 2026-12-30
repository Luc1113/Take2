import { getAuth } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, setDoc, Timestamp } from "firebase/firestore/lite";
import { readSignature, type Blocked, type EmailDraft, type EmailSignature } from "./email";
import { app, db } from "./firebase";
import { EMPTY_TEXT } from "./richText";

/** Where the email server is. The Email tab stays hidden until this is set. */
export const EMAIL_URL: string = (import.meta.env.VITE_EMAIL_URL ?? "").replace(/\/$/, "");

export type PastSend = {
  id: string; subject: string; by: string; chosen: boolean; createdAt: Date; movedAt: Date; isSending: boolean;
  total: number; sent: number; refused: number; unsure: number;
};
export type Signature = EmailSignature & { id: string; name: string };
export const EMPTY_SIGNATURE: EmailSignature = { signOff: "", logo: false, body: EMPTY_TEXT };
/** `tests` is where the test button sends to. Empty means to whoever presses it. */
export type EmailInfo = { left: number; blocked: Blocked[]; sends: PastSend[]; signatures: Signature[]; tests: string[] };
export type TestResult = { status: "done"; sent: number; refused: number; unsure: number } | { status: "short"; need: number };
export type SendResult =
  | { status: "started" | "changed" | "earlier"; count: number }
  | { status: "short"; need: number }
  | { status: "notApproved" }
  | { status: "overLimit"; leftToday: number };

const text = (value: unknown) => (typeof value === "string" ? value : "");
const count = (value: unknown) => (typeof value === "number" ? value : 0);
const date = (value: unknown) => (value instanceof Timestamp ? value.toDate() : new Date(0));

const toSend = (id: string, data: Record<string, unknown>): PastSend => ({
  id, subject: text(data.subject), by: text(data.by), chosen: data.chosen === true, createdAt: date(data.createdAt), movedAt: date(data.movedAt), isSending: data.status === "sending",
  total: count(data.total), sent: count(data.sent), refused: count(data.refused), unsure: count(data.unsure),
});

export const readLeft = async () => count((await getDoc(doc(db, "email", "account"))).data()?.left);
export async function readSend(id: string): Promise<PastSend | null> {
  const entry = await getDoc(doc(db, "emailSends", id));
  return entry.exists() ? toSend(id, entry.data()) : null;
}
export const readBlocked = async (): Promise<Blocked[]> => (await getDocs(collection(db, "emailBlocked"))).docs
  .map((item) => ({ email: text(item.data().email), reason: item.data().reason as Blocked["reason"], at: date(item.data().at) }));
export async function readEmail(): Promise<EmailInfo> {
  const [left, blocked, sends, signatures, tests] = await Promise.all([
    readLeft(), readBlocked(), getDocs(query(collection(db, "emailSends"), orderBy("createdAt", "desc"), limit(20))),
    getDocs(collection(db, "emailSignatures")), getDoc(doc(db, "emailSettings", "tests")),
  ]);
  return {
    left,
    blocked,
    sends: sends.docs.map((item) => toSend(item.id, item.data())),
    signatures: byName(signatures.docs.map((item) => ({ ...(readSignature(item.data()) ?? EMPTY_SIGNATURE), id: item.id, name: text(item.data().name) }))),
    tests: (tests.data()?.to ?? []) as string[], // The rules only let a list of addresses be saved.
  };
}
export const byName = (signatures: Signature[]) => [...signatures].sort((a, b) => a.name.localeCompare(b.name));
export const saveSignature = ({ id, name, signOff, logo, body }: Signature) => setDoc(doc(db, "emailSignatures", id), { name, signOff, logo, body });
export const deleteSignature = (id: string) => deleteDoc(doc(db, "emailSignatures", id));

export const saveTests = (to: string[]) => setDoc(doc(db, "emailSettings", "tests"), { to });

/** The sign-in has run out or been switched off. */
export class SignInAgain extends Error {}

async function ask<T>(path: string, body: object): Promise<T> {
  // Renews the sign-in by itself if the page has been open a while.
  const token = await getAuth(app).currentUser?.getIdToken().catch((error: { code?: string }) => {
    throw error.code === "auth/network-request-failed" ? error : new SignInAgain();
  });
  if (!token) throw new SignInAgain();
  const response = await fetch(EMAIL_URL + path, {
    method: "POST", signal: AbortSignal.timeout(35000), headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body),
  });
  if (response.status === 401) throw new SignInAgain();
  if (!response.ok) throw new Error(`The email server answered ${response.status}`);
  return (await response.json()) as T;
}

/** Returns the address of Stripe's payment page. */
export const buyEmails = async (emails: number) => (await ask<{ url: string }>("/buy", { emails })).url;
export const sendTestEmail = (draft: EmailDraft, to: string[]) => ask<TestResult>("/test", { draft, to });
/** Carries on with a send that stopped partway. Nobody is emailed twice. */
export const resumeEmail = (id: string) => ask<{ resumed: boolean }>("/resume", { id });
/** `to` is the chosen people, or null for everyone. Asking again with the same id never sends twice. */
export const sendEmail = (id: string, draft: EmailDraft, to: string[] | null, expected: number) => ask<SendResult>("/send", { id, draft, to, expected });
