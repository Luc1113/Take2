import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { addAdmin, db, documents, reset, tokenFor } from "./local.ts";

beforeEach(reset);
after(() => db.terminate());
const PATHS = ["email/account", "emailPurchases/cs_1", "emailSends/one", "emailSends/one/people/0", "emailBlocked/abc"];
const status = async (path: string, authorization?: string, method = "GET") => (await fetch(`${documents}/${path}`, {
  method, headers: { "Content-Type": "application/json", ...(authorization && { Authorization: authorization }) },
  ...(method === "PATCH" && { body: JSON.stringify({ fields: { left: { integerValue: "99999" } } }) }),
})).status;

test("admins can see the email records, but only the server can change them", async () => {
  await addAdmin("ana@x.co", { role: "owner" });
  await Promise.all(PATHS.map((path) => db.doc(path).set({ left: 1 })));
  const owner = await tokenFor("ana@x.co");
  for (const path of PATHS) {
    assert.equal(await status(path, owner), 200, `owner reads ${path}`);
    assert.equal(await status(path, owner, "PATCH"), 403, `owner changes ${path}`);
    assert.equal(await status(path, owner, "DELETE"), 403, `owner deletes ${path}`);
  }
});

test("visitors, strangers and switched-off admins see nothing", async () => {
  await addAdmin("off@x.co", { active: false });
  await Promise.all(PATHS.map((path) => db.doc(path).set({ left: 1 })));
  for (const who of [undefined, await tokenFor("stranger@x.co"), await tokenFor("off@x.co")]) {
    for (const path of PATHS) {
      assert.equal(await status(path, who), 403);
      assert.equal(await status(path, who, "PATCH"), 403);
    }
  }
});

const signature = (over: object = {}) => ({ name: { stringValue: "Front desk" }, signOff: { stringValue: "" }, logo: { booleanValue: true }, body: { mapValue: { fields: { type: { stringValue: "doc" }, content: { arrayValue: { values: [{ mapValue: { fields: { type: { stringValue: "paragraph" } } } }] } } } } }, ...over });
const saveSignature = async (fields: object, authorization?: string) => (await fetch(`${documents}/emailSignatures/one`, {
  method: "PATCH", headers: { "Content-Type": "application/json", ...(authorization && { Authorization: authorization }) }, body: JSON.stringify({ fields }),
})).status;

test("any admin can write, change and delete signatures", async () => {
  await addAdmin("ed@x.co", { role: "editor" });
  const editor = await tokenFor("ed@x.co");
  assert.equal(await saveSignature(signature(), editor), 200);
  assert.equal(await saveSignature(signature({ name: { stringValue: "Ana" } }), editor), 200);
  assert.equal(await status("emailSignatures/one", editor), 200);
  assert.equal(await status("emailSignatures/one", editor, "DELETE"), 200);
});

test("a signature needs a name and a body, and nothing else", async () => {
  await addAdmin("ed@x.co", { role: "editor" });
  const editor = await tokenFor("ed@x.co");
  for (const over of [{ name: { stringValue: "" } }, { name: { stringValue: "a".repeat(61) } }, { body: { stringValue: "Ana" } }, { body: undefined }, { logo: { stringValue: "yes" } }, { signOff: { stringValue: "a".repeat(101) } }, { signOff: undefined }, { extra: { stringValue: "x" } }]) {
    assert.equal(await saveSignature(signature(over), editor), 403, JSON.stringify(over));
  }
});

test("nobody else can see or change signatures", async () => {
  await addAdmin("off@x.co", { active: false });
  await db.doc("emailSignatures/one").set({ name: "Ana", body: {} });
  for (const who of [undefined, await tokenFor("stranger@x.co"), await tokenFor("off@x.co")]) {
    assert.equal(await status("emailSignatures/one", who), 403);
    assert.equal(await saveSignature(signature(), who), 403);
    assert.equal(await status("emailSignatures/one", who, "DELETE"), 403);
  }
});

const saveTests = async (to: string[], authorization?: string, path = "tests", extra: object = {}) => (await fetch(`${documents}/emailSettings/${path}`, {
  method: "PATCH", headers: { "Content-Type": "application/json", ...(authorization && { Authorization: authorization }) },
  body: JSON.stringify({ fields: { to: { arrayValue: { values: to.map((stringValue) => ({ stringValue })) } }, ...extra } }),
})).status;

test("any admin can choose where tests go, up to five addresses", async () => {
  await addAdmin("ed@x.co", { role: "editor" });
  const editor = await tokenFor("ed@x.co");
  const five = [1, 2, 3, 4, 5].map((n) => `a${n}@x.co`);
  for (const to of [[], ["ana@x.co"], five]) assert.equal(await saveTests(to, editor), 200, to.join());
  assert.equal(await status("emailSettings/tests", editor), 200);
  for (const to of [["ana"], ["ana@x.co", "Bo@x.co"], [...five, "a6@x.co"], [...five.slice(1), "nope"]]) assert.equal(await saveTests(to, editor), 403, to.join());
  assert.equal(await saveTests(["ana@x.co"], editor, "other"), 403);
  assert.equal(await saveTests(["ana@x.co"], editor, "tests", { extra: { stringValue: "x" } }), 403);
});

test("nobody else can see or change where tests go", async () => {
  await addAdmin("off@x.co", { active: false });
  await db.doc("emailSettings/tests").set({ to: ["ana@x.co"] });
  for (const who of [undefined, await tokenFor("stranger@x.co"), await tokenFor("off@x.co")]) {
    assert.equal(await status("emailSettings/tests", who), 403);
    assert.equal(await saveTests(["bo@x.co"], who), 403);
  }
});
