import { GetAccountCommand, SendBulkEmailCommand, SESv2Client, type SESv2ClientConfig } from "@aws-sdk/client-sesv2";
import type { EmailDraft } from "../../src/lib/email.ts";
import { renderEmail } from "../../src/lib/emailMessage.ts";
import type { Client } from "./client.ts";

/** `busy` means Amazon didn't take it and it's safe to try again. */
export type Outcome = "sent" | "refused" | "busy";
export type Limits = { approved: boolean; perSecond: number; leftToday: number };
export type Mailer = {
  limits(): Promise<Limits>;
  /** One outcome per person, in order. Throws NoAnswer when Amazon may or may not have sent them, and Rejected when it sent none. */
  send(draft: EmailDraft, people: string[]): Promise<Outcome[]>;
};
export class NoAnswer extends Error {}
/** Amazon couldn't read the request, so nobody in it was emailed. One bad address can be enough to cause it. */
export class Rejected extends Error {}

const BUSY = ["ACCOUNT_THROTTLED", "TRANSIENT_FAILURE"];
const UNREADABLE = ["BadRequestException", "MessageRejected"];
const SLOW_DOWN = ["TooManyRequestsException", "ThrottlingException", "Throttling"];

/** For sending. It never retries by itself, because after a timeout that could email the same people twice. */
export const carefulSes = (wait = 25_000, over: SESv2ClientConfig = {}) =>
  new SESv2Client({ maxAttempts: 1, requestHandler: { connectionTimeout: 5000, requestTimeout: wait, throwOnRequestTimeout: true }, ...over });

/** `ses` must not retry by itself. See carefulSes. */
export function sesMailer(ses: Pick<SESv2Client, "send">, client: Client, unsubscribeUrl: (email: string) => string): Mailer {
  return {
    async limits() {
      const { ProductionAccessEnabled, SendingEnabled, SendQuota } = await ses.send(new GetAccountCommand({}));
      return {
        approved: ProductionAccessEnabled === true && SendingEnabled === true,
        perSecond: SendQuota?.MaxSendRate ?? 1,
        leftToday: Math.max(0, Math.floor((SendQuota?.Max24HourSend ?? 0) - (SendQuota?.SentLast24Hours ?? 0))),
      };
    },
    async send(draft, people) {
      // Amazon swaps {{unsubscribe}} for each person's own link.
      const { subject, html, text } = renderEmail(draft, { siteUrl: client.siteUrl, unsubscribeUrl: "{{unsubscribe}}" });
      try {
        const { BulkEmailEntryResults: results = [] } = await ses.send(new SendBulkEmailCommand({
          FromEmailAddress: `${client.name} <${client.from}>`,
          ReplyToAddresses: [client.from],
          ConfigurationSetName: `${client.id}-email`,
          DefaultContent: { Template: { TemplateContent: { Subject: subject, Html: html, Text: text }, TemplateData: JSON.stringify({ unsubscribe: client.siteUrl }) } },
          BulkEmailEntries: people.map((email) => ({
            Destination: { ToAddresses: [email] },
            ReplacementEmailContent: { ReplacementTemplate: { ReplacementTemplateData: JSON.stringify({ unsubscribe: unsubscribeUrl(email) }) } },
            ReplacementHeaders: [
              { Name: "List-Unsubscribe", Value: `<${unsubscribeUrl(email)}>` },
              { Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" },
            ],
          })),
        }));
        if (results.length !== people.length) throw new NoAnswer(`Amazon answered for ${results.length} of ${people.length} people.`);
        return results.map(({ Status = "" }) => (Status === "SUCCESS" ? "sent" : BUSY.includes(Status) ? "busy" : "refused"));
      } catch (error) {
        if (error instanceof NoAnswer) throw error;
        const { name = "", $metadata } = error as { name?: string; $metadata?: { httpStatusCode?: number } };
        const status = $metadata?.httpStatusCode ?? 0;
        if (status === 429 || SLOW_DOWN.includes(name)) return people.map(() => "busy");
        if (UNREADABLE.includes(name)) throw new Rejected(name);
        if (status >= 400 && status < 500) {
          console.error("Amazon turned down a group:", name);
          return people.map(() => "refused");
        }
        throw new NoAnswer(name || "No answer from Amazon.");
      }
    },
  };
}

/** For testing: only these addresses are emailed, and everyone else is refused without asking Amazon. */
export function lockTo(mailer: Mailer, allowed: string[]): Mailer {
  const open = new Set(allowed.map((email) => email.trim().toLowerCase()));
  return {
    // Amazon lets verified addresses be emailed before it approves the account, and these are the only ones that can be.
    limits: async () => ({ ...(await mailer.limits()), approved: true }),
    async send(draft, people) {
      const through = people.filter((email) => open.has(email));
      const outcomes = through.length ? await mailer.send(draft, through) : [];
      return people.map((email) => (open.has(email) ? outcomes[through.indexOf(email)] : "refused"));
    },
  };
}

/** Applies the `only-to` setting. Real sending needs the word "everyone", so a missing setting can't email the list. */
export const withLock = (mailer: Mailer, onlyTo = "") =>
  onlyTo.trim() === "everyone" ? mailer : lockTo(mailer, onlyTo.split(",").filter((email) => email.trim()));
