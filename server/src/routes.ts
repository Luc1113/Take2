import { cleanDraft, priceCents, readSignature, readTestAddresses, type EmailDraft } from "../../src/lib/email.ts";
import { readRichText } from "../../src/lib/richText.ts";
import type { Admin, Payment } from "./account.ts";
import { readUnsubscribe } from "./blocked.ts";
import type { Client } from "./client.ts";
import type { StartResult, TestResult } from "./send.ts";
import { unsubscribePage } from "./unsubscribePage.ts";

/** What the routes need from outside. `base` is this server's own address, for unsubscribe links. */
export type Services = {
  client: Client;
  unsubscribeSecret: string;
  whoIs(authorization?: string): Promise<Admin | null>;
  buy(emails: number, buyer: string): Promise<string>;
  readPayment(body: string, signature: string): Payment | null;
  addPurchase(payment: Payment): Promise<boolean>;
  sendTest(draft: EmailDraft, to: string[], base: string): Promise<TestResult>;
  startSend(input: { id: string; draft: EmailDraft; to: string[] | null; expected: number; by: Admin }, base: string): Promise<StartResult>;
  resumeSend(id: string): Promise<boolean>;
  block(email: string, reason: "unsubscribed", at: Date): Promise<void>;
};
export type WebRequest = {
  rawPath: string; requestContext: { http: { method: string }; domainName: string }; headers: Record<string, string | undefined>;
  queryStringParameters?: Record<string, string | undefined>; body?: string; isBase64Encoded?: boolean;
};
export type WebReply = { statusCode: number; headers: Record<string, string>; body: string };

const json = (statusCode: number, body: unknown): WebReply => ({ statusCode, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(body) });
const page = (statusCode: number, body: string): WebReply => ({ statusCode, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" }, body });
const wrong = (error: string) => json(400, { error });

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const isId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
const isListOfText = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");

/** The draft as it should be sent, or null if something is missing. The page shows what needs fixing before it gets here. */
function readDraft(value: unknown): EmailDraft | null {
  const { subject, buttonLabel, buttonLink, ...given } = (value ?? {}) as Record<string, unknown>;
  const message = readRichText(given.message);
  const signature = readSignature(given.signature);
  if (!message || (given.signature !== null && !signature) || ![subject, buttonLabel, buttonLink].every((part) => typeof part === "string")) return null;
  const { value: ready, errors } = cleanDraft({ subject, message, signature, buttonLabel, buttonLink } as EmailDraft);
  return Object.keys(errors).length ? null : ready;
}

function readJson(body: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(body);
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function route(services: Services, request: WebRequest): Promise<WebReply> {
  const { client } = services;
  const { rawPath: path, headers, queryStringParameters: query = {} } = request;
  const { http: { method }, domainName } = request.requestContext;
  const body = Buffer.from(request.body ?? "", request.isBase64Encoded ? "base64" : "utf8").toString("utf8");
  const base = `https://${domainName}`;

  if (path === "/unsubscribe" && (method === "GET" || method === "POST")) {
    const email = readUnsubscribe(services.unsubscribeSecret, query.e, query.s);
    if (!email) return page(400, unsubscribePage("invalid", client));
    if (method === "GET") return page(200, unsubscribePage("ask", client));
    await services.block(email, "unsubscribed", new Date());
    return page(200, unsubscribePage("done", client));
  }
  if (method !== "POST") return json(404, { error: "Not found." });

  if (path === "/stripe") {
    let payment: Payment | null;
    try {
      payment = services.readPayment(body, headers["stripe-signature"] ?? "");
    } catch {
      return wrong("That isn't from Stripe.");
    }
    if (payment) await services.addPurchase(payment);
    return json(200, { received: true });
  }

  if (!["/buy", "/test", "/send", "/resume"].includes(path)) return json(404, { error: "Not found." });
  const by = await services.whoIs(headers.authorization);
  if (!by) return json(401, { error: "Sign in again." });
  const given = readJson(body);

  if (path === "/buy") {
    if (typeof given.emails !== "number" || priceCents(given.emails) === null) return wrong("That many emails isn't for sale.");
    return json(200, { url: await services.buy(given.emails, by.email) });
  }
  if (path === "/resume") return isId(given.id) ? json(200, { resumed: await services.resumeSend(given.id) }) : wrong("That isn't a send.");
  const draft = readDraft(given.draft);
  if (!draft) return wrong("The email isn't finished.");
  const { id, to, expected } = given;
  if (path === "/test") {
    const tests = isListOfText(to) ? readTestAddresses(to.join("\n")) : null;
    if (!tests?.value.length || tests.error || tests.value.length !== (to as string[]).length) return wrong("Those aren't addresses a test can go to.");
    return json(200, await services.sendTest(draft, tests.value, base));
  }
  if (!isId(id) || !Number.isInteger(expected) || !(to === null || isListOfText(to))) return wrong("That send isn't complete.");
  return json(200, await services.startSend({ id, draft, to, expected: expected as number, by }, base));
}

/** Logs where something failed, but not the message, which could have someone's address in it. */
export function logFailure(what: string, error: unknown) {
  const { name, code, stack } = error as { name?: string; code?: unknown; stack?: string };
  console.error(what, name, code ?? "", (stack ?? "").split("\n").filter((line) => /^\s+at /.test(line)).slice(0, 4).join("\n"));
}

export async function answer(services: Services, request: WebRequest): Promise<WebReply> {
  try {
    return await route(services, request);
  } catch (error) {
    logFailure(`${request.requestContext.http.method} ${request.rawPath} failed:`, error);
    return json(500, { error: "Something went wrong. Try again." });
  }
}
