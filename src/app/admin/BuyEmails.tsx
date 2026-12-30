import { useState } from "react";
import { CUSTOM_MAX, CUSTOM_MIN, dollars, PACKS, priceCents } from "../../lib/email";
import { buyEmails, SignInAgain } from "../../lib/emailApi";
import { EditorModal, Field, inputStyle } from "./ui";

const amount = (emails: number) => emails.toLocaleString("en-US");
const CUSTOM = "custom";

export function BuyEmails({ need, onClose }: { need: number; onClose: () => void }) {
  const [choice, setChoice] = useState<number | typeof CUSTOM>(() => PACKS.find((pack) => pack >= need) ?? CUSTOM);
  const [custom, setCustom] = useState(() => (need > PACKS[PACKS.length - 1] ? String(Math.min(need, CUSTOM_MAX)) : ""));
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const typed = Number(custom.replace(/[,\s]/g, ""));
  const emails = choice === CUSTOM ? typed : choice;
  const cents = priceCents(emails);
  const limits = `Any number from ${amount(CUSTOM_MIN)} to ${amount(CUSTOM_MAX)}.`;

  const handleCheckout = async () => {
    if (cents === null || isBusy) return setProblem(cents === null ? limits : null);
    setIsBusy(true);
    setProblem(null);
    // Opened during the click, or the browser would block it as a pop-up.
    const tab = window.open("", "_blank");
    try {
      const url = await buyEmails(emails);
      if (!tab) { setLink(url); setIsBusy(false); return; }
      tab.opener = null;
      tab.location.href = url;
      onClose();
    } catch (error) {
      tab?.close();
      setIsBusy(false);
      setProblem(error instanceof SignInAgain ? "Sign in again to buy emails." : "Checkout didn't open. Check your connection and try again.");
    }
  };

  return (
    <EditorModal title="Buy more emails" submitLabel={cents === null ? "Check out" : `Check out for ${dollars(cents)}`} busyLabel="Opening..." dirty={false} busy={isBusy} problem={problem} onSubmit={handleCheckout} onClose={onClose}>
      <fieldset>
        <legend className="mb-3 text-white/75">One email to one person uses one. They never expire.</legend>
        <div className="divide-y divide-white/10 border border-white/15">
          {PACKS.map((pack) => (
            <label key={pack} className={`flex cursor-pointer items-center gap-3 px-4 py-3.5 ${choice === pack ? "bg-white/10" : "hover:bg-white/5"}`}>
              <input type="radio" name="emails" checked={choice === pack} onChange={() => { setChoice(pack); setProblem(null); }} className="h-5 w-5 accent-red-600" />
              <span className="font-medium">{amount(pack)} emails</span>
              <span className="ml-auto text-white/80">{dollars(priceCents(pack)!)}</span>
            </label>
          ))}
          <label className={`flex cursor-pointer items-center gap-3 px-4 py-3.5 ${choice === CUSTOM ? "bg-white/10" : "hover:bg-white/5"}`}>
            <input type="radio" name="emails" checked={choice === CUSTOM} onChange={() => { setChoice(CUSTOM); setProblem(null); }} className="h-5 w-5 accent-red-600" />
            <span className="font-medium">Another amount</span>
            {choice === CUSTOM && cents !== null && <span className="ml-auto text-white/80">{dollars(cents)}</span>}
          </label>
        </div>
      </fieldset>
      {choice === CUSTOM && (
        <Field label="How many emails?" error={custom && cents === null ? limits : undefined} hint={limits}>{(props) => (
          <input {...props} autoFocus inputMode="numeric" value={custom} onChange={(event) => { setCustom(event.target.value); setProblem(null); }} className={inputStyle} />
        )}</Field>
      )}
      <p className="text-white/70">You&apos;ll pay on Stripe&apos;s page in a new tab. The price only covers sending costs and card fees.</p>
      {link && <p role="status">Your browser blocked the new tab. <a href={link} target="_blank" rel="noreferrer" onClick={onClose} className="text-red-400 underline underline-offset-4">Open checkout</a></p>}
    </EditorModal>
  );
}
