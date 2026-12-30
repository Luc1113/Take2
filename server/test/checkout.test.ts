import { test } from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { createCheckout, readPayment } from "../src/checkout.ts";
import type { Client } from "../src/client.ts";

const client: Client = { id: "take2", name: "Take 2", siteUrl: "https://take2company.com", from: "connect@take2company.com", firebaseProject: "demo-take2" };
const stripe = new Stripe("rk_test_local");
const SECRET = "whsec_local";
const session = (over: object = {}) => ({ id: "cs_1", object: "checkout.session", payment_status: "paid", currency: "usd", amount_total: 83, metadata: { client: "take2", emails: "5000", buyer: "ana@x.co" }, ...over });
const report = (type: string, over: object = {}) => JSON.stringify({ id: "evt_1", object: "event", type, data: { object: session(over) } });
const read = (body: string, secret = SECRET) => readPayment(stripe, SECRET, client, body, stripe.webhooks.generateTestHeaderString({ payload: body, secret }));

test("checkout charges the right price and brings them back to the Email tab", async () => {
  let sent: any;
  const fake = { checkout: { sessions: { create: async (params: unknown) => { sent = params; return { url: "https://checkout.stripe.com/x" }; } } } };
  assert.equal(await createCheckout(fake as unknown as Stripe, client, 5000, "ana@x.co"), "https://checkout.stripe.com/x");
  assert.equal(sent.mode, "payment");
  assert.equal(sent.line_items.length, 1);
  assert.equal(sent.line_items[0].quantity, 1);
  assert.equal(sent.line_items[0].price_data.unit_amount, 116);
  assert.equal(sent.line_items[0].price_data.currency, "usd");
  assert.equal(sent.line_items[0].price_data.product_data.name, "5,000 emails");
  assert.deepEqual(sent.metadata, { client: "take2", emails: "5000", buyer: "ana@x.co" });
  assert.equal(sent.success_url, "https://take2company.com/admin/?paid=1#email");
  assert.equal(sent.cancel_url, "https://take2company.com/admin/#email");
  assert.ok(!("payment_method_types" in sent));
});

test("an amount that isn't for sale never reaches Stripe", async () => {
  await assert.rejects(createCheckout(stripe, client, 999, "ana@x.co"), /isn't for sale/);
});

test("a paid checkout is a payment, straight away or later", () => {
  for (const type of ["checkout.session.completed", "checkout.session.async_payment_succeeded"]) {
    assert.deepEqual(read(report(type)), { sessionId: "cs_1", emails: 5000, cents: 83, buyer: "ana@x.co" });
  }
});

test("nothing is added until the money is there", () => {
  assert.equal(read(report("checkout.session.completed", { payment_status: "unpaid" })), null);
  assert.equal(read(report("checkout.session.async_payment_failed")), null);
  assert.equal(read(report("payment_intent.succeeded")), null);
});

test("another client's payment is ignored", () => {
  assert.equal(read(report("checkout.session.completed", { metadata: { client: "other", emails: "5000", buyer: "x" } })), null);
  assert.equal(read(report("checkout.session.completed", { metadata: {} })), null);
});

test("someone who paid gets their emails, even if the price changed while they were paying", () => {
  assert.deepEqual(read(report("checkout.session.completed", { amount_total: 91 })), { sessionId: "cs_1", emails: 5000, cents: 91, buyer: "ana@x.co" });
});

test("a payment that can't be read is an error, so Stripe keeps showing it", () => {
  assert.throws(() => read(report("checkout.session.completed", { metadata: { client: "take2", emails: "lots" } })), /how many emails/);
});

test("a report that isn't really from Stripe is refused", () => {
  const body = report("checkout.session.completed");
  assert.throws(() => read(body, "whsec_someone_else"));
  const signature = stripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
  assert.throws(() => readPayment(stripe, SECRET, client, body.replace("5000", "9000"), signature));
});
