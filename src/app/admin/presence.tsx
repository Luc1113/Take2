import { createContext, useContext, useEffect, useRef, useState, type MutableRefObject } from "react";
import { Layers, UsersRound } from "lucide-react";
import { checkIn, type AdminUser } from "../../lib/adminApi";
import { CHECK_IN_EVERY, isStillHere, othersHere, seenElsewhere, whoIs, type Here } from "../../lib/presence";

/** Names of the other people who have the same tab open. */
export const SameTabContext = createContext<string[]>([]);

/** A name for this browser, kept so that reloading or reopening the page doesn't look like a second one. */
function readBrowserId() {
  const key = "take-2-admin-browser", fresh = crypto.randomUUID();
  try {
    const saved = localStorage.getItem(key);
    if (!saved) localStorage.setItem(key, fresh);
    return saved ?? fresh;
  } catch {
    return fresh;
  }
}

/** Says that you're here, and returns who else is. A page left in the background doesn't count, unless it holds unsaved edits. */
export function usePresence(me: AdminUser, tab: string, unsaved: MutableRefObject<boolean>) {
  const [others, setOthers] = useState<Here[]>([]);
  const [isElsewhere, setIsElsewhere] = useState(false);
  const [browser] = useState(readBrowserId);
  const lastElsewhere = useRef<Date | null>(null);
  useEffect(() => {
    let isCurrent = true;
    const handleCheckIn = async () => {
      if (document.hidden && !unsaved.current) return;
      const { before, list } = await checkIn(me, tab, browser).catch(() => ({ before: null, list: [] }));
      // Noted even if you've since changed tabs, because this check-in has already replaced the other browser's.
      lastElsewhere.current = seenElsewhere(before, browser, lastElsewhere.current);
      if (!isCurrent) return;
      const mine = list.find(({ email }) => email === me.email);
      setOthers(othersHere(list, me.email));
      setIsElsewhere(mine !== undefined && isStillHere(lastElsewhere.current, mine.seenAt));
    };
    void handleCheckIn();
    const timer = window.setInterval(handleCheckIn, CHECK_IN_EVERY);
    document.addEventListener("visibilitychange", handleCheckIn);
    return () => { isCurrent = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", handleCheckIn); };
  }, [me, tab, browser, unsaved]);
  return { others, isElsewhere };
}

const TAB_LOCK = "take-2-admin";

/** Whether the admin is open in another tab of this browser. Each tab holds a shared lock, which the browser drops when it closes. */
export function useOtherTabs() {
  const [hasOthers, setHasOthers] = useState(false);
  useEffect(() => {
    if (!navigator.locks) return;
    let release = () => {};
    const untilClosed = new Promise<void>((resolve) => { release = resolve; });
    const handleCount = async () => {
      const { held = [] } = await navigator.locks.query();
      setHasOthers(held.filter(({ name }) => name === TAB_LOCK).length > 1);
    };
    void navigator.locks.request(TAB_LOCK, { mode: "shared" }, () => { void handleCount(); return untilClosed; });
    const timer = window.setInterval(handleCount, 3000);
    document.addEventListener("visibilitychange", handleCount);
    return () => { release(); window.clearInterval(timer); document.removeEventListener("visibilitychange", handleCount); };
  }, []);
  return hasOthers;
}

const strip = "flex items-start gap-2.5 border-b border-amber-400/40 bg-amber-400/10 px-4 py-2.5 sm:px-6";

export function AlsoHere({ others, hasOtherSessions, labelOf }: { others: Here[]; hasOtherSessions: boolean; labelOf: (tab: string) => string | undefined }) {
  // The status box is always on the page, so screen readers announce people as they arrive.
  return (
    <div role="status">
      {others.length > 0 && (
        <p className={strip}>
          <UsersRound className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <span className="min-w-0 break-words">
            Also signed in:{" "}
            {others.map(({ email, name, tab }, index) => (
              <span key={email}>{index > 0 && ", "}<span className="font-medium">{name}</span>{labelOf(tab) && <span className="text-white/75"> (on {labelOf(tab)})</span>}</span>
            ))}
          </span>
        </p>
      )}
      {hasOtherSessions && <p className={strip}><Layers className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />You have multiple admin sessions open on this account.</p>}
    </div>
  );
}

export function SameTabWarning() {
  const names = useContext(SameTabContext);
  if (!names.length) return null;
  return <p role="status" className="w-full text-amber-300">{whoIs(names)} on this page too. If you both submit changes, the last one can replace the other&apos;s.</p>;
}
