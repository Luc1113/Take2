import type { CopyText } from "./copy";
import type { Catalog, General, StaffMember } from "./content";
import type { DropboxEvent } from "./dropbox";
import type { MediaEvent } from "./media";

/** Unsaved edits. The admin puts them on its own window, and the page inside its preview frame reads them from there. */
export type Draft = { staff?: StaffMember[]; catalog?: Catalog; general?: General; copy?: CopyText; media?: MediaEvent[]; dropbox?: DropboxEvent[] };
declare global {
  interface Window { take2Draft?: Draft }
}

export function previewDraft(): Draft | null {
  try {
    return window.parent !== window ? window.parent.take2Draft ?? null : null;
  } catch {
    return null; // Framed by another website.
  }
}
