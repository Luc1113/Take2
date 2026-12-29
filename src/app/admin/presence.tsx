import { createContext, useContext, useEffect, useState, type MutableRefObject } from "react";
import { UsersRound } from "lucide-react";
import { checkIn, type AdminUser } from "../../lib/adminApi";
import { CHECK_IN_EVERY, othersHere, whoIs, type Here } from "../../lib/presence";

/** Names of the other people who have the same tab open. */
export const SameTabContext = createContext<string[]>([]);

/** Says that you're here, and returns who else is. A page left in the background doesn't count, unless it holds unsaved edits. */
export function usePresence(me: AdminUser, tab: string, unsaved: MutableRefObject<boolean>) {
  const [others, setOthers] = useState<Here[]>([]);
  useEffect(() => {
    let isCurrent = true;
    const handleCheckIn = async () => {
      if (document.hidden && !unsaved.current) return;
      const list = await checkIn(me, tab).catch(() => []);
      if (isCurrent) setOthers(othersHere(list, me.email));
    };
    void handleCheckIn();
    const timer = window.setInterval(handleCheckIn, CHECK_IN_EVERY);
    document.addEventListener("visibilitychange", handleCheckIn);
    return () => { isCurrent = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", handleCheckIn); };
  }, [me, tab, unsaved]);
  return others;
}

export function AlsoHere({ others, labelOf }: { others: Here[]; labelOf: (tab: string) => string | undefined }) {
  // The status box is always on the page, so screen readers announce people as they arrive.
  return (
    <div role="status">
      {others.length > 0 && (
        <p className="flex items-start gap-2.5 border-b border-amber-400/40 bg-amber-400/10 px-4 py-2.5 sm:px-6">
          <UsersRound className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <span className="min-w-0 break-words">
            Also signed in:{" "}
            {others.map(({ email, name, tab }, index) => (
              <span key={email}>{index > 0 && ", "}<span className="font-medium">{name}</span>{labelOf(tab) && <span className="text-white/75"> (on {labelOf(tab)})</span>}</span>
            ))}
          </span>
        </p>
      )}
    </div>
  );
}

export function SameTabWarning() {
  const names = useContext(SameTabContext);
  if (!names.length) return null;
  return <p role="status" className="w-full text-amber-300">{whoIs(names)} on this page too. If you both submit changes, the last one can replace the other&apos;s.</p>;
}
