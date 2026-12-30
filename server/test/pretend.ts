// Runs the email server on this computer for trying out the admin. Nothing leaves it: "emails" are printed here,
// and "checkout" is a page with a Pay button. Start the emulators first, then:
//   npm run pretend --prefix server
//   VITE_EMULATOR=true VITE_EMAIL_URL=http://localhost:8787 npm run dev
import { createServer } from "node:http";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { addPurchase, whoIs } from "../src/account.ts";
import { block } from "../src/blocked.ts";
import type { Client } from "../src/client.ts";
import { openDb } from "../src/db.ts";
import type { Mailer } from "../src/mailer.ts";
import { answer, type Services } from "../src/routes.ts";
import { resumeSend, runSend, sendTest, startSend } from "../src/send.ts";
import { priceCents } from "../../src/lib/email.ts";

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error("This only runs against the emulators.");
const PORT = 8787;
const SITE = process.env.SITE ?? "http://localhost:5173";
// The site always uses the real project's name, even against the emulators.
const client: Client = { id: "take2", name: "Take 2", siteUrl: SITE, from: "connect@take2company.com", firebaseProject: "take2-company" };
const { db } = openDb(client.firebaseProject);
// Local sign-ins belong to the project the emulators were started with, whatever the site calls itself.
const auth = getAuth(initializeApp({ projectId: "demo-take2" }, "sign-ins"));
const mailer: Mailer = {
  limits: async () => ({ approved: true, perSecond: 2, leftToday: 50000 }),
  send: async (draft, people) => { console.log(`"${draft.subject}" ->`, people.join(", ")); return people.map((email) => (email.startsWith("bad") ? "refused" : "sent")); },
};
const enqueue = async (id: string) => { setTimeout(() => { runSend(db, mailer, id, Date.now() + 90_000).catch(console.error); }, 500); };
const services: Services = {
  client, unsubscribeSecret: "pretend", whoIs: (header) => whoIs(auth, db, header),
  buy: async (emails, buyer) => `http://localhost:${PORT}/checkout?emails=${emails}&buyer=${encodeURIComponent(buyer)}`,
  readPayment: () => null, addPurchase: (payment) => addPurchase(db, payment),
  sendTest: (draft, to) => sendTest(db, mailer, draft, to), startSend: (input) => startSend(db, mailer, enqueue, input), resumeSend: (id) => resumeSend(db, enqueue, id), block: (email, reason, at) => block(db, email, reason, at),
};

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  let body = "";
  request.on("data", (part) => { body += part; }).on("end", async () => {
    response.setHeader("access-control-allow-origin", SITE).setHeader("access-control-allow-headers", "authorization, content-type");
    if (request.method === "OPTIONS") return response.end();
    if (url.pathname === "/checkout") {
      const emails = Number(url.searchParams.get("emails"));
      if (request.method !== "POST") return response.setHeader("content-type", "text/html").end(`<h1>Pretend checkout</h1><form method="post"><button>Pay for ${emails} emails</button></form>`);
      setTimeout(() => { void addPurchase(db, { sessionId: `cs_${crypto.randomUUID()}`, emails, cents: priceCents(emails) ?? 0, buyer: url.searchParams.get("buyer") ?? "" }); }, 4000);
      return response.writeHead(303, { location: `${SITE}/admin/?paid=1#email` }).end();
    }
    const reply = await answer(services, { rawPath: url.pathname, requestContext: { http: { method: request.method ?? "GET" }, domainName: `localhost:${PORT}` }, headers: request.headers as Record<string, string>, queryStringParameters: Object.fromEntries(url.searchParams), body });
    response.writeHead(reply.statusCode, reply.headers).end(reply.body);
  });
}).listen(PORT, () => console.log(`Pretend email server on http://localhost:${PORT}`));
