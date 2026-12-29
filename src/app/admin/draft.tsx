import { createContext, useCallback, useContext, useEffect, useMemo, useState, type MutableRefObject, type ReactNode } from "react";
import { useBlocker } from "react-router";
import { ArrowLeft, Check, Eye, Monitor, Smartphone } from "lucide-react";
import type { Draft } from "../../lib/preview";
import { SameTabWarning } from "./presence";
import { PageTitle, primaryButton, Problem, quietButton, UnsavedDialog } from "./ui";

/** Lets the Sign out button know whether edits would be lost. */
export const UnsavedContext = createContext<MutableRefObject<boolean>>({ current: false });

type Phase = "loading" | "failed" | "editing" | "saving" | "saved";

/** Holds edits until they are submitted. `check` returns a cleaned copy to save, or null if something needs fixing. */
export function useDraft<T>(read: () => Promise<T>, publish: (before: T, after: T) => Promise<void>, check?: (value: T) => T | null) {
  const [base, setBase] = useState<T | null>(null);
  const [value, setValue] = useState<T | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPhase("loading");
    try {
      const current = await read();
      setBase(current);
      setValue(current);
      setPhase("editing");
    } catch {
      setPhase("failed");
    }
  }, [read]);
  useEffect(() => { void load(); }, [load]);

  const dirty = useMemo(() => JSON.stringify(base) !== JSON.stringify(value), [base, value]);
  const change = (next: T) => { setValue(next); setProblem(null); setPhase("editing"); };
  const cancel = () => { setValue(base); setProblem(null); setPhase("editing"); };
  const submit = async () => {
    if (base === null || value === null || phase === "saving") return;
    const ready = check ? check(value) : value;
    if (ready === null) { setProblem("Fix the highlighted fields, then submit again."); return; }
    setPhase("saving");
    setProblem(null);
    try {
      await publish(base, ready);
      setBase(ready);
      setValue(ready);
      setPhase("saved");
    } catch {
      setPhase("editing");
      setProblem("Your changes weren't saved. Check your connection and submit again.");
    }
  };
  return { value, dirty, phase, problem, load, change, cancel, submit };
}

function UnsavedGuard({ dirty }: { dirty: boolean }) {
  const flag = useContext(UnsavedContext);
  useEffect(() => {
    flag.current = dirty;
    if (!dirty) return;
    // Closing or reloading the tab shows the browser's own version of this warning.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => { flag.current = false; window.removeEventListener("beforeunload", warn); };
  }, [dirty, flag]);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    dirty && (currentLocation.pathname !== nextLocation.pathname || currentLocation.hash !== nextLocation.hash));
  return blocker.state === "blocked" ? <UnsavedDialog onResume={blocker.reset} onCancel={blocker.proceed} /> : null;
}

export type PreviewPage = { label: string; path: string; showing?: string };
type DraftPageProps<T> = {
  title: string; note?: string; draft: ReturnType<typeof useDraft<T>>; pages: PreviewPage[]; toPreview: (value: T) => Draft; children: ReactNode;
};

export function DraftPage<T>({ title, note, draft, pages, toPreview, children }: DraftPageProps<T>) {
  const [isPreviewing, setIsPreviewing] = useState(false);
  const { value, dirty, phase, problem } = draft;
  const isSaving = phase === "saving";

  return (
    <>
      <PageTitle title={title} note={note} />
      <UnsavedGuard dirty={dirty} />
      {phase === "loading" && <p role="status" className="mt-8 text-white/70">Loading...</p>}
      {phase === "failed" && <div className="mt-8"><Problem onRetry={draft.load}>This page didn&apos;t load. Check your connection.</Problem></div>}
      {value !== null && phase !== "loading" && phase !== "failed" && (
        <>
          <div className="sticky top-0 z-30 -mx-4 mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-white/15 bg-[#0a0a0a] px-4 py-3 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8">
            <p role="status" className="flex items-center gap-2">
              {dirty ? <><span className="h-2.5 w-2.5 rounded-full bg-amber-400" />Unsaved changes</>
                : phase === "saved" ? <><Check className="h-5 w-5 text-emerald-400" />Your changes are live</>
                : <span className="text-white/65">No changes yet</span>}
            </p>
            <div className="flex flex-wrap gap-2.5">
              {dirty && <button type="button" onClick={draft.cancel} disabled={isSaving} className={quietButton}>Cancel changes</button>}
              <button type="button" onClick={() => setIsPreviewing(true)} className={quietButton}><Eye className="h-4 w-4" />Preview</button>
              <button type="button" onClick={draft.submit} disabled={!dirty || isSaving} className={primaryButton}>{isSaving ? "Submitting..." : "Submit changes"}</button>
            </div>
            {problem && <p role="alert" className="w-full text-red-400">{problem}</p>}
            <SameTabWarning />
          </div>
          <div className="mt-6">{children}</div>
          {isPreviewing && (
            <Preview draft={toPreview(value)} pages={pages} dirty={dirty} onClose={() => setIsPreviewing(false)}
              onSubmit={() => { setIsPreviewing(false); void draft.submit(); }} />
          )}
        </>
      )}
    </>
  );
}

function Preview({ draft, pages, dirty, onClose, onSubmit }: { draft: Draft; pages: PreviewPage[]; dirty: boolean; onClose: () => void; onSubmit: () => void }) {
  const [page, setPage] = useState(pages[0]);
  const [isPhone, setIsPhone] = useState(false);
  // The page in the frame reads this as it loads, so it has to be there before the frame is.
  useState(() => { window.take2Draft = draft; });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => { delete window.take2Draft; document.body.style.overflow = ""; window.removeEventListener("keydown", onKeyDown); };
    // Runs once: the preview is rebuilt each time it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollToChange = (frame: HTMLIFrameElement) => {
    if (!page.showing) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      const target = frame.contentDocument?.querySelector(page.showing!);
      if (target) target.scrollIntoView();
      if (target || ++tries > 30) window.clearInterval(timer);
    }, 100);
  };
  const sizeButton = (active: boolean) => `grid h-11 w-11 place-items-center border border-white/20 ${active ? "bg-white text-black" : "text-white/75 hover:text-white"}`;

  return (
    <div role="dialog" aria-modal="true" aria-label="Preview" className="fixed inset-0 z-[80] flex flex-col bg-[#1b1b1b]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/20 bg-black px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" autoFocus onClick={onClose} className={quietButton}><ArrowLeft className="h-4 w-4" />Back to editing</button>
          <p>{dirty ? "Preview. These changes aren't live yet." : "This is what's live now."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {pages.length > 1 && (
            <select aria-label="Page to preview" value={page.label} onChange={(event) => setPage(pages.find((entry) => entry.label === event.target.value)!)} className="h-11 border border-white/20 bg-black px-3">
              {pages.map((entry) => <option key={entry.label}>{entry.label}</option>)}
            </select>
          )}
          <div className="hidden md:flex" role="group" aria-label="Screen size">
            <button type="button" aria-label="Desktop" aria-pressed={!isPhone} onClick={() => setIsPhone(false)} className={sizeButton(!isPhone)}><Monitor className="h-5 w-5" /></button>
            <button type="button" aria-label="Phone" aria-pressed={isPhone} onClick={() => setIsPhone(true)} className={sizeButton(isPhone)}><Smartphone className="h-5 w-5" /></button>
          </div>
          {dirty && <button type="button" onClick={onSubmit} className={primaryButton}>Submit changes</button>}
        </div>
      </div>
      <iframe key={page.label} title={`Preview of ${page.label}`} src={page.path} onLoad={(event) => scrollToChange(event.currentTarget)}
        className={`mx-auto min-h-0 w-full flex-1 bg-black ${isPhone ? "max-w-[390px] border-x border-white/20" : ""}`} />
    </div>
  );
}
