import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { removeSignups } from "../../lib/adminApi";
import { latestByEmail, signupsToCsv, type Signup } from "../../lib/signups";
import { shortDate, type Outreach } from "./outreach";
import { ConfirmButton, Empty, inputStyle, PageTitle, primaryButton, Problem } from "./ui";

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
    const matches = (item: Signup) => item.email.toLowerCase() === email.toLowerCase();
    try {
      await removeSignups((data?.signups ?? []).filter(matches).map((item) => item.id));
      update({ signups: (data?.signups ?? []).filter((item) => !matches(item)) });
    } catch {
      setProblem(`Couldn't remove ${email}. Please try again.`);
    }
  };
  const remove = (person: Signup) => <ConfirmButton label="Remove" confirmLabel="Remove for good" ariaLabel={`Remove ${person.email}`} onConfirm={() => handleRemove(person.email)} />;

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
              <th scope="col" className="px-4 py-3"><span className="sr-only">Remove</span></th>
            </tr></thead>
            <tbody>{visible.map((person) => (
              <tr key={person.id} className="border-t border-white/10">
                <td className="break-words px-4 py-2.5">{person.firstName}</td>
                <td className="break-words px-4 py-2.5">{person.lastName}</td>
                <td className="break-all px-4 py-2.5"><a href={`mailto:${person.email}`} className="hover:text-red-400">{person.email}</a></td>
                <td className="whitespace-nowrap px-4 py-2.5">{person.phone || <span className="text-white/55">None</span>}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-white/75">{shortDate(person.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right">{remove(person)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
        <ul className="mt-6 space-y-3 xl:hidden">{visible.map((person) => (
          <li key={person.id} className="border border-white/15 p-4">
            <p className="break-words font-medium">{person.firstName} {person.lastName}</p>
            <a href={`mailto:${person.email}`} className="mt-1 block break-all text-white/80">{person.email}</a>
            {person.phone && <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="mt-1 block text-white/80">{person.phone}</a>}
            <div className="mt-3 flex items-center justify-between gap-3"><p className="text-white/65">Joined {shortDate(person.createdAt)}</p>{remove(person)}</div>
          </li>
        ))}</ul>
      </>}
    </>
  );
}
