import { useState } from "react";
import { Check, Copy, ExternalLink, Globe, Lock, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { listDropbox, publishDropbox } from "../../lib/adminApi";
import type { Errors } from "../../lib/content";
import { cleanDropboxEvent, newCode, newestFirst, type DropboxEvent } from "../../lib/dropbox";
import { eventTitle } from "../../lib/media";
import { DraftPage, useDraft } from "./draft";
import { EditorModal, Empty, Field, iconButton, inputStyle, primaryButton, quietButton } from "./ui";

export function DropboxTab() {
  const draft = useDraft(listDropbox, publishDropbox);
  const [editing, setEditing] = useState<DropboxEvent | "new" | null>(null);
  const events = draft.value ?? [];

  const handleDone = (event: DropboxEvent) => {
    draft.change(newestFirst([...events.filter(({ id }) => id !== event.id), event]));
    setEditing(null);
  };

  return (
    <DraftPage title="Dropbox" note="Full photo and video folders from your events. Parents search for them under Find Your Media on the Media page." draft={draft} pages={[{ label: "Media", path: "/media/#find-your-media" }]} toPreview={(dropbox) => ({ dropbox })}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium">Events <span className="font-normal text-white/60">({events.length})</span></h2>
        <button type="button" onClick={() => setEditing("new")} className={primaryButton}><Plus className="h-4 w-4" />Add event</button>
      </div>
      {!events.length && <Empty>No Dropbox events yet. Add one after your next event and parents can find it on the Media page.</Empty>}
      <ul className="divide-y divide-white/10 border border-white/15 empty:hidden">
        {events.map((event) => {
          const name = eventTitle(event);
          return (
            <li key={event.id} className="grid items-center gap-x-5 gap-y-2 py-3 pl-4 pr-2 lg:grid-cols-[minmax(0,1fr)_17rem_auto]">
              <p className="min-w-0 break-words text-lg font-medium">{name}</p>
              {event.code
                ? <div className="flex items-center gap-2"><Lock className="h-4 w-4 shrink-0 text-red-400" /><span className="min-w-0">Code <span className="break-all font-medium tracking-wider">{event.code}</span></span><CopyButton text={event.code} label={`Copy the code for ${name}`} /></div>
                : <p className="flex items-center gap-2 text-white/75"><Globe className="h-4 w-4 shrink-0" />Open to everyone</p>}
              <div className="flex justify-end">
                <a href={event.link} target="_blank" rel="noreferrer" aria-label={`Open ${name} in Dropbox`} title="Open in Dropbox" className={iconButton}><ExternalLink className="h-4 w-4" /></a>
                <button type="button" aria-label={`Edit ${name}`} onClick={() => setEditing(event)} className={iconButton}><Pencil className="h-4 w-4" /></button>
                <button type="button" aria-label={`Remove ${name}`} onClick={() => draft.change(events.filter((entry) => entry !== event))} className={iconButton}><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          );
        })}
      </ul>
      {editing && <DropboxEditor event={editing === "new" ? null : editing} onDone={handleDone} onClose={() => setEditing(null)} />}
    </DraftPage>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // The code is on screen to copy by hand.
    }
  };
  return (
    <button type="button" aria-label={copied ? "Copied" : label} title={copied ? "Copied" : "Copy code"} onClick={handleCopy} className={iconButton}>
      {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

function DropboxEditor({ event, onDone, onClose }: { event: DropboxEvent | null; onDone: (event: DropboxEvent) => void; onClose: () => void }) {
  const [start] = useState<DropboxEvent>(() => event ?? { id: crypto.randomUUID(), name: "", date: "", link: "", code: "" });
  const [form, setForm] = useState(start);
  const [isLocked, setIsLocked] = useState(Boolean(start.code));
  const [errors, setErrors] = useState<Errors<DropboxEvent>>({});
  const set = (change: Partial<DropboxEvent>) => {
    setForm({ ...form, ...change });
    setErrors({ ...errors, ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])) });
  };
  const handleLock = (locked: boolean) => {
    setIsLocked(locked);
    set({ code: form.code || (locked ? newCode() : "") });
  };
  const handleSubmit = () => {
    const { value, errors: found } = cleanDropboxEvent(form, isLocked);
    setErrors(found);
    if (!Object.keys(found).length) onDone(value);
  };
  const dirty = isLocked !== Boolean(start.code) || JSON.stringify(form) !== JSON.stringify(start);

  return (
    <EditorModal title={event ? "Edit Dropbox event" : "Add Dropbox event"} submitLabel="Done" dirty={dirty} onSubmit={handleSubmit} onClose={onClose}>
      <Field label="Event name" error={errors.name} hint="Parents search for this, so use the studio's name.">{(props) => <input {...props} value={form.name} onChange={(change) => set({ name: change.target.value })} className={inputStyle} />}</Field>
      <Field label="Date (optional)" error={errors.date} hint="Parents can search by date too.">{(props) => <input {...props} type="date" value={form.date} onChange={(change) => set({ date: change.target.value })} className={inputStyle} />}</Field>
      <Field label="Dropbox link" error={errors.link} hint="In Dropbox, open the folder's Share menu and choose Copy link.">{(props) => <input {...props} type="url" inputMode="url" placeholder="https://www.dropbox.com/..." value={form.link} onChange={(change) => set({ link: change.target.value })} className={inputStyle} />}</Field>
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={isLocked} onChange={(change) => handleLock(change.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-red-600" />
        <span>Ask for a code<span className="block font-normal text-white/65">Everyone can see the event&apos;s name and date, but only people with the code can view the media.</span></span>
      </label>
      {isLocked && (
        <Field label="Code" error={errors.code} hint="6 to 20 letters and numbers. A random code is harder to guess than a studio name.">{(props) => (
          <div className="flex gap-2.5">
            <input {...props} autoComplete="off" autoCapitalize="characters" spellCheck={false} value={form.code} onChange={(change) => set({ code: change.target.value })} className={`${inputStyle} min-w-0 uppercase tracking-wider`} />
            <button type="button" onClick={() => set({ code: newCode() })} className={`${quietButton} shrink-0`}><RefreshCw className="h-4 w-4" />New code</button>
          </div>
        )}</Field>
      )}
    </EditorModal>
  );
}
