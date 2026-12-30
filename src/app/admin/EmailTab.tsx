import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { Eye, Monitor, Send, Smartphone, X } from "lucide-react";
import type { AdminUser } from "../../lib/adminApi";
import { cleanDraft, EMPTY_DRAFT, pickRecipients, type EmailDraft, type EmailErrors, type Written } from "../../lib/email";
import { isStopped, readDraft, saveDraft, type SavedDraft } from "../../lib/emailDraft";
import { byName, readEmail, readLeft, readSend, resumeEmail, sendEmail, sendTestEmail, SignInAgain, type EmailInfo, type PastSend, type SendResult, type Signature } from "../../lib/emailApi";
import { renderEmail } from "../../lib/emailMessage";
import { latestByEmail } from "../../lib/signups";
import { BuyEmails } from "./BuyEmails";
import { ChoosePeople } from "./ChoosePeople";
import { sectionHeading } from "./generalForm";
import { MessageEditor } from "./MessageEditor";
import { dateAndTime, type Outreach } from "./outreach";
import { SignatureEditor } from "./SignatureEditor";
import { TestAddresses } from "./TestAddresses";
import { Empty, Field, iconButton, inputStyle, PageTitle, primaryButton, Problem, quietButton } from "./ui";

const amount = (count: number) => count.toLocaleString("en-US");
const people = (count: number) => `${amount(count)} ${count === 1 ? "person" : "people"}`;
const emails = (count: number) => `${amount(count)} ${count === 1 ? "email" : "emails"}`;
const SIGN_IN = "Your sign-in ran out. Sign out and back in, then try again. Your email is saved.";
const OFFLINE = "That didn't go through. Check your connection and try again.";
const newId = () => crypto.randomUUID();
// Looked up each time, because a browser that blocks storage throws as soon as it's touched.
const browser = { getItem: (key: string) => localStorage.getItem(key), setItem: (key: string, value: string) => localStorage.setItem(key, value) };

export function EmailTab({ outreach, me }: { outreach: Outreach; me: AdminUser }) {
  const { data, failed: listFailed, reload: reloadList } = outreach;
  const [info, setInfo] = useState<EmailInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<SavedDraft>(() => readDraft(browser, me.email, newId));
  const { draft, isPicking } = saved; // `isPicking` is whether it goes to chosen people instead of everyone.
  const change = (part: Partial<SavedDraft>) => setSaved((current) => ({ ...current, ...part }));
  const [errors, setErrors] = useState<EmailErrors>({});
  const [chosen, setChosen] = useState<string[]>([]);
  const [open, setOpen] = useState<"buy" | "people" | "preview" | "send" | "signature" | "newSignature" | "tests" | null>(null);
  const [test, setTest] = useState<{ busy?: boolean; good?: string; bad?: string }>({});
  const [news, setNews] = useState<string | null>(null);
  const isWaitingForPayment = useNewPayment(info?.left, (left) => setInfo((current) => current && { ...current, left }));

  useEffect(() => { saveDraft(browser, me.email, saved); }, [me.email, saved]);

  const load = useCallback(async () => {
    setFailed(false);
    try { setInfo(await readEmail()); } catch { setFailed(true); }
  }, []);
  useEffect(() => {
    void load();
    const onFocus = () => { void load(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  // Follows a send while it's going out. Two small reads each time, because the free database has a daily limit.
  const running = info?.sends.find((send) => send.isSending && !isStopped(send))?.id;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const [send, left] = await Promise.all([readSend(running), readLeft()]).catch(() => [null, 0] as const);
      if (send) setInfo((current) => current && { ...current, left, sends: current.sends.map((item) => (item.id === running ? send : item)) });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [running]);

  const signups = data?.signups;
  const everyone = useMemo(() => pickRecipients(signups ?? [], info?.blocked ?? []), [signups, info?.blocked]);
  const reachable = useMemo(() => { const open = new Set(everyone); return latestByEmail(signups ?? []).filter(({ email }) => open.has(email.toLowerCase())); }, [signups, everyone]);
  const to = useMemo(() => (isPicking ? pickRecipients(signups ?? [], info?.blocked ?? [], chosen) : everyone), [isPicking, chosen, signups, info?.blocked, everyone]);
  const leftOut = latestByEmail(signups ?? []).length - everyone.length;
  const need = info ? to.length - info.left : 0;
  const signature = info?.signatures.find(({ id }) => id === saved.signatureId) ?? null;
  const whole: EmailDraft = { ...draft, signature };
  const testTo = info?.tests.length ? info.tests : [me.email];

  const touch = (key: keyof EmailDraft) => { setErrors((current) => ({ ...current, [key]: undefined })); setTest({}); setNews(null); };
  const set = <Key extends keyof Written>(key: Key, value: Written[Key]) => { setSaved((current) => ({ ...current, draft: { ...current.draft, [key]: value } })); touch(key); };
  const setSignatures = (update: (signatures: Signature[]) => Signature[], signatureId: string) => {
    setInfo((current) => current && { ...current, signatures: byName(update(current.signatures)) });
    change({ signatureId });
    touch("signature");
    setOpen(null);
  };
  /** The checked draft, or null after pointing out what needs fixing. */
  const check = () => {
    const { value, errors: found } = cleanDraft(whole);
    setErrors(found);
    if (!Object.keys(found).length) return value;
    // Goes to the first problem once it's marked, because it's often off screen.
    window.setTimeout(() => document.querySelector<HTMLElement>("main [aria-invalid=true]")?.focus());
    return null;
  };
  const handleTest = async () => {
    const ready = check();
    if (!ready || test.busy) return;
    setTest({ busy: true });
    try {
      const result = await sendTestEmail(ready, testTo);
      if (result.status === "short") { setTest({}); setOpen("buy"); return; }
      const { sent, refused, unsure } = result;
      const where = testTo.length === 1 ? testTo[0] : `${amount(refused)} of ${testTo.length} addresses`;
      setTest({
        good: sent ? `Test sent to ${sent === testTo.length ? testTo.join(", ") : `${sent} of ${testTo.length} addresses`}. It can take a minute to arrive.` : undefined,
        bad: [
          refused && `It couldn't be delivered to ${where}, so ${refused === 1 ? "that email was" : "those emails were"} given back.`,
          unsure && "We couldn't tell if the test went through. Check for it before you send another.",
        ].filter(Boolean).join(" ") || undefined,
      });
      void load();
    } catch (error) {
      setTest({ bad: error instanceof SignInAgain ? SIGN_IN : OFFLINE });
    }
  };
  const handleStarted = (count: number) => {
    setOpen(null);
    setSaved({ id: newId(), draft: EMPTY_DRAFT, isPicking: false, signatureId: saved.signatureId });
    setChosen([]);
    setTest({});
    setNews(`Your email is on its way to ${people(count)}.`);
    void load();
  };

  const input = (key: "subject" | "buttonLabel" | "buttonLink", label: string, hint?: string, type = "text") => (
    <Field label={label} error={errors[key]} hint={hint}>{(props) => (
      <input {...props} type={type} value={draft[key]} onChange={(event) => set(key, event.target.value)} className={inputStyle} />
    )}</Field>
  );

  return (
    <>
      <PageTitle title="Email" note="Write to your mailing list from connect@take2company.com.">
        {info && <div className="flex flex-wrap items-center gap-4">
          <p role="status"><span className="text-2xl font-medium">{amount(info.left)}</span> <span className="text-white/75">{info.left === 1 ? "email" : "emails"} left</span></p>
          <button type="button" onClick={() => setOpen("buy")} className={quietButton}>Buy more</button>
        </div>}
      </PageTitle>
      {isWaitingForPayment && <p role="status" className="mt-6 border border-white/15 px-4 py-3">Thanks for your payment. If your new emails aren&apos;t counted yet, they will be in a moment.</p>}
      {(failed || listFailed) && <div className="mt-6"><Problem onRetry={() => { if (failed) void load(); if (listFailed) void reloadList(); }}>This page didn&apos;t load fully. Check your connection.</Problem></div>}
      {(!info || !data) && !failed && !listFailed && <p role="status" className="mt-8 text-white/70">Loading...</p>}
      {info && data && <>
        {news && <p role="status" className="mt-6 border border-emerald-500/50 bg-emerald-500/10 px-4 py-3">{news}</p>}
        <div className="mt-6 max-w-3xl space-y-5">
          <fieldset>
            <legend className="mb-2 font-medium">To</legend>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <label className="flex cursor-pointer items-center gap-2.5"><input type="radio" name="to" checked={!isPicking} onChange={() => change({ isPicking: false })} className="h-5 w-5 accent-red-600" />Everyone, {people(everyone.length)}</label>
              <label className="flex cursor-pointer items-center gap-2.5"><input type="radio" name="to" checked={isPicking} onChange={() => { change({ isPicking: true }); if (!chosen.length) setOpen("people"); }} className="h-5 w-5 accent-red-600" />Choose people</label>
              {isPicking && <button type="button" onClick={() => setOpen("people")} className="text-red-400 underline underline-offset-4">{to.length ? `${people(to.length)} chosen. Change` : "Choose"}</button>}
            </div>
            {leftOut > 0 && <p className="mt-2 text-sm text-white/65">{people(leftOut)} on your list unsubscribed or can&apos;t be reached, so they&apos;re left out.</p>}
          </fieldset>
          {input("subject", "Subject")}
          <Field label="Message" error={errors.message}>{(props) => (
            <MessageEditor key={saved.id} {...props} label="Message" value={draft.message} onChange={(value) => set("message", value)} />
          )}</Field>
          <div className="grid gap-5 sm:grid-cols-2">
            {input("buttonLabel", "Button (optional)", "For example: Sign up")}
            {input("buttonLink", "Button opens", "For example: take2company.com/build-schedule", "url")}
          </div>
          <Field label="Signature" error={errors.signature}>{(props) => (
            <div className="flex flex-wrap gap-3">
              <select {...props} value={signature?.id ?? ""} onChange={(event) => { change({ signatureId: event.target.value }); touch("signature"); }} className={`${inputStyle} [color-scheme:dark] sm:w-72`}>
                <option value="">None</option>
                {info.signatures.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
              {signature && <button type="button" onClick={() => setOpen("signature")} className={quietButton}>Edit</button>}
              <button type="button" onClick={() => setOpen("newSignature")} className={quietButton}>New signature</button>
            </div>
          )}</Field>
          <div className="flex flex-wrap items-center gap-3 border-t border-white/15 pt-5">
            <button type="button" onClick={() => setOpen("preview")} className={quietButton}><Eye className="h-4 w-4" />Preview</button>
            <button type="button" onClick={handleTest} disabled={test.busy} className={quietButton}>{test.busy ? "Sending..." : "Send a test"}</button>
            <span className="ml-auto flex flex-wrap items-center gap-3">
              {need > 0 && <span className="text-white/75">You need {amount(need)} more</span>}
              {need > 0
                ? <button type="button" onClick={() => setOpen("buy")} className={primaryButton}>Buy more</button>
                : <button type="button" disabled={!to.length} onClick={() => check() && setOpen("send")} className={primaryButton}><Send className="h-4 w-4" />Send to {people(to.length)}</button>}
            </span>
          </div>
          <p className="break-words text-white/75">Tests go to {testTo.join(", ")}. <button type="button" onClick={() => setOpen("tests")} className="text-red-400 underline underline-offset-4">Change<span className="sr-only"> where tests go</span></button></p>
          {test.good && <p role="status" className="text-emerald-400">{test.good}</p>}
          {test.bad && <p role="alert" className="text-red-400">{test.bad}</p>}
        </div>
        <section className="mt-12">
          <h2 className={sectionHeading}>Past emails</h2>
          {!info.sends.length ? <Empty>Emails you send will show up here.</Empty> : (
            <ul className="divide-y divide-white/10 border border-white/15">{info.sends.map((send) => <PastEmail key={send.id} send={send} onChanged={load} />)}</ul>
          )}
        </section>
      </>}
      {open === "buy" && <BuyEmails need={need} onClose={() => setOpen(null)} />}
      {open === "people" && <ChoosePeople people={reachable} chosen={chosen} onClose={() => setOpen(null)} onChoose={(picked) => { setChosen(picked); change({ isPicking: true }); setNews(null); setOpen(null); }} />}
      {(open === "newSignature" || (open === "signature" && signature)) && (
        <SignatureEditor signature={open === "signature" ? signature : null} onClose={() => setOpen(null)}
          onSaved={(made) => setSignatures((list) => [...list.filter(({ id }) => id !== made.id), made], made.id)}
          onDeleted={(gone) => setSignatures((list) => list.filter(({ id }) => id !== gone), "")} />
      )}
      {open === "tests" && info && <TestAddresses tests={info.tests} me={me.email} onClose={() => setOpen(null)} onSaved={(tests) => { setInfo((current) => current && { ...current, tests }); setTest({}); setOpen(null); }} />}
      {open === "preview" && <EmailPreview draft={cleanDraft(whole).value} onClose={() => setOpen(null)} />}
      {open === "send" && info && (
        <ConfirmSend id={saved.id} draft={cleanDraft(whole).value} to={isPicking ? to : null} count={to.length} left={info.left} onStarted={handleStarted} onClose={() => setOpen(null)}
          onEarlier={() => change({ id: newId() })} onChanged={() => { void reloadList(); void load(); }} />
      )}
    </>
  );
}

/** After coming back from Stripe, checks for the new emails for up to a minute. Stripe can take a few seconds to report a payment. */
function useNewPayment(left: number | undefined, onLeft: (left: number) => void) {
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const isBack = new URLSearchParams(search).has("paid");
  const [before, setBefore] = useState<number | null>(null);
  useEffect(() => { if (isBack && before === null && left !== undefined) setBefore(left); }, [isBack, before, left]);
  const isDone = before !== null && left !== undefined && left > before;
  useEffect(() => {
    if (!isBack) return;
    const finish = () => navigate({ search: "", hash }, { replace: true });
    if (isDone) { finish(); return; }
    const timer = window.setInterval(() => { readLeft().then(onLeft, () => {}); }, 3000);
    const stop = window.setTimeout(finish, 60_000);
    return () => { window.clearInterval(timer); window.clearTimeout(stop); };
    // `onLeft` and `navigate` only pass values along.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBack, isDone]);
  return isBack && !isDone;
}

function PastEmail({ send, onChanged }: { send: PastSend; onChanged: () => Promise<void> }) {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isStuck = isStopped(send);
  const handleContinue = async () => {
    setIsBusy(true);
    setProblem(null);
    try {
      await resumeEmail(send.id);
      await onChanged();
    } catch (error) {
      setProblem(error instanceof SignInAgain ? SIGN_IN : OFFLINE);
    }
    setIsBusy(false);
  };
  const details = [
    dateAndTime(send.createdAt),
    send.isSending ? `${isStuck ? "Stopped partway" : "Sending"}, ${amount(send.sent)} of ${amount(send.total)}` : `${amount(send.sent)} sent${send.chosen ? " to people you chose" : ""}`,
    send.refused && !send.isSending && `${amount(send.refused)} couldn't be sent and ${send.refused === 1 ? "was" : "were"} given back`,
    send.unsure && !send.isSending && `${amount(send.unsure)} may not have gone through`,
    send.by && `by ${send.by}`,
  ].filter(Boolean);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0"><p className="break-words font-medium">{send.subject}</p><p className="text-white/70">{details.join(" · ")}</p></div>
      {isStuck && <button type="button" onClick={handleContinue} disabled={isBusy} className={quietButton}>{isBusy ? "Starting..." : "Send the rest"}</button>}
      {problem && <p role="alert" className="w-full text-red-400">{problem}</p>}
    </li>
  );
}

type ConfirmProps = { id: string; draft: EmailDraft; to: string[] | null; count: number; left: number; onStarted: (count: number) => void; onEarlier: () => void; onChanged: () => void; onClose: () => void };

/** `id` only changes once an email has gone out, so trying again after a lost connection can't send it twice, even from a new window. */
function ConfirmSend({ id, draft, to, count, left, onStarted, onEarlier, onChanged, onClose }: ConfirmProps) {
  const [expected] = useState(count);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isOver, setIsOver] = useState(false); // The answer won't change by pressing Send again.

  const explain = (result: Exclude<SendResult, { status: "started" }>) => {
    if (result.status === "changed") return `Your list just changed. It's now ${people(result.count)}. Close this and check before sending.`;
    if (result.status === "earlier") return `Your earlier try did go through, to ${people(result.count)}. This version wasn't sent. Look at Past emails before you send it.`;
    if (result.status === "short") return `You need ${amount(result.need)} more emails to send this.`;
    if (result.status === "overLimit") return `Amazon will only send ${emails(result.leftToday)} more today. Try again tomorrow, or choose fewer people.`;
    return "Amazon isn't letting this account send to everyone right now. Nothing was sent.";
  };
  const handleSend = async () => {
    if (isBusy || isOver) return;
    setIsBusy(true);
    setProblem(null);
    try {
      const result = await sendEmail(id, draft, to, expected);
      if (result.status === "started") return onStarted(result.count);
      setProblem(explain(result));
      setIsOver(true);
      if (result.status === "earlier") onEarlier();
      onChanged();
    } catch (error) {
      setProblem(error instanceof SignInAgain ? SIGN_IN : "We couldn't tell if that went through. Press Send again to check. It won't be sent twice.");
      onChanged(); // Past emails shows it if it did go through.
    }
    setIsBusy(false);
  };

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && !isBusy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[120] bg-black/75" />
        <Dialog.Content role="alertdialog" onInteractOutside={(event) => event.preventDefault()} className="fixed left-1/2 top-1/2 z-[121] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 border border-white/25 bg-[#111] p-6 font-['Work_Sans'] text-white shadow-2xl">
          <Dialog.Title className="text-xl font-medium">Send to {people(expected)}?</Dialog.Title>
          <Dialog.Description className="mt-2 leading-7 text-white/75">&ldquo;{draft.subject}&rdquo; uses {emails(expected)}{left >= expected && ` and leaves ${amount(left - expected)}`}. It can&apos;t be undone.</Dialog.Description>
          {problem && <p role="alert" className="mt-4 text-red-400">{problem}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onClose} disabled={isBusy} className={quietButton}>{isOver ? "Close" : "Cancel"}</button>
            {!isOver && <button type="button" onClick={handleSend} disabled={isBusy} className={primaryButton}>{isBusy ? "Sending..." : "Send"}</button>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function EmailPreview({ draft, onClose }: { draft: EmailDraft; onClose: () => void }) {
  const [isPhone, setIsPhone] = useState(false);
  const { subject, html } = renderEmail(draft, { siteUrl: window.location.origin, unsubscribeUrl: "#" });
  const size = (label: string, isOn: boolean, icon: ReactNode, onClick: () => void) => (
    <button type="button" aria-label={label} aria-pressed={isOn} onClick={onClick} className={`grid h-11 w-11 place-items-center border border-white/20 ${isOn ? "bg-white text-black" : "text-white/70 hover:text-white"}`}>{icon}</button>
  );
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/75" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-3 z-[91] mx-auto flex max-w-3xl flex-col border border-white/20 bg-[#0e0e0e] font-['Work_Sans'] text-white shadow-2xl sm:inset-6">
          <div className="flex items-center gap-3 border-b border-white/15 px-4 py-3">
            <Dialog.Title className="min-w-0 flex-1 truncate text-lg font-medium">{subject || "No subject yet"}</Dialog.Title>
            <div className="hidden sm:flex" role="group" aria-label="Screen size">
              {size("Computer", !isPhone, <Monitor className="h-5 w-5" />, () => setIsPhone(false))}
              {size("Phone", isPhone, <Smartphone className="h-5 w-5" />, () => setIsPhone(true))}
            </div>
            <button type="button" aria-label="Close preview" onClick={onClose} className={iconButton}><X className="h-5 w-5" /></button>
          </div>
          {/* The sandbox stops anything in the email from running or opening. Without allow-same-origin, some browsers get its width wrong. */}
          <iframe title="Email preview" sandbox="allow-same-origin" srcDoc={html} className={`mx-auto min-h-0 w-full flex-1 bg-[#f3f3f3] ${isPhone ? "max-w-[390px]" : ""}`} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
