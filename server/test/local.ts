// Everything here talks to the emulators on this computer. It refuses to run against the real database.
import { openDb } from "../src/db.ts";
import type { Client } from "../src/client.ts";

const PROJECT = "demo-take2";
const { FIRESTORE_EMULATOR_HOST: firestore, FIREBASE_AUTH_EMULATOR_HOST: signIn } = process.env;
if (!firestore || !signIn) throw new Error("Start the emulators first: npm run test:db");

export const client: Client = { id: "take2", name: "Take 2", siteUrl: "https://take2company.com", from: "connect@take2company.com", firebaseProject: PROJECT };
export const { auth, db } = openDb(PROJECT);
export const documents = `http://${firestore}/v1/projects/${PROJECT}/databases/(default)/documents`;

export async function reset() {
  await Promise.all([
    fetch(`http://${firestore}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" }),
    fetch(`http://${signIn}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" }),
  ]);
}

/** Signs someone in and returns what the browser would send. */
export async function tokenFor(email: string, emailVerified = true): Promise<string> {
  await auth.createUser({ email, password: "password", emailVerified });
  const response = await fetch(`http://${signIn}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "password", returnSecureToken: true }),
  });
  return `Bearer ${((await response.json()) as { idToken: string }).idToken}`;
}

export const addAdmin = (email: string, over: Record<string, unknown> = {}) =>
  db.doc(`admins/${email}`).set({ name: "Ana", role: "editor", active: true, ...over });
export const setLeft = (left: number) => db.doc("email/account").set({ left });
export const readLeft = async () => ((await db.doc("email/account").get()).data()?.left ?? 0) as number;
