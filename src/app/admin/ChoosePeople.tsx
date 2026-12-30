import { useState } from "react";
import { Search } from "lucide-react";
import { fullName, NO_NAME, type Signup } from "../../lib/signups";
import { EditorModal, inputStyle, quietButton } from "./ui";

/** `people` is everyone who can be emailed. */
export function ChoosePeople({ people, chosen, onChoose, onClose }: { people: Signup[]; chosen: string[]; onChoose: (emails: string[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState(() => new Set(chosen));
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = people.filter((person) => words.every((word) => `${person.firstName} ${person.lastName} ${person.email}`.toLowerCase().includes(word)));
  const isAllShown = shown.length > 0 && shown.every(({ email }) => picked.has(email));
  const change = (emails: string[], isIn: boolean) => setPicked((current) => {
    const next = new Set(current);
    for (const email of emails) { if (isIn) next.add(email); else next.delete(email); }
    return next;
  });
  const isChanged = picked.size !== chosen.length || chosen.some((email) => !picked.has(email));

  return (
    <EditorModal title="Choose people" submitLabel={picked.size ? `Choose ${picked.size.toLocaleString("en-US")}` : "Done"} dirty={isChanged} onSubmit={() => onChoose([...picked])} onClose={onClose}>
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />
        <input type="search" autoFocus aria-label="Search people" placeholder="Search name or email" value={search} onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} className={`${inputStyle} pl-10`} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-white/75">{picked.size.toLocaleString("en-US")} chosen</p>
        <button type="button" disabled={!shown.length} onClick={() => change(shown.map(({ email }) => email), !isAllShown)} className={quietButton}>{isAllShown ? "Clear" : "Select"} {words.length ? "all shown" : "all"}</button>
      </div>
      {!shown.length ? <p className="text-white/75">No one matches &ldquo;{search}&rdquo;.</p> : (
        <ul className="max-h-[45dvh] divide-y divide-white/10 overflow-y-auto border border-white/15">
          {shown.map((person) => (
            <li key={person.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-white/5">
                <input type="checkbox" checked={picked.has(person.email)} onChange={(event) => change([person.email], event.target.checked)} className="h-5 w-5 shrink-0 accent-red-600" />
                <span className="min-w-0">
                  {fullName(person) !== NO_NAME && <span className="block truncate font-medium">{fullName(person)}</span>}
                  <span className="block truncate text-white/75">{person.email}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </EditorModal>
  );
}
