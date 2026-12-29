import { useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { publishRecords } from "../../lib/adminApi";
import { ASSISTANT_BIO_LIMIT, cleanStaff, diffRecords, moveWithinGroup, staffIn, type StaffInput, type StaffMember, type StaffSection } from "../../lib/content";
import { readStaff } from "../../lib/useContent";
import { DraftPage, useDraft } from "./draft";
import { EditorModal, Empty, Field, iconButton, inputStyle, PhotoPicker, primaryButton } from "./ui";

const SECTIONS: { id: StaffSection; label: string; empty: string }[] = [
  { id: "founders", label: "Founders", empty: "No one here yet." },
  { id: "team", label: "Team", empty: "No one here yet." },
  { id: "assistants", label: "Assistants", empty: "No assistants yet. They show as small cards below the team." },
];
// Founders aren't here because they never change. They can be edited, but not added or removed.
const ROLES: { id: StaffSection; label: string }[] = [{ id: "team", label: "Team" }, { id: "assistants", label: "Assistant" }];
const publish = (before: StaffMember[], after: StaffMember[]) => publishRecords("staff", diffRecords(before, after));
const inOrder = (people: StaffMember[]) => people.map((person, order) => ({ ...person, order }));

export function StaffTab() {
  const draft = useDraft(readStaff, publish);
  const [editing, setEditing] = useState<StaffMember | "new" | null>(null);
  const people = draft.value ?? [];

  const handleDone = (input: StaffInput) => {
    draft.change(inOrder(editing === "new" || !editing
      ? [...people, { ...input, id: crypto.randomUUID(), order: 0 }]
      : people.map((person) => (person.id === editing.id ? { ...person, ...input } : person))));
    setEditing(null);
  };

  return (
    <DraftPage title="Staff" note="The people on the Staff page." draft={draft} pages={[{ label: "Staff", path: "/staff/" }]} toPreview={(staff) => ({ staff })}>
      <button type="button" onClick={() => setEditing("new")} className={primaryButton}><Plus className="h-4 w-4" />Add person</button>
      {SECTIONS.map((section) => {
        const members = staffIn(people, section.id);
        return (
          <section key={section.id} className="mt-8">
            <h2 className="mb-3 text-xl font-medium">{section.label}</h2>
            {!members.length && <Empty>{section.empty}</Empty>}
            <ul className="divide-y divide-white/10 border border-white/15 empty:hidden">
              {members.map((person, index) => (
                <li key={person.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:flex-nowrap">
                  {person.photo
                    ? <img src={person.photo} alt="" className="h-16 w-12 shrink-0 object-cover" />
                    : <span aria-hidden="true" className="grid h-16 w-12 shrink-0 place-items-center bg-zinc-800 text-xl">{person.name.slice(0, 1)}</span>}
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium">{person.name}</p>
                    <p className="break-words text-white/70">{person.title}{person.instagram && ` · ${person.instagram}`}</p>
                  </div>
                  <div className="flex w-full justify-end sm:w-auto">
                    <button type="button" aria-label={`Move ${person.name} up`} disabled={index === 0} onClick={() => draft.change(inOrder(moveWithinGroup(people, person.id, -1, (item) => item.section)))} className={iconButton}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Move ${person.name} down`} disabled={index === members.length - 1} onClick={() => draft.change(inOrder(moveWithinGroup(people, person.id, 1, (item) => item.section)))} className={iconButton}><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Edit ${person.name}`} onClick={() => setEditing(person)} className={iconButton}><Pencil className="h-4 w-4" /></button>
                    {section.id !== "founders" && <button type="button" aria-label={`Remove ${person.name}`} onClick={() => draft.change(inOrder(people.filter((item) => item.id !== person.id)))} className={iconButton}><Trash2 className="h-4 w-4" /></button>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {editing && <PersonEditor person={editing === "new" ? null : editing} onDone={handleDone} onClose={() => setEditing(null)} />}
    </DraftPage>
  );
}

const BLANK: StaffInput = { name: "", section: "team", title: "Mentor", instagram: "", bio: "", photo: "" };

function PersonEditor({ person, onDone, onClose }: { person: StaffMember | null; onDone: (input: StaffInput) => void; onClose: () => void }) {
  const [start] = useState<StaffInput>(() => person
    ? { name: person.name, section: person.section, title: person.title, instagram: person.instagram, bio: person.bio, photo: person.photo } : BLANK);
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<ReturnType<typeof cleanStaff>["errors"]>({});
  const set = <K extends keyof StaffInput>(key: K, value: StaffInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const isFounder = person?.section === "founders";
  const isAssistant = form.section === "assistants";
  const handleSubmit = () => {
    const { value, errors: found } = cleanStaff(form);
    setErrors(found);
    if (!Object.keys(found).length) onDone(value);
  };

  return (
    <EditorModal title={person ? `Edit ${person.name}` : "Add person"} submitLabel="Done" dirty={JSON.stringify(form) !== JSON.stringify(start)} onSubmit={handleSubmit} onClose={onClose}>
      <PhotoPicker photo={form.photo} onChange={(photo) => set("photo", photo)} longestSide={1000} maxCharacters={170000}>
        {form.photo ? <img src={form.photo} alt="" className="h-28 w-[5.25rem] object-cover" /> : <span className="grid h-28 w-[5.25rem] place-items-center bg-zinc-800 text-center text-sm text-white/65">No photo</span>}
      </PhotoPicker>
      <Field label="Name" error={errors.name}>{(props) => <input {...props} value={form.name} onChange={(event) => set("name", event.target.value)} className={inputStyle} />}</Field>
      <div className="grid gap-5 sm:grid-cols-2">
        {!isFounder && <Field label="Role">{(props) => (
          <select {...props} value={form.section} onChange={(event) => { set("section", event.target.value as StaffSection); setErrors({}); }} className={inputStyle}>
            {ROLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        )}</Field>}
        {!isAssistant && <Field label="Title" error={errors.title}>{(props) => <input {...props} value={form.title} onChange={(event) => set("title", event.target.value)} className={inputStyle} />}</Field>}
      </div>
      <Field label="Instagram (optional)" error={errors.instagram}>{(props) => <input {...props} value={form.instagram} placeholder="@username" autoCapitalize="none" onChange={(event) => set("instagram", event.target.value)} className={inputStyle} />}</Field>
      <Field label={isAssistant ? "Short description" : "Bio"} error={errors.bio} hint={isAssistant ? `One or two sentences, up to ${ASSISTANT_BIO_LIMIT} characters.` : "Press Enter to start a new paragraph. Put *stars* around words to make them italic."}>{(props) => <textarea {...props} rows={isAssistant ? 3 : 10} value={form.bio} onChange={(event) => set("bio", event.target.value)} className={`${inputStyle} h-auto py-2.5 leading-7`} />}</Field>
    </EditorModal>
  );
}
