import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { addPurchase, whoIs } from "../src/account.ts";
import { addAdmin, auth, db, readLeft, reset, tokenFor } from "./local.ts";

beforeEach(reset);
after(() => db.terminate());
const purchase = (sessionId: string) => ({ sessionId, emails: 5000, cents: 83, buyer: "ana@x.co" });

test("an active admin is recognised, whatever the letter case of their email", async () => {
  await addAdmin("ana@x.co");
  assert.deepEqual(await whoIs(auth, db, await tokenFor("Ana@x.co")), { email: "ana@x.co", name: "Ana" });
});

test("nobody gets in without a real sign-in", async () => {
  await addAdmin("ana@x.co");
  for (const header of [undefined, "", "Bearer ", "Bearer nonsense", (await tokenFor("ana@x.co")).replace("Bearer ", "")]) {
    assert.equal(await whoIs(auth, db, header), null, String(header).slice(0, 20));
  }
});

test("an unconfirmed email, a stranger and a switched-off admin are all refused", async () => {
  await addAdmin("ana@x.co");
  await addAdmin("off@x.co", { active: false });
  assert.equal(await whoIs(auth, db, await tokenFor("ana@x.co", false)), null);
  assert.equal(await whoIs(auth, db, await tokenFor("stranger@x.co")), null);
  assert.equal(await whoIs(auth, db, await tokenFor("off@x.co")), null);
});

test("a payment Stripe reports twice is counted once", async () => {
  assert.equal(await addPurchase(db, purchase("cs_1")), true);
  assert.equal(await addPurchase(db, purchase("cs_1")), false);
  assert.equal(await readLeft(), 5000);
});

test("the same payment reported several times at once is counted once", async () => {
  await Promise.all(Array.from({ length: 5 }, () => addPurchase(db, purchase("cs_1"))));
  assert.equal(await readLeft(), 5000);
});

test("payments that arrive together all count, and each is on record", async () => {
  await Promise.all([1, 2, 3, 4, 5].map((number) => addPurchase(db, purchase(`cs_${number}`))));
  assert.equal(await readLeft(), 25000);
  const { createdAt, ...record } = (await db.doc("emailPurchases/cs_1").get()).data()!;
  assert.deepEqual(record, { emails: 5000, cents: 83, buyer: "ana@x.co" });
  assert.ok(createdAt);
});
