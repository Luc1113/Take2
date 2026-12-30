import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { Timestamp } from "firebase-admin/firestore";
import { richText } from "../../src/lib/richText.ts";
import { block } from "../src/blocked.ts";
import { lockTo, NoAnswer, Rejected, type Mailer, type Outcome } from "../src/mailer.ts";
import { resumeSend, runSend, sendTest, startSend } from "../src/send.ts";
import { db, readLeft, reset, setLeft } from "./local.ts";

beforeEach(reset);
after(() => db.terminate());

const by = { email: "ana@x.co", name: "Ana" };
const draft = { subject: "Hello", message: richText("Hi"), signature: null, buttonLabel: "", buttonLink: "" };
const later = () => Date.now() + 60_000;

/** A mailer that delivers to a list instead of Amazon. */
function pretend({ answer = () => "sent", ...limits }: { answer?: (email: string, time: number) => Outcome; approved?: boolean; perSecond?: number; leftToday?: number } = {}) {
  const inbox: string[] = [];
  const tries = new Map<string, number>();
  const mailer: Mailer = {
    limits: async () => ({ approved: true, perSecond: 1000, leftToday: 50000, ...limits }),
    send: async (_, people) => people.map((email) => {
      tries.set(email, (tries.get(email) ?? 0) + 1);
      const outcome = answer(email, tries.get(email)!);
      if (outcome === "sent") inbox.push(email);
      return outcome;
    }),
  };
  return { inbox, tries, mailer };
}
async function join(...emails: string[]) {
  const writer = db.bulkWriter();
  for (const email of emails) void writer.create(db.collection("signups").doc(), { firstName: "A", lastName: "B", email, phone: "", createdAt: Timestamp.fromDate(new Date("2026-12-01")) });
  await writer.close();
}
function queue() {
  const ids: string[] = [];
  return { ids, enqueue: async (id: string) => { ids.push(id); } };
}
const ask = (over: object = {}) => ({ id: "send-1", draft, to: null, expected: 3, by, ...over });
const record = async (id = "send-1") => (await db.doc(`emailSends/${id}`).get()).data();

test("a send emails everyone once and takes that many off the balance", async () => {
  await Promise.all([setLeft(10), join("ana@x.co", "bo@x.co", "cy@x.co", "ANA@x.co".toLowerCase())]);
  const { inbox, mailer } = pretend();
  const { ids, enqueue } = queue();
  assert.deepEqual(await startSend(db, mailer, enqueue, ask()), { status: "started", count: 3 });
  assert.equal(await readLeft(), 7);
  assert.deepEqual(ids, ["send-1"]);
  assert.equal(await runSend(db, mailer, "send-1", later()), "done");
  assert.deepEqual(inbox.sort(), ["ana@x.co", "bo@x.co", "cy@x.co"]);
  const { createdAt, movedAt, request, ...saved } = (await record())!;
  assert.deepEqual(saved, { ...draft, by: "Ana", chosen: false, status: "sent", total: 3, sent: 3, refused: 0, unsure: 0 });
  assert.ok(createdAt && movedAt && request);
});

test("pressing Send again with the same id sends nothing more", async () => {
  await Promise.all([setLeft(10), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  const { inbox, mailer } = pretend();
  const { ids, enqueue } = queue();
  await startSend(db, mailer, enqueue, ask());
  assert.deepEqual(await startSend(db, mailer, enqueue, ask()), { status: "started", count: 3 });
  assert.deepEqual(ids, ["send-1", "send-1"], "queued again, in case the first try never got that far");
  await runSend(db, mailer, "send-1", later());
  await runSend(db, mailer, "send-1", later());
  assert.equal(inbox.length, 3);
  assert.equal(await readLeft(), 7);
  await startSend(db, mailer, enqueue, ask());
  assert.equal(ids.length, 2, "a finished send isn't queued again");
});

test("two sends at once with enough for one: the other is told how many it needs", async () => {
  await Promise.all([setLeft(4), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  const { mailer } = pretend();
  const { enqueue } = queue();
  const results = await Promise.all([startSend(db, mailer, enqueue, ask()), startSend(db, mailer, enqueue, ask({ id: "send-2" }))]);
  assert.deepEqual(results.sort((a, b) => a.status.localeCompare(b.status)), [{ status: "short", need: 2 }, { status: "started", count: 3 }]);
  assert.equal(await readLeft(), 1);
});

test("with nothing bought yet, it asks for all of them", async () => {
  await join("ana@x.co", "bo@x.co", "cy@x.co");
  assert.deepEqual(await startSend(db, pretend().mailer, queue().enqueue, ask()), { status: "short", need: 3 });
});

test("if the list changed, nothing is sent and the new number comes back", async () => {
  await Promise.all([setLeft(10), join("ana@x.co", "bo@x.co")]);
  const { ids, enqueue } = queue();
  assert.deepEqual(await startSend(db, pretend().mailer, enqueue, ask()), { status: "changed", count: 2 });
  assert.equal(await readLeft(), 10);
  assert.equal(ids.length, 0);
  assert.equal(await record(), undefined);
});

test("nobody to send to is never a send", async () => {
  await setLeft(10);
  assert.deepEqual(await startSend(db, pretend().mailer, queue().enqueue, ask({ expected: 0 })), { status: "changed", count: 0 });
});

test("Amazon's limits are checked before anything is taken", async () => {
  await Promise.all([setLeft(10), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  assert.deepEqual(await startSend(db, pretend({ approved: false }).mailer, queue().enqueue, ask()), { status: "notApproved" });
  assert.deepEqual(await startSend(db, pretend({ leftToday: 2 }).mailer, queue().enqueue, ask()), { status: "overLimit", leftToday: 2 });
  assert.equal(await readLeft(), 10);
});

test("choosing people emails only them", async () => {
  await Promise.all([setLeft(10), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  const { inbox, mailer } = pretend();
  assert.deepEqual(await startSend(db, mailer, queue().enqueue, ask({ to: ["cy@x.co", "ana@x.co"], expected: 2 })), { status: "started", count: 2 });
  await runSend(db, mailer, "send-1", later());
  assert.deepEqual(inbox.sort(), ["ana@x.co", "cy@x.co"]);
  assert.equal((await record())!.chosen, true);
  assert.equal(await readLeft(), 8);
});

test("someone who unsubscribed can't be emailed, even if chosen", async () => {
  await Promise.all([setLeft(10), join("ana@x.co", "bo@x.co"), db.doc("emailBlocked/one").set({ email: "bo@x.co", reason: "unsubscribed", at: Timestamp.fromDate(new Date("2026-12-10")) })]);
  assert.deepEqual(await startSend(db, pretend().mailer, queue().enqueue, ask({ to: ["bo@x.co"], expected: 1 })), { status: "changed", count: 0 });
});

test("emails Amazon refuses are given back, once", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "bad@x.co", "cy@x.co")]);
  const { mailer } = pretend({ answer: (email) => (email === "bad@x.co" ? "refused" : "sent") });
  await startSend(db, mailer, queue().enqueue, ask());
  await runSend(db, mailer, "send-1", later());
  await runSend(db, mailer, "send-1", later());
  assert.equal(await readLeft(), 1);
  const saved = (await record())!;
  assert.deepEqual([saved.sent, saved.refused, saved.unsure], [2, 1, 0]);
});

test("two workers finishing the same send at once give the refused emails back once", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "bad@x.co", "cy@x.co")]);
  const { inbox, mailer } = pretend({ answer: (email) => (email === "bad@x.co" ? "refused" : "sent") });
  await startSend(db, mailer, queue().enqueue, ask());
  await runSend(db, mailer, "send-1", Date.now() - 1); // Everyone is emailed, and it stops just before finishing.
  await Promise.all(Array.from({ length: 4 }, () => runSend(db, mailer, "send-1", later())));
  assert.equal(await readLeft(), 1);
  assert.equal(inbox.length, 2);
});

test("someone Amazon is too busy for is tried again, without emailing the others twice", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "slow@x.co", "never@x.co")]);
  const { inbox, tries, mailer } = pretend({ answer: (email, time) => (email === "never@x.co" || (email === "slow@x.co" && time < 3) ? "busy" : "sent") });
  await startSend(db, mailer, queue().enqueue, ask());
  await runSend(db, mailer, "send-1", later());
  assert.deepEqual(inbox.sort(), ["ana@x.co", "slow@x.co"]);
  assert.deepEqual([tries.get("ana@x.co"), tries.get("slow@x.co"), tries.get("never@x.co")], [1, 3, 4]);
  assert.equal((await record())!.refused, 1);
});

test("a group with no clear answer is counted as unsure and never sent again", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  let calls = 0;
  const { mailer } = pretend();
  await startSend(db, mailer, queue().enqueue, ask());
  const silent: Mailer = { ...mailer, send: async () => { calls += 1; throw new NoAnswer(); } };
  assert.equal(await runSend(db, silent, "send-1", later()), "done");
  await runSend(db, silent, "send-1", later());
  assert.equal(calls, 1);
  const saved = (await record())!;
  assert.deepEqual([saved.sent, saved.refused, saved.unsure, saved.status], [0, 0, 3, "sent"]);
  assert.equal(await readLeft(), 0);
});

test("if the server dies in the middle, the group it was on isn't emailed twice", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  const { inbox, mailer } = pretend({ perSecond: 1 });
  await startSend(db, mailer, queue().enqueue, ask());
  const crash: Mailer = { ...mailer, send: async (...given) => { await mailer.send(...given); throw new Error("the power went out"); } };
  await assert.rejects(runSend(db, crash, "send-1", later()), /power/);
  assert.equal(await runSend(db, mailer, "send-1", later()), "done");
  assert.deepEqual(inbox.sort(), ["ana@x.co", "bo@x.co", "cy@x.co"]);
  const saved = (await record())!;
  assert.deepEqual([saved.sent, saved.unsure], [2, 1]);
});

test("a long send finishes over several turns", async () => {
  const people = Array.from({ length: 1200 }, (_, index) => `p${String(index).padStart(4, "0")}@x.co`);
  await Promise.all([setLeft(1200), join(...people)]);
  const { inbox, mailer } = pretend({ perSecond: 5000 });
  assert.deepEqual(await startSend(db, mailer, queue().enqueue, ask({ expected: 1200 })), { status: "started", count: 1200 });
  let turns = 1;
  while (await runSend(db, mailer, "send-1", Date.now() - 1) === "more") turns += 1;
  assert.ok(turns > 10 && turns < 40, `${turns} turns`);
  assert.deepEqual(inbox.sort(), people);
  assert.equal((await record())!.sent, 1200);
});

test("it never goes faster than Amazon allows", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  const { mailer } = pretend({ perSecond: 2 });
  const groups: { size: number; at: number }[] = [];
  await startSend(db, mailer, queue().enqueue, ask());
  await runSend(db, { ...mailer, send: (given, people) => { groups.push({ size: people.length, at: Date.now() }); return mailer.send(given, people); } }, "send-1", later());
  assert.deepEqual(groups.map(({ size }) => size), [2, 1]);
  assert.ok(groups[1].at - groups[0].at >= 990);
});

test("with the test lock on, only Luca's address is emailed and the rest is given back", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "luca@x.co", "cy@x.co")]);
  const { inbox, mailer } = pretend();
  const locked = lockTo(mailer, ["luca@x.co"]);
  await startSend(db, locked, queue().enqueue, ask());
  await runSend(db, locked, "send-1", later());
  assert.deepEqual(inbox, ["luca@x.co"]);
  assert.equal(await readLeft(), 2);
});

test("a test goes to the person signed in and uses one email", async () => {
  await setLeft(1);
  const { inbox, mailer } = pretend({ approved: false });
  assert.deepEqual(await sendTest(db, mailer, draft, ["ana@x.co"]), { status: "done", sent: 1, refused: 0, unsure: 0 });
  assert.deepEqual(await sendTest(db, mailer, draft, ["ana@x.co"]), { status: "short", need: 1 });
  assert.deepEqual(inbox, ["ana@x.co"]);
  assert.equal(await readLeft(), 0);
});

test("a test that's refused is given back", async () => {
  await setLeft(1);
  assert.deepEqual(await sendTest(db, pretend({ answer: () => "refused" }).mailer, draft, ["ana@x.co"]), { status: "done", sent: 0, refused: 1, unsure: 0 });
  assert.equal(await readLeft(), 1);
});

test("a test to several addresses uses one email each, and only gives back the refused ones", async () => {
  await setLeft(5);
  const { inbox, mailer } = pretend({ answer: (email) => (email === "bad@x.co" ? "refused" : "sent") });
  assert.deepEqual(await sendTest(db, mailer, draft, ["ana@x.co", "bad@x.co", "cy@x.co"]), { status: "done", sent: 2, refused: 1, unsure: 0 });
  assert.deepEqual([inbox, await readLeft()], [["ana@x.co", "cy@x.co"], 3]);
  assert.deepEqual(await sendTest(db, mailer, draft, ["a@x.co", "b@x.co", "c@x.co", "d@x.co"]), { status: "short", need: 1 });
  assert.equal(await readLeft(), 3);
});

test("a test Amazon never answered says so", async () => {
  await setLeft(1);
  const silent: Mailer = { ...pretend().mailer, send: async () => { throw new NoAnswer(); } };
  assert.deepEqual(await sendTest(db, silent, draft, ["ana@x.co"]), { status: "done", sent: 0, refused: 0, unsure: 1 });
  assert.equal(await readLeft(), 0);
});

test("after an unclear answer, a changed email isn't mistaken for the one that went out", async () => {
  await Promise.all([setLeft(10), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  const { mailer } = pretend();
  const { enqueue } = queue();
  await startSend(db, mailer, enqueue, ask());
  assert.deepEqual(await startSend(db, mailer, enqueue, ask()), { status: "started", count: 3 });
  assert.deepEqual(await startSend(db, mailer, enqueue, ask({ draft: { ...draft, message: richText("Hi, fixed") } })), { status: "earlier", count: 3 });
  assert.deepEqual(await startSend(db, mailer, enqueue, ask({ draft: { ...draft, signature: { signOff: "", logo: true, body: richText("Ana") } } })), { status: "earlier", count: 3 });
  assert.deepEqual(await startSend(db, mailer, enqueue, ask({ to: ["ana@x.co"], expected: 1 })), { status: "earlier", count: 3 });
  assert.equal(await readLeft(), 7);
  assert.deepEqual((await record())!.message, richText("Hi"));
});

test("one bad address doesn't stop the people around it", async () => {
  await Promise.all([setLeft(9), join("ana@x.co", "b,b@x.co", "cy@x.co", "di@x.co", "ed@x.co")]);
  const { inbox, mailer } = pretend();
  const picky: Mailer = { ...mailer, send: async (given, people) => { if (people.includes("b,b@x.co")) throw new Rejected("BadRequestException"); return mailer.send(given, people); } };
  await startSend(db, picky, queue().enqueue, ask({ expected: 5 }));
  await runSend(db, picky, "send-1", later());
  assert.deepEqual(inbox.sort(), ["ana@x.co", "cy@x.co", "di@x.co", "ed@x.co"]);
  const { sent, refused, unsure } = (await record())!;
  assert.deepEqual([sent, refused, unsure, await readLeft()], [4, 1, 0, 5]);
});

test("someone who unsubscribes after Send is pressed isn't emailed, and that email is given back", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "bo@x.co", "cy@x.co"), block(db, "cy@x.co", "unsubscribed", new Date("2026-11-01"))]);
  const { inbox, mailer } = pretend();
  await startSend(db, mailer, queue().enqueue, ask());
  await block(db, "bo@x.co", "unsubscribed", new Date(Date.now() + 1000));
  await runSend(db, mailer, "send-1", later());
  assert.deepEqual(inbox.sort(), ["ana@x.co", "cy@x.co"], "cy signed up again after unsubscribing, so cy still gets it");
  assert.equal(await readLeft(), 1);
});

test("a send that stopped partway can carry on, without emailing anyone again", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  const { inbox, mailer } = pretend({ perSecond: 1 });
  await startSend(db, mailer, queue().enqueue, ask());
  await runSend(db, mailer, "send-1", Date.now() - 1);
  assert.equal(inbox.length, 1);
  const stopped = Timestamp.fromDate(new Date("2026-12-01"));
  await db.doc("emailSends/send-1").update({ movedAt: stopped });
  const { ids, enqueue } = queue();
  assert.equal(await resumeSend(db, enqueue, "send-1"), true);
  assert.deepEqual(ids, ["send-1"]);
  assert.ok((await record())!.movedAt.toMillis() > stopped.toMillis());
  await runSend(db, pretend().mailer, "send-1", later());
  assert.deepEqual([(await record())!.status, (await record())!.sent], ["sent", 3]);
});

test("a finished send, or one that never was, can't be started again this way", async () => {
  await Promise.all([setLeft(3), join("ana@x.co", "bo@x.co", "cy@x.co")]);
  const { mailer } = pretend();
  await startSend(db, mailer, queue().enqueue, ask());
  await runSend(db, mailer, "send-1", later());
  const { ids, enqueue } = queue();
  assert.equal(await resumeSend(db, enqueue, "send-1"), false);
  assert.equal(await resumeSend(db, enqueue, "nothing"), false);
  assert.deepEqual(ids, []);
});
