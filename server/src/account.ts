import type { Auth } from "firebase-admin/auth";
import { FieldValue, type Firestore } from "firebase-admin/firestore";

export type Admin = { email: string; name: string };
export type Payment = { sessionId: string; emails: number; cents: number; buyer: string };

/** The admin making a request, by the same test as isAdmin() in firestore.rules. Null for anyone else. */
export async function whoIs(auth: Auth, db: Firestore, authorization?: string): Promise<Admin | null> {
  const token = /^Bearer (\S+)$/.exec(authorization ?? "")?.[1];
  if (!token) return null;
  const user = await auth.verifyIdToken(token).catch(() => null);
  if (!user?.email || !user.email_verified) return null;
  const email = user.email.toLowerCase();
  const entry = (await db.doc(`admins/${email}`).get()).data();
  return entry?.active === true ? { email, name: typeof entry.name === "string" ? entry.name : email } : null;
}

/** Adds what someone paid for. Stripe can report a payment more than once, so each is recorded under its own id. */
export function addPurchase(db: Firestore, { sessionId, ...payment }: Payment): Promise<boolean> {
  const record = db.doc(`emailPurchases/${sessionId}`);
  return db.runTransaction(async (change) => {
    if ((await change.get(record)).exists) return false;
    change.create(record, { ...payment, createdAt: FieldValue.serverTimestamp() });
    change.set(db.doc("email/account"), { left: FieldValue.increment(payment.emails) }, { merge: true });
    return true;
  });
}
