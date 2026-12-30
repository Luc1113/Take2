import { cert, initializeApp } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

/** Opens the client's database. With no key it only works against the emulators. */
export function openDb(project: string, googleKey?: string): { auth: Auth; db: Firestore } {
  const app = initializeApp({ projectId: project, ...(googleKey && { credential: cert(JSON.parse(googleKey)) }) });
  return { auth: getAuth(app), db: getFirestore(app) };
}
