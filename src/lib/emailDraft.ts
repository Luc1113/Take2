// Keeps a half-written email in this browser, so signing out or closing the tab doesn't lose it.
import { EMPTY_DRAFT, type Written } from "./email.ts";
import { readRichText } from "./richText.ts";

/**
 * `id` stays with the email until it has gone out, so pressing Send again after a lost connection can't send it twice.
 * The chosen people aren't kept, because their addresses shouldn't stay in the browser after signing out.
 */
export type SavedDraft = { id: string; draft: Written; isPicking: boolean; signatureId: string };
type Box = Pick<Storage, "getItem" | "setItem">;

const keyFor = (admin: string) => `take2-email:${admin}`;

export function readDraft(box: Box, admin: string, newId: () => string): SavedDraft {
  try {
    const { id, draft, isPicking, signatureId } = JSON.parse(box.getItem(keyFor(admin)) ?? "") as SavedDraft;
    const { subject, buttonLabel, buttonLink } = draft;
    const message = readRichText(draft.message);
    if (message && [id, subject, buttonLabel, buttonLink].every((part) => typeof part === "string")) {
      return { id, draft: { subject, message, buttonLabel, buttonLink }, isPicking: isPicking === true, signatureId: typeof signatureId === "string" ? signatureId : "" };
    }
  } catch { /* Nothing saved, or the browser doesn't allow it. */ }
  return { id: newId(), draft: EMPTY_DRAFT, isPicking: false, signatureId: "" };
}

export function saveDraft(box: Box, admin: string, { id, draft, isPicking, signatureId }: SavedDraft): void {
  try {
    box.setItem(keyFor(admin), JSON.stringify({ id, draft, isPicking, signatureId }));
  } catch { /* It still works, but only until the page is closed. */ }
}

// The server tries three times, up to 12 minutes apart, before it gives up.
const GIVES_UP_AFTER = 45 * 60 * 1000;
export const isStopped = ({ isSending, movedAt }: { isSending: boolean; movedAt: Date }, now = Date.now()) =>
  isSending && now - movedAt.getTime() > GIVES_UP_AFTER;
