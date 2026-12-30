// Prices, checks and recipients for emails to the mailing list. The admin and the email server both use this.
import { EMPTY_TEXT, plainText, readRichText, trimLines, webAddress, type RichText } from "./richText.ts";
import { latestByEmail, type Signup } from "./signups.ts";

export const PACKS = [1000, 5000, 10000];
export const CUSTOM_MIN = 1000;
export const CUSTOM_MAX = 100000;

/**
 * What sending costs plus 25 cents, rounded up, so a purchase never loses money. Null if that many can't be bought.
 * Amazon charges $0.10 per 1,000, and a cent more covers its charge for data. Stripe charges 30 cents and up to 4.4%, for foreign cards.
 */
export function priceCents(emails: number): number | null {
  if (!Number.isInteger(emails) || emails < CUSTOM_MIN || emails > CUSTOM_MAX) return null;
  // (emails x 0.011 + 30 + 25) / 0.956, in whole numbers so rounding can't be off by a cent.
  return Math.ceil((emails * 11 + 55000) / 956);
}
export const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** `signOff` is a line like "Best regards," above the rest, and `logo` puts the logo beside it. */
export type EmailSignature = { signOff: string; logo: boolean; body: RichText };
export type EmailDraft = { subject: string; message: RichText; signature: EmailSignature | null; buttonLabel: string; buttonLink: string };
/** What someone writes. The signature is picked from the saved ones, so it's added when the email is sent. */
export type Written = Omit<EmailDraft, "signature">;
export type EmailErrors = Partial<Record<keyof EmailDraft, string>>;
export const EMPTY_DRAFT: Written = { subject: "", message: EMPTY_TEXT, buttonLabel: "", buttonLink: "" };

const SUBJECT_MAX = 150;
const MESSAGE_MAX = 20000;
const SIGNATURE_MAX = 2000;
const SIGN_OFF_MAX = 100;
const LABEL_MAX = 40;
const squeeze = (text: string) => text.trim().replace(/\s+/g, " ");

export function readSignature(value: unknown): EmailSignature | null {
  const { signOff, logo, ...given } = (value ?? {}) as Record<string, unknown>;
  const body = readRichText(given.body);
  return body && typeof signOff === "string" && typeof logo === "boolean" ? { signOff, logo, body } : null;
}
function cleanSignature(signature: EmailSignature | null): EmailSignature | null {
  const clean = signature && { signOff: squeeze(signature.signOff), logo: signature.logo, body: trimLines(signature.body) };
  return clean && (clean.signOff || clean.logo || clean.body.content.length) ? clean : null;
}

export function cleanDraft(draft: EmailDraft): { value: EmailDraft; errors: EmailErrors } {
  const value = {
    subject: squeeze(draft.subject),
    message: trimLines(draft.message),
    signature: cleanSignature(draft.signature),
    buttonLabel: squeeze(draft.buttonLabel),
    buttonLink: webAddress(draft.buttonLink) ?? draft.buttonLink.trim(),
  };
  const errors: EmailErrors = {};
  if (!value.subject) errors.subject = "Enter a subject.";
  else if (value.subject.length > SUBJECT_MAX) errors.subject = `Keep the subject under ${SUBJECT_MAX} characters.`;

  if (!value.message.content.length) errors.message = "Write a message.";
  else if (!readRichText(value.message) || plainText(value.message).length > MESSAGE_MAX) errors.message = "That message is too long to send.";
  const { signature } = value;
  if (signature && (!readSignature(signature) || plainText(signature.body).length > SIGNATURE_MAX || signature.signOff.length > SIGN_OFF_MAX)) errors.signature = "That signature is too long.";

  if (value.buttonLink && !value.buttonLabel) errors.buttonLabel = "Enter what the button says, or clear its link.";
  else if (value.buttonLabel.length > LABEL_MAX) errors.buttonLabel = `Keep the button under ${LABEL_MAX} characters.`;

  if (value.buttonLabel && !value.buttonLink) errors.buttonLink = "Enter where the button goes, or clear its words.";
  else if (value.buttonLink && !webAddress(value.buttonLink)) errors.buttonLink = "Enter a full web address, like https://take2company.com/media/.";
  return { value, errors };
}

export const TESTS_MAX = 5;
const ADDRESS = /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/;
/** Reads the addresses typed for tests, on lines or with commas. */
export function readTestAddresses(typed: string): { value: string[]; error?: string } {
  const value = [...new Set(typed.split(/[\s,;]+/).map(sameCase).filter(Boolean))];
  const wrong = value.find((email) => email.length > 254 || !ADDRESS.test(email));
  if (wrong) return { value, error: `"${wrong}" isn't an email address.` };
  return value.length > TESTS_MAX ? { value, error: `Tests can go to up to ${TESTS_MAX} addresses.` } : { value };
}

/** Someone who shouldn't be emailed. */
export type Blocked = { email: string; reason: "unsubscribed" | "bounced" | "complained"; at: Date };
const sameCase = (email: string) => email.trim().toLowerCase();
const WHY_NOT_ADD: Record<Blocked["reason"], string> = {
  unsubscribed: "This person unsubscribed. They can rejoin with the form on the homepage.",
  bounced: "Emails to this address bounce, so it can't be added.",
  complained: "This person marked an email as spam, so they can't be added.",
};
/** Why an admin can't put this address on the list. A new signup undoes an unsubscribe, so that has to come from the person. */
export function whyNotAdd(email: string, blocked: Blocked[]): string | undefined {
  const stop = blocked.find((item) => sameCase(item.email) === sameCase(email));
  return stop && WHY_NOT_ADD[stop.reason];
}

/** One address per person who can be emailed. `chosen` narrows it to those people, and null means everyone. */
export function pickRecipients(signups: Signup[], blocked: Blocked[], chosen: string[] | null = null): string[] {
  const stops = new Map(blocked.map((item) => [sameCase(item.email), item]));
  const wanted = chosen && new Set(chosen.map(sameCase));
  return latestByEmail(signups).filter(({ email, createdAt }) => {
    if (wanted && !wanted.has(sameCase(email))) return false;
    const stop = stops.get(sameCase(email));
    // Signing up again undoes an unsubscribe. It can't fix an address that bounces or someone who reported spam.
    return !stop || (stop.reason === "unsubscribed" && createdAt > stop.at);
  }).map(({ email }) => sameCase(email)).sort();
}
