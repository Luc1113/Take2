// Who else has the admin open. No Firebase or React in here.

export type Here = { email: string; name: string; tab: string; seenAt: Date };

// Each check-in reads from the same free daily allowance as the public site, so not more often than this.
export const CHECK_IN_EVERY = 60_000;
const GONE_AFTER = 150_000;

/** Compares with your own check-in rather than this computer's clock, which could be wrong. */
export function othersHere(list: Here[], myEmail: string): Here[] {
  const mine = list.find(({ email }) => email === myEmail);
  if (!mine) return [];
  return list
    .filter(({ email, seenAt }) => email !== myEmail && mine.seenAt.getTime() - seenAt.getTime() <= GONE_AFTER)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** "Ana is", or "Ana, Lee and Sam are". */
export const whoIs = (names: string[]) =>
  names.length === 1 ? `${names[0]} is` : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} are`;
