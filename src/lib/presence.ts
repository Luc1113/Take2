// Who else has the admin open. No Firebase or React in here.

export type Here = { email: string; name: string; tab: string; browser: string; seenAt: Date };

// Each check-in reads from the same free daily allowance as the public site, so not more often than this.
export const CHECK_IN_EVERY = 60_000;
const GONE_AFTER = 150_000;

export const isStillHere = (seenAt: Date | null, now: Date) => seenAt !== null && now.getTime() - seenAt.getTime() <= GONE_AFTER;

/** Compares with your own check-in rather than this computer's clock, which could be wrong. */
export function othersHere(list: Here[], myEmail: string): Here[] {
  const mine = list.find(({ email }) => email === myEmail);
  if (!mine) return [];
  return list
    .filter(({ email, seenAt }) => email !== myEmail && isStillHere(seenAt, mine.seenAt))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * When your account was last used in another browser. Each account has one entry, which every browser writes over, so
 * `before` is whoever wrote last. If that was you, what was already `known` still stands.
 */
export const seenElsewhere = (before: Here | null, myBrowser: string, known: Date | null) =>
  before?.browser && before.browser !== myBrowser ? before.seenAt : known;

/** "Ana is", or "Ana, Lee and Sam are". */
export const whoIs = (names: string[]) =>
  names.length === 1 ? `${names[0]} is` : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} are`;
