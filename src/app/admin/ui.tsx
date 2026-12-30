import { useId, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { shrinkPhoto } from "./photo";

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500";
export const primaryButton = `inline-flex h-11 items-center justify-center gap-2.5 bg-red-600 px-5 font-medium transition-colors hover:bg-red-700 disabled:bg-white/10 disabled:text-white/50 ${ring}`;
export const quietButton = `inline-flex h-11 items-center justify-center gap-2.5 border border-white/20 px-4 text-white/85 transition-colors hover:border-white/45 hover:text-white disabled:opacity-45 ${ring}`;
export const iconButton = `grid h-10 w-10 shrink-0 place-items-center text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent ${ring}`;
export const inputStyle = "h-11 w-full border border-white/20 bg-black px-3.5 text-white outline-none transition-colors placeholder:text-white/50 focus:border-red-600 disabled:text-white/50";

export function PageTitle({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-['Bebas_Neue'] text-5xl leading-none tracking-wide">{title}</h1>
        {note && <p className="mt-1.5 max-w-2xl text-white/70">{note}</p>}
      </div>
      {children}
    </div>
  );
}

export function Problem({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border border-red-600/60 bg-red-600/10 px-4 py-3">
      <p>{children}</p>
      {onRetry && <button type="button" onClick={onRetry} className={quietButton}>Try again</button>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="border border-white/15 px-5 py-12 text-center text-white/75">{children}</p>;
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: ReactNode; children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block font-medium">{label}</label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={`mt-1.5 text-sm leading-6 ${error ? "text-red-400" : "text-white/65"}`}>{note}</p>}
    </div>
  );
}

export function Avatar({ name, photo, className = "h-11 w-11" }: { name: string; photo: string; className?: string }) {
  return photo
    ? <img src={photo} alt="" referrerPolicy="no-referrer" className={`${className} shrink-0 rounded-full object-cover`} />
    : <span aria-hidden="true" className={`${className} grid shrink-0 place-items-center rounded-full bg-red-600 font-medium`}>{name.slice(0, 1).toUpperCase()}</span>;
}

export function PhotoPicker({ photo, onChange, longestSide, maxCharacters, children }: { photo: string; onChange: (photo: string) => void; longestSide: number; maxCharacters: number; children: ReactNode }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    try {
      onChange(await shrinkPhoto(file, longestSide, maxCharacters));
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  return (
    <div>
      <p className="mb-1.5 font-medium">Photo</p>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <input ref={inputRef} type="file" accept="image/*" aria-label="Photo file" className="hidden" onChange={(event) => { void handleFile(event.target.files?.[0]); event.target.value = ""; }} />
        <button type="button" onClick={() => inputRef.current?.click()} className={quietButton}>Choose photo</button>
        {photo && <button type="button" onClick={() => onChange("")} className={quietButton}>Remove photo</button>}
      </div>
      {problem && <p role="alert" className="mt-1.5 text-sm text-red-400">{problem}</p>}
    </div>
  );
}

export function UnsavedDialog({ onResume, onCancel }: { onResume: () => void; onCancel: () => void }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onResume()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[120] bg-black/75" />
        <Dialog.Content role="alertdialog" onInteractOutside={(event) => event.preventDefault()} className="fixed left-1/2 top-1/2 z-[121] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 border border-white/25 bg-[#111] p-6 font-['Work_Sans'] text-white shadow-2xl">
          <Dialog.Title className="text-xl font-medium">You have unsaved changes</Dialog.Title>
          <Dialog.Description className="mt-2 leading-7 text-white/75">Resume to keep editing. If you cancel them, your changes are lost.</Dialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onCancel} className={quietButton}>Cancel changes</button>
            <button type="button" autoFocus onClick={onResume} className={primaryButton}>Resume</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type ModalProps = { title: string; submitLabel: string; busyLabel?: string; dirty: boolean; busy?: boolean; problem?: string | null; onSubmit: () => void; onClose: () => void; children: ReactNode };

export function EditorModal({ title, submitLabel, busyLabel = "Saving...", dirty, busy, problem, onSubmit, onClose, children }: ModalProps) {
  const [isLeaving, setIsLeaving] = useState(false);
  const tryClose = () => { if (busy) return; if (dirty) setIsLeaving(true); else onClose(); };
  return (
    <Dialog.Root open onOpenChange={(open) => !open && tryClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/75" />
        <Dialog.Content aria-describedby={undefined} onInteractOutside={(event) => event.preventDefault()} className="fixed left-1/2 top-1/2 z-[91] flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col border border-white/20 bg-[#0e0e0e] font-['Work_Sans'] [color-scheme:dark] text-white shadow-2xl">
          <div className="flex items-center justify-between gap-4 border-b border-white/15 px-5 py-3.5 sm:px-6">
            <Dialog.Title className="text-xl font-medium">{title}</Dialog.Title>
            <button type="button" aria-label="Close" onClick={tryClose} className={iconButton}><X className="h-5 w-5" /></button>
          </div>
          <form noValidate onSubmit={(event) => { event.preventDefault(); onSubmit(); }} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            {problem && <p role="alert" className="px-5 pb-3 text-red-400 sm:px-6">{problem}</p>}
            <div className="flex justify-end gap-3 border-t border-white/15 px-5 py-4 sm:px-6">
              <button type="button" onClick={tryClose} className={quietButton}>Cancel</button>
              <button type="submit" disabled={busy} className={primaryButton}>{busy ? busyLabel : submitLabel}</button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
      {isLeaving && <UnsavedDialog onResume={() => setIsLeaving(false)} onCancel={onClose} />}
    </Dialog.Root>
  );
}

export function ConfirmButton({ label, confirmLabel, onConfirm, ariaLabel }: { label: string; confirmLabel: string; onConfirm: () => Promise<void>; ariaLabel: string }) {
  const [phase, setPhase] = useState<"idle" | "asking" | "working">("idle");
  if (phase === "idle") {
    return <button type="button" aria-label={ariaLabel} onClick={() => setPhase("asking")} className="h-10 px-2 text-white/70 transition-colors hover:text-red-400">{label}</button>;
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={phase === "working"} onClick={async () => { setPhase("working"); await onConfirm(); setPhase("idle"); }} className="h-10 bg-red-600 px-3 transition-colors hover:bg-red-700 disabled:opacity-60">
        {phase === "working" ? "Removing..." : confirmLabel}
      </button>
      <button type="button" onClick={() => setPhase("idle")} className="h-10 px-2 text-white/75 hover:text-white">Keep</button>
    </span>
  );
}
