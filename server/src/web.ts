import Stripe from "stripe";
import { addPurchase, whoIs } from "./account.ts";
import { block } from "./blocked.ts";
import { createCheckout, readPayment } from "./checkout.ts";
import { openDb } from "./db.ts";
import { answer, type Services, type WebReply, type WebRequest } from "./routes.ts";
import { resumeSend, sendTest, startSend } from "./send.ts";
import { enqueue, openMailer, readClient, readSecrets } from "./setup.ts";

async function connect(): Promise<Services> {
  const client = readClient();
  const secrets = await readSecrets(client, ["google-key", "stripe-key", "stripe-webhook", "unsubscribe"]);
  const { auth, db } = openDb(client.firebaseProject, secrets["google-key"]);
  const stripe = new Stripe(secrets["stripe-key"]);
  const mailer = (base: string) => openMailer(client, secrets.unsubscribe, base);
  return {
    client,
    unsubscribeSecret: secrets.unsubscribe,
    whoIs: (authorization) => whoIs(auth, db, authorization),
    buy: (emails, buyer) => createCheckout(stripe, client, emails, buyer),
    readPayment: (body, signature) => readPayment(stripe, secrets["stripe-webhook"], client, body, signature),
    addPurchase: (payment) => addPurchase(db, payment),
    sendTest: async (draft, to, base) => sendTest(db, await mailer(base), draft, to),
    startSend: async (input, base) => startSend(db, await mailer(base), enqueue, input),
    resumeSend: (id) => resumeSend(db, enqueue, id),
    block: (email, reason, at) => block(db, email, reason, at),
  };
}

let services: Promise<Services> | undefined;
export async function handler(request: WebRequest): Promise<WebReply> {
  // Tried again on the next request if it fails, so one bad moment doesn't break this copy for good.
  services ??= connect().catch((error) => { services = undefined; throw error; });
  return answer(await services, request);
}
