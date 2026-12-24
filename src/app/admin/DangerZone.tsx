import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Download } from "lucide-react";
import { deleteAll, listAdmins, readEverything, setOffline, switchOffEditors } from "../../lib/adminApi";
import { readGeneral } from "../../lib/useContent";
import type { Outreach } from "./outreach";
import { Field, inputStyle, Problem, quietButton } from "./ui";

const redButton = "inline-flex h-11 shrink-0 items-center justify-center border border-red-600 px-4 text-red-400 transition-colors hover:bg-red-600 hover:text-white disabled:border-white/15 disabled:bg-transparent disabled:text-white/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500";
const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

type Action = {
  title: string; note: string; button: string; disabled?: boolean;
  /** What the confirmation says. Anything that can't be undone also asks for this word. */
  warning: string; word?: string;
  /** Returns the message to show afterwards. */
  run: () => Promise<string>;
};

/** For owners only. These take effect straight away, without Submit changes. */
export function DangerZone({ outreach }: { outreach: Outreach }) {
  const { data, update } = outreach;
  const [state, setState] = useState<{ offline: boolean; editors: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState<Action | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [backup, setBackup] = useState<"idle" | "working" | "failed">("idle");

  const load = async () => {
    setFailed(false);
    try {
      const [general, users] = await Promise.all([readGeneral(), listAdmins()]);
      setState({ offline: general?.offline === true, editors: users.filter((user) => user.role === "editor" && user.active).length });
    } catch {
      setFailed(true);
    }
  };
  useEffect(() => { void load(); }, []);

  const handleBackup = async () => {
    setBackup("working");
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await readEverything(), null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `take2-backup-${new Date().toLocaleDateString("sv-SE")}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBackup("idle");
    } catch {
      setBackup("failed");
    }
  };

  const schedules = data?.schedules.length ?? 0;
  const signups = data?.signups.length ?? 0;
  const actions: Action[] = state ? [
    state.offline ? {
      title: "Bring the site back", note: "The site is offline right now. Visitors see a Back Soon page.", button: "Bring it back",
      warning: "Visitors will see the full site again.",
      run: async () => { await setOffline(false); setState({ ...state, offline: false }); return "The site is back online."; },
    } : {
      title: "Take the site offline", note: "Visitors see a Back Soon page with your email and Instagram. The admin keeps working.", button: "Take it offline",
      warning: "Every page will show Back Soon until an owner brings the site back.",
      run: async () => { await setOffline(true); setState({ ...state, offline: true }); return "The site is offline."; },
    },
    {
      title: "Switch off all editors", note: state.editors ? `Stops ${plural(state.editors, "editor")} from using the admin. Owners aren't affected.` : "There are no active editors.", button: "Switch off editors", disabled: !state.editors,
      warning: `${plural(state.editors, "editor")} will lose access. You can turn each one back on in Users.`,
      run: async () => { const count = await switchOffEditors(); setState({ ...state, editors: 0 }); return `${plural(count, "editor")} switched off.`; },
    },
    {
      title: "Delete all submitted schedules", note: data && !schedules ? "There are no schedules to delete." : `Deletes ${plural(schedules, "schedule")} and the contact details sent with them.`, button: "Delete schedules", disabled: !schedules,
      warning: "Every submitted schedule will be deleted. This can't be undone.", word: "DELETE",
      run: async () => { const count = await deleteAll("schedules"); update({ schedules: [] }); return `${plural(count, "schedule")} deleted.`; },
    },
    {
      title: "Delete the mailing list", note: data && !signups ? "There are no signups to delete." : `Deletes ${plural(signups, "signup")}.`, button: "Delete mailing list", disabled: !signups,
      warning: "Everyone on the mailing list will be deleted. This can't be undone.", word: "DELETE",
      run: async () => { const count = await deleteAll("signups"); update({ signups: [] }); return `${plural(count, "signup")} deleted.`; },
    },
    {
      title: "Reset visitor numbers", note: "Starts Metrics again from zero. Requested courses stay, because they come from the schedules.", button: "Reset numbers",
      warning: "All visit counts will be deleted. This can't be undone.", word: "RESET",
      run: async () => { await deleteAll("metrics"); update({ metrics: {} }); return "Visitor numbers reset."; },
    },
  ] : [];

  return (
    <section aria-label="Danger zone" className="border border-red-600/60">
      <div className="border-b border-red-600/60 bg-red-600/10 px-4 py-3.5 sm:px-5">
        <h2 className="text-xl font-medium">Danger zone</h2>
        <p className="mt-0.5 text-white/75">Only owners see this. These happen straight away, without Submit changes.</p>
      </div>
      <div className="divide-y divide-white/10">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:flex-nowrap sm:px-5">
          <div>
            <h3 className="font-medium">Download a backup first</h3>
            <p className="text-white/70">One file with everything in the database, including people&apos;s contact details. Keep it private.</p>
            {backup === "failed" && <p role="alert" className="mt-1 text-red-400">The backup didn&apos;t download. Please try again.</p>}
          </div>
          <button type="button" onClick={handleBackup} disabled={backup === "working"} className={`${quietButton} shrink-0`}><Download className="h-4 w-4" />{backup === "working" ? "Preparing..." : "Download backup"}</button>
        </div>
        {failed && <div className="p-4 sm:p-5"><Problem onRetry={load}>These didn&apos;t load. Check your connection.</Problem></div>}
        {!state && !failed && <p role="status" className="px-4 py-4 text-white/70 sm:px-5">Loading...</p>}
        {actions.map((action) => (
          <div key={action.title} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:flex-nowrap sm:px-5">
            <div><h3 className="font-medium">{action.title}</h3><p className="text-white/70">{action.note}</p></div>
            <button type="button" disabled={action.disabled} onClick={() => { setDone(null); setAsking(action); }} className={redButton}>{action.button}</button>
          </div>
        ))}
      </div>
      <p role="status" className="border-t border-white/10 px-4 py-3 text-emerald-400 empty:hidden sm:px-5">{done}</p>
      {asking && <Confirm action={asking} onClose={() => setAsking(null)} onDone={(message) => { setAsking(null); setDone(message); }} />}
    </section>
  );
}

function Confirm({ action, onClose, onDone }: { action: Action; onClose: () => void; onDone: (message: string) => void }) {
  const [typed, setTyped] = useState("");
  const [phase, setPhase] = useState<"asking" | "working" | "failed">("asking");
  const isReady = !action.word || typed.trim().toUpperCase() === action.word;
  const handleConfirm = async () => {
    if (!isReady || phase === "working") return;
    setPhase("working");
    try {
      onDone(await action.run());
    } catch {
      setPhase("failed");
    }
  };
  return (
    <Dialog.Root open onOpenChange={(open) => !open && phase !== "working" && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[120] bg-black/75" />
        <Dialog.Content role="alertdialog" onInteractOutside={(event) => event.preventDefault()} className="fixed left-1/2 top-1/2 z-[121] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 border border-red-600/60 bg-[#111] p-6 font-['Work_Sans'] text-white shadow-2xl">
          <Dialog.Title className="text-xl font-medium">{action.title}?</Dialog.Title>
          <Dialog.Description className="mt-2 leading-7 text-white/75">{action.warning}</Dialog.Description>
          <form className="mt-5" onSubmit={(event) => { event.preventDefault(); void handleConfirm(); }}>
            {action.word && <Field label={`Type ${action.word} to confirm`}>{(props) => <input {...props} value={typed} autoComplete="off" onChange={(event) => setTyped(event.target.value)} className={inputStyle} />}</Field>}
            {phase === "failed" && <p role="alert" className="mt-3 text-red-400">That didn&apos;t finish. Check your connection and try again.</p>}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button type="button" onClick={onClose} disabled={phase === "working"} className={quietButton}>Cancel</button>
              <button type="submit" disabled={!isReady || phase === "working"} className="inline-flex h-11 items-center bg-red-600 px-5 font-medium transition-colors hover:bg-red-700 disabled:bg-white/10 disabled:text-white/50">{phase === "working" ? "Working..." : action.button}</button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
