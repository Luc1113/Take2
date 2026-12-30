import type Stripe from "stripe";
import { priceCents } from "../../src/lib/email.ts";
import type { Payment } from "./account.ts";
import type { Client } from "./client.ts";

const PAID_EVENTS = ["checkout.session.completed", "checkout.session.async_payment_succeeded"];

/** Returns the address of Stripe's payment page. */
export async function createCheckout(stripe: Stripe, client: Client, emails: number, buyer: string): Promise<string> {
  const cents = priceCents(emails);
  if (cents === null) throw new Error("That many emails isn't for sale.");
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: cents, product_data: { name: `${emails.toLocaleString("en-US")} emails` } } }],
    metadata: { client: client.id, emails: String(emails), buyer },
    success_url: `${client.siteUrl}/admin/?paid=1#email`,
    cancel_url: `${client.siteUrl}/admin/#email`,
    integration_identifier: "client-email-packs-qhzvkmtb",
  });
  if (!session.url) throw new Error("Stripe didn't return a payment page.");
  return session.url;
}

/**
 * Reads one of Stripe's reports. Throws if it isn't really from Stripe, and returns null if there's nothing to add.
 * Every client shares one Stripe account, so reports about other clients' payments arrive here too.
 */
export function readPayment(stripe: Stripe, secret: string, client: Client, body: string, signature: string): Payment | null {
  const event = stripe.webhooks.constructEvent(body, signature, secret);
  if (!PAID_EVENTS.includes(event.type)) return null;
  const session = event.data.object as Stripe.Checkout.Session;
  if (session.payment_status !== "paid" || session.metadata?.client !== client.id) return null;
  // Not checked against today's price, which could have changed since checkout opened. They paid, so they get them.
  const emails = Number(session.metadata.emails);
  if (!Number.isInteger(emails) || emails < 1) throw new Error("A payment doesn't say how many emails it was for.");
  return { sessionId: session.id, emails, cents: session.amount_total ?? 0, buyer: session.metadata.buyer ?? "" };
}
