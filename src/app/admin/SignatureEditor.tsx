import { useState } from "react";
import { cleanDraft, EMPTY_DRAFT, type EmailSignature } from "../../lib/email";
import { deleteSignature, EMPTY_SIGNATURE, saveSignature, type Signature } from "../../lib/emailApi";
import { renderSignature } from "../../lib/emailMessage";
import { MessageEditor } from "./MessageEditor";
import { ConfirmButton, EditorModal, Field, inputStyle } from "./ui";

const NAME_MAX = 60;
const FAILED = "That didn't save. Check your connection and try again.";

/** Changes a saved signature, or makes a new one when `signature` is null. */
export function SignatureEditor({ signature, onSaved, onDeleted, onClose }: { signature: Signature | null; onSaved: (signature: Signature) => void; onDeleted: (id: string) => void; onClose: () => void }) {
  const [name, setName] = useState(signature?.name ?? "");
  const [start] = useState<EmailSignature>(() => (signature ? { signOff: signature.signOff, logo: signature.logo, body: signature.body } : EMPTY_SIGNATURE));
  const [parts, setParts] = useState(start);
  const [errors, setErrors] = useState<{ name?: string; body?: string }>({});
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isChanged = name !== (signature?.name ?? "") || JSON.stringify(parts) !== JSON.stringify(start);
  const set = (part: Partial<EmailSignature>) => { setParts((current) => ({ ...current, ...part })); setErrors((current) => ({ ...current, body: undefined })); };
  const ready = cleanDraft({ ...EMPTY_DRAFT, signature: parts });

  const handleSave = async () => {
    const { value, errors: found } = ready;
    const next = {
      name: !name.trim() ? "Enter a name." : name.trim().length > NAME_MAX ? `Keep the name under ${NAME_MAX} characters.` : undefined,
      body: value.signature?.body.content.length ? found.signature : "Write the signature.",
    };
    setErrors(next);
    if (next.name || next.body || !value.signature) return;
    setIsBusy(true);
    setProblem(null);
    const saved = { id: signature?.id ?? crypto.randomUUID(), name: name.trim(), ...value.signature };
    try {
      await saveSignature(saved);
      onSaved(saved);
    } catch {
      setProblem(FAILED);
      setIsBusy(false);
    }
  };
  const handleDelete = async () => {
    setProblem(null);
    try { await deleteSignature(signature!.id); onDeleted(signature!.id); } catch { setProblem(FAILED); }
  };

  return (
    <EditorModal title={signature ? "Edit signature" : "New signature"} submitLabel="Save" dirty={isChanged && Boolean(name.trim() || ready.value.signature)} busy={isBusy} problem={problem} onSubmit={handleSave} onClose={onClose}>
      <Field label="Name" error={errors.name} hint="Only admins see this, in the list of signatures.">{(props) => (
        <input {...props} value={name} onChange={(event) => { setName(event.target.value); setErrors({ ...errors, name: undefined }); }} className={inputStyle} />
      )}</Field>
      <Field label="Sign-off (optional)" hint="For example: Best regards,">{(props) => (
        <input {...props} value={parts.signOff} maxLength={100} onChange={(event) => set({ signOff: event.target.value })} className={inputStyle} />
      )}</Field>
      <Field label="Signature" error={errors.body}>{(props) => (
        <MessageEditor {...props} label="Signature" plainLinks value={parts.body} onChange={(body) => set({ body })} className="min-h-40" />
      )}</Field>
      <label className="flex cursor-pointer items-center gap-2.5"><input type="checkbox" checked={parts.logo} onChange={(event) => set({ logo: event.target.checked })} className="h-5 w-5 accent-red-600" />Show the Take 2 logo beside it</label>
      {ready.value.signature && (
        <div>
          <p className="mb-1.5 font-medium">How it looks</p>
          {/* Built by renderSignature, which escapes everything someone typed. */}
          <div aria-label="How it looks" role="img" className="pointer-events-none overflow-x-auto bg-white p-4 leading-none" dangerouslySetInnerHTML={{ __html: renderSignature(ready.value.signature, window.location.origin) }} />
        </div>
      )}
      {signature && <div className="flex justify-end"><ConfirmButton label="Delete signature" ariaLabel={`Delete ${signature.name}`} confirmLabel="Delete" onConfirm={handleDelete} /></div>}
    </EditorModal>
  );
}
