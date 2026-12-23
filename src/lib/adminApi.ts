import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, type Timestamp } from "firebase/firestore/lite";
import { app, db } from "./firebase";
import type { Signup } from "./signups";

export type AdminState =
  | { status: "checking" | "signedOut" }
  | { status: "ready" | "denied" | "failed"; user: User };

const auth = getAuth(app);

export function watchAdmin(onChange: (state: AdminState) => void) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) return onChange({ status: "signedOut" });
    onChange({ status: "checking" });
    let status: "ready" | "denied" | "failed";
    try {
      const entry = await getDoc(doc(db, "admins", (user.email ?? "none").toLowerCase()));
      status = entry.exists() ? "ready" : "denied";
    } catch {
      status = "failed";
    }
    // Ignore the answer if the person switched accounts while it was loading.
    if (auth.currentUser?.uid === user.uid) onChange({ status, user });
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

export const signOutAdmin = () => signOut(auth);

export async function listSignups(): Promise<Signup[]> {
  const { docs } = await getDocs(collection(db, "signups"));
  return docs.map((item) => {
    const data = item.data();
    return {
      id: item.id,
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone,
      createdAt: (data.createdAt as Timestamp).toDate(),
    };
  });
}

export async function removeSignups(ids: string[]) {
  await Promise.all(ids.map((id) => deleteDoc(doc(db, "signups", id))));
}
