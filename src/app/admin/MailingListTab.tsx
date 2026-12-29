import { useMemo, useState } from "react";
import { Download, Pencil, Search } from "lucide-react";
import { removeSignups, saveSignup } from "../../lib/adminApi";
import { cleanSignupEdit, fullName, givenName, latestByEmail, sameEmail, signupsToCsv, type Signup, type SignupErrors, type SignupInput } from "../../lib/signups";
import { shortDate, type Outreach } from "./outreach";
import { ConfirmButton, EditorModal, Empty, Field, iconButton, inputStyle, PageTitle, primaryButton, Problem } from "./ui";

function downloadCsv(signups: Signup[]) {
  const url = URL.createObjectURL(new Blob([signupsToCsv(signups)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `take2-mailing-list-${new Date().toLocaleDateString("sv-SE")}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MailingListTab({ outreach }: { outreach: Outreach }) {
  const { data, failed, reload, update } = outreach;
  const [problem, setProblem] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Signup | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const people = useMemo(() => latestByEmail(data?.signups ?? []), [data]);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const visible = people.filter((item) => words.every((word) => `${item.firstName} ${item.lastName} ${item.email} ${item.phone}`.toLowerCase().includes(word)));

  // Reads the list again first, so the file always has the latest signups.
  const handleDownload = async () => {
    setIsDownloading(true);
    const latest = await reload();
    if (latest) downloadCsv(latestByEmail(latest.signups));
    setIsDownloading(false);
  };

  // One person can have signed up more than once, so remove every signup with that email.
  const handleRemove = async (email: string) => {
    setProblem(null);
    const all = data?.signups ?? [];
    const matches = sameEmail(all, email);
    try {
      await removeSignups(matches.map((item) => item.id));
      update({ signups: all.filter((item) => !matches.includes(item)) });
    } catch {
      setProblem(`Couldn't remove ${email}. Please try again.`);
    }
  };
  const handleSave = async (person: Signup, value: SignupInput) => {
    const all = data?.signups ?? [];
    const older = sameEmail(all, person.email).filter((item) => item.id !== person.id);
    await saveSignup(person.id, value, older.map((item) => item.id));
    update({ signups: all.map((item) => (item.id === person.id ? { ...item, ...value } : older.includes(item) ? { ...item, email: value.email } : item)) });
    setEditing(null);
  };
  const actions = (person: Signup) => (
    <span className="inline-flex items-center gap-1">
      <button type="button" aria-label={`Edit ${person.email}`} title="Edit" onClick={() => setEditing(person)} className={iconButton}><Pencil className="h-4 w-4" /></button>
      <ConfirmButton label="Remove" confirmLabel="Remove for good" ariaLabel={`Remove ${person.email}`} onConfirm={() => handleRemove(person.email)} />
    </span>
  );

  return (
    <>
      <PageTitle title="Mailing List" note={data && `${people.length} ${people.length === 1 ? "person" : "people"}`}>
        <button type="button" onClick={handleDownload} disabled={!people.length || isDownloading} className={primaryButton}><Download className="h-4 w-4" />{isDownloading ? "Preparing..." : "Download CSV"}</button>
      </PageTitle>
      {(problem || failed) && <div className="mt-6"><Problem onRetry={failed ? reload : undefined}>{problem ?? "The mailing list didn't load. Check your connection."}</Problem></div>}
      {!data && !failed && <p role="status" className="mt-8 text-white/70">Loading...</p>}
      {data && !people.length && <div className="mt-8"><Empty>No signups yet. They&apos;ll show up here as people join from the homepage.</Empty></div>}
      {people.length > 0 && <>
        <div className="relative mt-6 max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />
          <input type="search" aria-label="Search the mailing list" placeholder="Search name, email or phone" value={query} onChange={(event) => setQuery(event.target.value)} className={`${inputStyle} pl-10`} />
        </div>
        {!visible.length && <p className="mt-6 text-white/75">No one matches &ldquo;{query}&rdquo;.</p>}
        {visible.length > 0 && (
          <table className="mt-6 hidden w-full border border-white/15 text-left xl:table">
            <thead className="bg-[#0a0a0a] text-white/70"><tr>
              {["First name", "Last name", "Email", "Phone", "Joined"].map((label) => <th key={label} scope="col" className="px-4 py-3 font-medium">{label}</th>)}
              <th scope="col" className="px-4 py-3"><span className="sr-only">Edit or remove</span></th>
            </tr></thead>
            <tbody>{visible.map((person) => (
              <tr key={person.id} className="border-t border-white/10">
                <td className="break-words px-4 py-2.5">{person.firstName}</td>
                <td className="break-words px-4 py-2.5">{person.lastName}</td>
                <td className="break-all px-4 py-2.5"><a href={`mailto:${person.email}`} className="hover:text-red-400">{person.email}</a></td>
                <td className="whitespace-nowrap px-4 py-2.5">{person.phone || "-"}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-white/75">{shortDate(person.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right">{actions(person)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
        <ul className="mt-6 space-y-3 xl:hidden">{visible.map((person) => (
          <li key={person.id} className="border border-white/15 p-4">
            <p className="break-words font-medium">{fullName(person)}</p>
            <a href={`mailto:${person.email}`} className="mt-1 block break-all text-white/80">{person.email}</a>
            {person.phone && <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="mt-1 block text-white/80">{person.phone}</a>}
            <div className="mt-3 flex items-center justify-between gap-3"><p className="text-white/65">Joined {shortDate(person.createdAt)}</p>{actions(person)}</div>
          </li>
        ))}</ul>
      </>}
      {editing && <PersonEditor person={editing} others={people.filter((item) => item.id !== editing.id)} onSave={(value) => handleSave(editing, value)} onClose={() => setEditing(null)} />}
    </>
  );
}

const FIELDS: { name: keyof SignupInput; label: string; type: string }[] = [
  { name: "firstName", label: "First name (optional)", type: "text" }, { name: "lastName", label: "Last name (optional)", type: "text" },
  { name: "email", label: "Email", type: "email" }, { name: "phone", label: "Phone (optional)", type: "tel" },
];

function PersonEditor({ person, others, onSave, onClose }: { person: Signup; others: Signup[]; onSave: (value: SignupInput) => Promise<void>; onClose: () => void }) {
  const [start] = useState<SignupInput>(() => ({ firstName: givenName(person.firstName), lastName: givenName(person.lastName), email: person.email, phone: person.phone }));
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSubmit = async () => {
    const { value, errors: found } = cleanSignupEdit(form, others);
    setErrors(found);
    if (Object.keys(found).length) return;
    setIsSaving(true);
    setProblem(null);
    try {
      await onSave(value);
    } catch {
      setIsSaving(false);
      setProblem("Your changes weren't saved. Check your connection and try again.");
    }
  };

  return (
    <EditorModal title="Edit person" submitLabel="Save" dirty={FIELDS.some(({ name }) => form[name] !== start[name])} busy={isSaving} problem={problem} onSubmit={handleSubmit} onClose={onClose}>
      <div className="grid gap-5 sm:grid-cols-2">
        {FIELDS.map(({ name, label, type }) => (
          <Field key={name} label={label} error={errors[name]}>{(props) => (
            <input {...props} type={type} autoComplete="off" value={form[name]} onChange={(event) => { setForm({ ...form, [name]: event.target.value }); setErrors({ ...errors, [name]: undefined }); }} className={inputStyle} />
          )}</Field>
        ))}
      </div>
    </EditorModal>
  );
}
