import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { Blocked } from "../../src/lib/email.ts";

const sign = (secret: string, email: string) => createHmac("sha256", secret).update(email).digest("base64url");

export const unsubscribeUrl = (base: string, secret: string, email: string) =>
  `${base}/unsubscribe?e=${Buffer.from(email).toString("base64url")}&s=${sign(secret, email)}`;

/** Whose link this is, or null if it was changed or cut short. */
export function readUnsubscribe(secret: string, e?: string, s?: string): string | null {
  const email = Buffer.from(e ?? "", "base64url").toString();
  const given = Buffer.from(s ?? "");
  const right = Buffer.from(sign(secret, email));
  return email && given.length === right.length && timingSafeEqual(given, right) ? email : null;
}

/** Stops emails to someone. Unsubscribing never replaces a bounce or a complaint, because those can't be undone by signing up. */
export function block(db: Firestore, address: string, reason: Blocked["reason"], at: Date): Promise<void> {
  const email = address.trim().toLowerCase();
  const entry = db.doc(`emailBlocked/${createHash("sha256").update(email).digest("hex")}`);
  return db.runTransaction(async (change) => {
    const before = (await change.get(entry)).data();
    if (before && before.reason !== "unsubscribed" && reason === "unsubscribed") return;
    change.set(entry, { email, reason, at: Timestamp.fromDate(at) });
  });
}

type SesEvent = {
  eventType?: string;
  bounce?: { bounceType?: string; bouncedRecipients?: { emailAddress: string }[] };
  complaint?: { complaintFeedbackType?: string; complainedRecipients?: { emailAddress: string }[] };
};

/** Who to stop emailing after one of Amazon's reports. */
export function readSesEvent(message: string): { email: string; reason: "bounced" | "complained" }[] {
  let event: SesEvent;
  try {
    event = JSON.parse(message) as SesEvent;
  } catch {
    return []; // Amazon sends one plain sentence when the reports are first turned on.
  }
  const { eventType, bounce, complaint } = event;
  if (eventType === "Bounce" && bounce?.bounceType === "Permanent") return (bounce.bouncedRecipients ?? []).map(({ emailAddress }) => ({ email: emailAddress, reason: "bounced" }));
  if (eventType === "Complaint" && complaint?.complaintFeedbackType !== "not-spam") return (complaint?.complainedRecipients ?? []).map(({ emailAddress }) => ({ email: emailAddress, reason: "complained" }));
  return [];
}
