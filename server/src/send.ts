import { createHash } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { pickRecipients, type Blocked, type EmailDraft } from "../../src/lib/email.ts";
import type { Signup } from "../../src/lib/signups.ts";
import type { Admin } from "./account.ts";
import { NoAnswer, Rejected, type Mailer } from "./mailer.ts";

/** `earlier` means this id already sent something else, so this version wasn't sent. */
export type StartResult =
  | { status: "started" | "changed" | "earlier"; count: number }
  | { status: "short"; need: number }
  | { status: "notApproved" }
  | { status: "overLimit"; leftToday: number };
export type TestResult = { status: "done"; sent: number; refused: number; unsure: number } | { status: "short"; need: number };
type StartInput = { id: string; draft: EmailDraft; to: string[] | null; expected: number; by: Admin };

const PAGE = 500; // People per document, so a big send doesn't use up the database's free daily writes.
const GROUP_MAX = 50; // The most Amazon takes in one request.
const RETRIES = 3;

const toDate = (value: unknown) => (value instanceof Timestamp ? value.toDate() : new Date(0));

async function findRecipients(db: Firestore, chosen: string[] | null): Promise<string[]> {
  const [signups, blocked] = await Promise.all([db.collection("signups").get(), db.collection("emailBlocked").get()]);
  return pickRecipients(
    signups.docs.map((item) => ({ ...item.data(), id: item.id, createdAt: toDate(item.data().createdAt) }) as Signup),
    blocked.docs.map((item) => ({ ...item.data(), at: toDate(item.data().at) }) as Blocked),
    chosen,
  );
}

/** The same for the same email to the same choice of people. */
const fingerprint = ({ subject, message, signature, buttonLabel, buttonLink }: EmailDraft, to: string[] | null) =>
  createHash("sha256").update(JSON.stringify([subject, message, signature, buttonLabel, buttonLink, to && [...to].sort()])).digest("hex");

/** Takes the emails off the balance and queues the send. The page makes the id, so asking twice sends once. */
export async function startSend(db: Firestore, mailer: Mailer, enqueue: (id: string) => Promise<void>, { id, draft, to, expected, by }: StartInput): Promise<StartResult> {
  const send = db.doc(`emailSends/${id}`);
  const request = fingerprint(draft, to);
  let earlier = (await send.get()).data();
  if (!earlier) {
    const people = await findRecipients(db, to);
    if (!people.length || people.length !== expected) return { status: "changed", count: people.length };
    const { approved, leftToday } = await mailer.limits();
    if (!approved) return { status: "notApproved" };
    if (people.length > leftToday) return { status: "overLimit", leftToday };

    const account = db.doc("email/account");
    const { need, current } = await db.runTransaction(async (change) => {
      const [before, balance] = await change.getAll(send, account);
      if (before.exists) return { need: 0, current: before.data() };
      const left = Number(balance.data()?.left ?? 0);
      if (left < people.length) return { need: people.length - left };
      change.set(account, { left: left - people.length }, { merge: true });
      change.create(send, {
        ...draft, by: by.name, chosen: to !== null, request, createdAt: FieldValue.serverTimestamp(), movedAt: FieldValue.serverTimestamp(),
        status: "sending", total: people.length, sent: 0, refused: 0, unsure: 0,
      });
      for (let page = 0; page * PAGE < people.length; page += 1) {
        change.create(send.collection("people").doc(String(page)), { emails: people.slice(page * PAGE, (page + 1) * PAGE), next: 0 });
      }
      return { need: 0 };
    });
    if (need) return { status: "short", need };
    earlier = current;
  }
  // An earlier try may have stopped before this, so an unfinished send is always queued again.
  if (!earlier || earlier.status === "sending") await enqueue(id);
  return { status: !earlier || earlier.request === request ? "started" : "earlier", count: earlier?.total ?? expected };
}

/** Queues a send that stopped partway. It carries on from where it got to. False if there's nothing left to do. */
export async function resumeSend(db: Firestore, enqueue: (id: string) => Promise<void>, id: string): Promise<boolean> {
  const send = db.doc(`emailSends/${id}`);
  if ((await send.get()).data()?.status !== "sending") return false;
  await enqueue(id);
  await send.update({ movedAt: FieldValue.serverTimestamp() });
  return true;
}

type Tally = { sent: number; refused: number; unsure: number };

async function deliver(mailer: Mailer, draft: EmailDraft, people: string[]): Promise<Tally> {
  const tally = { sent: 0, refused: 0, unsure: 0 };
  let waiting = people;
  for (let attempt = 0; waiting.length && attempt <= RETRIES; attempt += 1) {
    if (attempt) await pause(1000);
    try {
      const outcomes = await mailer.send(draft, waiting);
      tally.sent += outcomes.filter((outcome) => outcome === "sent").length;
      tally.refused += outcomes.filter((outcome) => outcome === "refused").length;
      waiting = waiting.filter((_, index) => outcomes[index] === "busy");
    } catch (error) {
      if (error instanceof NoAnswer) {
        tally.unsure += waiting.length;
        return tally;
      }
      if (!(error instanceof Rejected)) throw error;
      if (waiting.length === 1) break;
      // Nobody was emailed, so it's safe to try each half. That narrows it down to the address that caused it.
      const half = Math.ceil(waiting.length / 2);
      for (const part of [waiting.slice(0, half), waiting.slice(half)]) {
        const { sent, refused, unsure } = await deliver(mailer, draft, part);
        tally.sent += sent;
        tally.refused += refused;
        tally.unsure += unsure;
      }
      return tally;
    }
  }
  tally.refused += waiting.length;
  return tally;
}

/** Works through a send until it's done or it's time to stop. Safe to run again after a crash. */
export async function runSend(db: Firestore, mailer: Mailer, id: string, stopAt: number): Promise<"done" | "more"> {
  const send = db.doc(`emailSends/${id}`);
  const saved = (await send.get()).data();
  if (!saved || saved.status !== "sending") return "done";
  const [{ perSecond }, stops] = await Promise.all([mailer.limits(), db.collection("emailBlocked").where("at", ">=", saved.createdAt).get()]);
  const stopped = new Set(stops.docs.map((item) => item.data().email as string)); // Since Send was pressed.
  const groupSize = Math.max(1, Math.min(GROUP_MAX, Math.floor(perSecond)));

  for (let page = 0; page * PAGE < saved.total; page += 1) {
    const list = send.collection("people").doc(String(page));
    for (;;) {
      const startedAt = Date.now();
      // Moves past these people before emailing them, so a crash can never email someone twice.
      const people = await db.runTransaction(async (change) => {
        const { emails, next } = (await change.get(list)).data() as { emails: string[]; next: number };
        const group = emails.slice(next, next + groupSize);
        if (group.length) change.update(list, { next: next + group.length });
        return group;
      });
      if (!people.length) break;
      const open = people.filter((email) => !stopped.has(email));
      const { sent, refused, unsure } = await deliver(mailer, saved as unknown as EmailDraft, open);
      await send.update({
        sent: FieldValue.increment(sent), refused: FieldValue.increment(refused + people.length - open.length), unsure: FieldValue.increment(unsure),
        movedAt: FieldValue.serverTimestamp(),
      });
      await pause(Math.max(0, (people.length / perSecond) * 1000 - (Date.now() - startedAt)));
      if (Date.now() >= stopAt) return "more";
    }
  }
  await finish(db, id);
  return "done";
}

function finish(db: Firestore, id: string) {
  const send = db.doc(`emailSends/${id}`);
  return db.runTransaction(async (change) => {
    const { status, total, sent, refused } = (await change.get(send)).data()!;
    if (status !== "sending") return;
    // Whoever was never counted was in a group that got cut off.
    change.update(send, { status: "sent", unsure: total - sent - refused });
    if (refused) change.set(db.doc("email/account"), { left: FieldValue.increment(refused) }, { merge: true });
  });
}

/** Sends the draft to a few addresses. Each uses one email, given back if Amazon refuses it. */
export async function sendTest(db: Firestore, mailer: Mailer, draft: EmailDraft, to: string[]): Promise<TestResult> {
  const account = db.doc("email/account");
  const need = await db.runTransaction(async (change) => {
    const left = Number((await change.get(account)).data()?.left ?? 0);
    if (left >= to.length) change.set(account, { left: left - to.length }, { merge: true });
    return to.length - left;
  });
  if (need > 0) return { status: "short", need };
  const counts = await deliver(mailer, draft, to);
  if (counts.refused) await account.set({ left: FieldValue.increment(counts.refused) }, { merge: true });
  return { status: "done", ...counts };
}
