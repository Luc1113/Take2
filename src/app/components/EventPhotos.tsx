import { useEffect, useRef, useState, type FormEvent } from "react";
import { ExternalLink, Lock, Search } from "lucide-react";
import { cleanCode, searchEvents, type ListedEvent } from "../../lib/dropbox";
import { eventTitle, shortEventDate } from "../../lib/media";
import { unlockDropbox, useContact, useCopy, useDropbox } from "../../lib/useContent";

const SHOWN_AT_FIRST = 5;
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500";
const action = `inline-flex h-11 w-full items-center justify-center gap-2.5 px-5 font-['Oswald'] text-sm uppercase tracking-[0.12em] transition-colors sm:w-44 ${focusRing}`;
const redAction = `${action} bg-red-600 hover:bg-red-700 disabled:cursor-wait disabled:opacity-70`;
const plainAction = `${action} border border-white/25 hover:border-white/60`;

/** Lets parents find their event's photo folder on Dropbox. Shows nothing until there is one. */
export function EventPhotos() {
  const copy = useCopy();
  const { data, failed, retry } = useDropbox();
  const [query, setQuery] = useState("");
  const [isShowingAll, setIsShowingAll] = useState(false);
  if (!failed && !data?.length) return null;

  const found = searchEvents(data ?? [], query);
  const visible = query.trim() || isShowingAll ? found : found.slice(0, SHOWN_AT_FIRST);

  return (
    <section id="event-photos" aria-labelledby="event-photos-title" className="mx-auto max-w-7xl scroll-mt-28 px-5 pt-10 sm:scroll-mt-20 sm:px-6">
      <h2 id="event-photos-title" className="font-['Bebas_Neue'] text-4xl tracking-wide md:text-5xl">Find Your Event</h2>
      <p className="mt-2 max-w-2xl leading-7 text-white/75">{copy("dropboxIntro")}</p>
      {failed ? (
        <div role="alert" className="mt-5 flex flex-wrap items-center gap-4 border border-white/15 p-4">
          <p>The event photos didn&apos;t load.</p>
          <button type="button" onClick={retry} className={plainAction}>Try again</button>
        </div>
      ) : <>
        <div className="relative mt-5">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/60" />
          <input type="search" aria-label="Search events by studio or date" placeholder="Studio or date" value={query} onChange={(event) => setQuery(event.target.value)} className="h-13 w-full border border-white/20 bg-black pl-12 pr-4 text-base text-white outline-none transition-colors placeholder:text-white/55 focus:border-red-600 [color-scheme:dark]" />
        </div>
        <p role="status" className="sr-only">{query.trim() && `${found.length} ${found.length === 1 ? "event" : "events"} found`}</p>
        {!found.length && <p className="border border-t-0 border-white/15 p-5 text-white/75">No events match &ldquo;{query.trim()}&rdquo;. Try part of the studio&apos;s name, or the date.</p>}
        <ul className="divide-y divide-white/10 border border-t-0 border-white/15 empty:hidden">
          {visible.map((event) => <EventRow key={event.id} event={event} />)}
        </ul>
        {visible.length < found.length && <button type="button" onClick={() => setIsShowingAll(true)} className={`mt-4 text-white/80 underline underline-offset-4 hover:text-white ${focusRing}`}>Show all {found.length} events</button>}
      </>}
    </section>
  );
}

function EventRow({ event }: { event: ListedEvent }) {
  const contact = useContact();
  const [isAsking, setIsAsking] = useState(false);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "wrong" | "failed">("idle");
  const [unlocked, setUnlocked] = useState("");
  const name = eventTitle(event);
  const link = event.link || unlocked;
  const id = `code-${event.id}`;
  const linkRef = useRef<HTMLAnchorElement>(null);
  // The code form disappears once it works, so move on to the link that replaced it.
  useEffect(() => { if (unlocked) linkRef.current?.focus(); }, [unlocked]);

  const handleSubmit = async (submit: FormEvent) => {
    submit.preventDefault();
    if (status === "checking" || !cleanCode(code)) return;
    setStatus("checking");
    try {
      const answer = await unlockDropbox(event.id, code);
      setUnlocked(answer ?? "");
      setStatus(answer ? "idle" : "wrong");
    } catch {
      setStatus("failed");
    }
  };

  let problem = "";
  if (status === "wrong") problem = `That code didn't work. Check it and try again, or email ${contact.email}.`;
  if (status === "failed") problem = "Couldn't check the code. Check your connection and try again.";

  return (
    <li className="p-4 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1 basis-60">
          <h3 className="break-words font-['Oswald'] text-lg leading-snug">{event.name}</h3>
          {event.date && <p className="text-white/70">{shortEventDate(event.date)}</p>}
        </div>
        {link ? (
          <a ref={linkRef} href={link} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Open photos from ${name} on Dropbox`} className={redAction}>Open photos<ExternalLink className="h-4 w-4" /></a>
        ) : !isAsking && (
          <button type="button" onClick={() => setIsAsking(true)} aria-label={`Enter the code for ${name}`} className={plainAction}><Lock className="h-4 w-4" />Enter code</button>
        )}
      </div>
      {isAsking && !link && (
        <form onSubmit={handleSubmit} noValidate className="mt-4">
          <label htmlFor={id} className="text-white/80">Event code</label>
          <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
            <input id={id} autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={(change) => { setCode(change.target.value); if (status !== "checking") setStatus("idle"); }} aria-invalid={status === "wrong"} aria-describedby={problem ? `${id}-problem` : undefined} className={`h-11 w-full border bg-black px-3.5 text-base uppercase tracking-wider text-white outline-none transition-colors focus:border-red-600 sm:max-w-xs ${status === "wrong" ? "border-red-500" : "border-white/20"}`} />
            <button type="submit" disabled={status === "checking"} className={redAction}>{status === "checking" ? "Checking..." : "Unlock photos"}</button>
          </div>
          {problem && <p id={`${id}-problem`} role="alert" className="mt-2 text-red-400 [overflow-wrap:anywhere]">{problem}</p>}
        </form>
      )}
    </li>
  );
}
