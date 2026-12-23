import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Download, Mail, Search } from "lucide-react";
import logo from "../../assets/logo.webp";
import { useSeo } from "../../seo/useSeo";
import { listSignups, removeSignups, signIn, signOutAdmin, watchAdmin, type AdminState } from "../../lib/adminApi";
import { latestByEmail, signupsToCsv, type Signup } from "../../lib/signups";

const quietButton =
  "h-10 border border-white/20 px-4 text-sm text-white/85 transition-colors hover:border-white/45 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 disabled:opacity-50";

export function Admin() {
  useSeo("/admin/");
  const [state, setState] = useState<AdminState>({ status: "checking" });
  useEffect(() => watchAdmin(setState), []);

  if (state.status === "checking") return <Gate><p role="status" className="text-white/70">Checking your account...</p></Gate>;
  if (state.status === "signedOut") return <Gate><SignIn /></Gate>;
  if (state.status === "ready") return <Dashboard user={state.user} />;

  return (
    <Gate>
      <h1 className="font-['Bebas_Neue'] text-4xl tracking-wider">{state.status === "denied" ? "No Access" : "Couldn't Check Access"}</h1>
      <p className="mt-3 break-words leading-7 text-white/75">
        {state.status === "denied"
          ? `${state.user.email} isn't on the admin list. Use a different account, or ask Take 2 to add this one.`
          : "Something went wrong while checking your account. Reload the page to try again."}
      </p>
      <button type="button" onClick={signOutAdmin} className={`${quietButton} mt-6`}>Use a different account</button>
    </Gate>
  );
}

function Gate({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-black px-5 py-12 font-['Work_Sans'] text-white">
      <Link to="/"><img src={logo} alt="Take 2 home" className="h-20 w-40 object-cover" /></Link>
      <div className="mt-8 w-full max-w-md border border-white/15 bg-[#0a0a0a] p-8 text-center">{children}</div>
    </main>
  );
}

function SignIn() {
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <>
      <h1 className="font-['Bebas_Neue'] text-4xl tracking-wider">Admin</h1>
      <p className="mt-2 text-white/75">Sign in to see the mailing list.</p>
      <button
        type="button"
        onClick={async () => { setProblem(null); setProblem(await signIn()); }}
        className="mt-6 inline-flex h-12 w-full items-center justify-center gap-3 bg-white px-5 font-medium text-[#1f1f1f] transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
      >
        <GoogleLogo />
        Sign in with Google
      </button>
      {problem && <p role="alert" className="mt-4 text-sm leading-6 text-red-400">{problem}</p>}
    </>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function Dashboard({ user }: { user: { displayName: string | null; email: string | null; photoURL: string | null } }) {
  return (
    <div className="min-h-screen bg-black font-['Work_Sans'] text-white md:grid md:grid-cols-[220px_minmax(0,1fr)] md:grid-rows-[auto_1fr]">
      <header className="flex items-center justify-between gap-4 border-b border-white/15 px-4 py-3 sm:px-6 md:col-span-2">
        <Link to="/"><img src={logo} alt="Take 2 home" className="h-11 w-[5.5rem] object-cover" /></Link>
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <div className="hidden min-w-0 text-right sm:block">
            <p className="truncate font-medium">{user.displayName}</p>
            <p className="truncate text-sm text-white/65">{user.email}</p>
          </div>
          {user.photoURL && <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-10 w-10 rounded-full border-2 border-red-600" />}
          <button type="button" onClick={signOutAdmin} className={`${quietButton} shrink-0`}>Sign out</button>
        </div>
      </header>
      <nav aria-label="Admin" className="border-b border-white/15 bg-[#0a0a0a] md:border-b-0 md:border-r md:py-5">
        <a href="#mailing-list" aria-current="page" className="flex items-center gap-3 bg-white/10 px-4 py-3 font-medium sm:px-6">
          <Mail className="h-5 w-5 text-red-500" />
          Mailing List
        </a>
      </nav>
      <MailingList />
    </div>
  );
}

function downloadCsv(signups: Signup[]) {
  const url = URL.createObjectURL(new Blob([signupsToCsv(signups)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `take2-mailing-list-${new Date().toLocaleDateString("sv-SE")}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function MailingList() {
  const [all, setAll] = useState<Signup[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setProblem(null);
    try {
      const signups = await listSignups();
      setAll(signups);
      return signups;
    } catch {
      setProblem("Couldn't load the mailing list. Check your connection and try again.");
      return null;
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const people = useMemo(() => latestByEmail(all ?? []), [all]);
  const visible = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return people.filter((item) => {
      const text = `${item.firstName} ${item.lastName} ${item.email} ${item.phone}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [people, query]);

  // Reads the list again first, so the file always has the latest signups.
  const handleDownload = async () => {
    setIsDownloading(true);
    const latest = await load();
    if (latest) downloadCsv(latestByEmail(latest));
    setIsDownloading(false);
  };

  // One person can have signed up more than once, so remove every signup with that email.
  const handleRemove = async (email: string) => {
    setProblem(null);
    setRemoving(email);
    const matches = (item: Signup) => item.email.toLowerCase() === email.toLowerCase();
    try {
      await removeSignups((all ?? []).filter(matches).map((item) => item.id));
      setAll((current) => current?.filter((item) => !matches(item)) ?? null);
    } catch {
      setProblem(`Couldn't remove ${email}. Please try again.`);
    }
    setRemoving(null);
    setConfirming(null);
  };

  const removeControl = (person: Signup) =>
    confirming === person.email ? (
      <span className="inline-flex items-center gap-2">
        <button type="button" disabled={removing === person.email} onClick={() => handleRemove(person.email)} className="h-9 bg-red-600 px-3 text-sm transition-colors hover:bg-red-700 disabled:opacity-60">
          {removing === person.email ? "Removing..." : "Remove for good"}
        </button>
        <button type="button" onClick={() => setConfirming(null)} className="h-9 px-2 text-sm text-white/75 hover:text-white">Keep</button>
      </span>
    ) : (
      <button type="button" aria-label={`Remove ${person.email}`} onClick={() => setConfirming(person.email)} className="h-9 px-2 text-sm text-white/65 transition-colors hover:text-red-400">Remove</button>
    );

  const joined = (person: Signup) => person.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <main id="mailing-list" className="min-w-0 px-4 py-6 sm:px-6 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-['Bebas_Neue'] text-5xl leading-none tracking-wide">Mailing List</h1>
          {all && <p className="mt-1 text-white/70">{people.length} {people.length === 1 ? "person" : "people"}</p>}
        </div>
        <button type="button" onClick={handleDownload} disabled={!people.length || isDownloading} className="inline-flex h-11 items-center gap-2.5 bg-red-600 px-5 font-medium transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:bg-white/10 disabled:text-white/50">
          <Download className="h-4 w-4" />
          {isDownloading ? "Preparing..." : "Download CSV"}
        </button>
      </div>

      {problem && (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-red-600/60 bg-red-600/10 px-4 py-3">
          <p>{problem}</p>
          <button type="button" onClick={load} className={quietButton}>Try again</button>
        </div>
      )}

      {!all && !problem && <p role="status" className="mt-8 text-white/70">Loading the list...</p>}
      {all && !people.length && <p className="mt-8 border border-white/15 px-5 py-12 text-center text-white/75">No signups yet. They&apos;ll show up here as people join from the homepage.</p>}

      {people.length > 0 && (
        <>
          <div className="relative mt-6 max-w-md">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />
            <input type="search" aria-label="Search the mailing list" placeholder="Search name, email or phone" value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 w-full border border-white/20 bg-black pl-10 pr-4 outline-none transition-colors placeholder:text-white/55 focus:border-red-600" />
          </div>

          {!visible.length && <p className="mt-6 text-white/75">No one matches &ldquo;{query}&rdquo;.</p>}

          {visible.length > 0 && (
            <table className="mt-6 hidden w-full border border-white/15 text-left lg:table">
              <thead className="bg-[#0a0a0a] text-sm text-white/65">
                <tr>
                  {["First name", "Last name", "Email", "Phone", "Joined"].map((label) => <th key={label} scope="col" className="px-4 py-3 font-medium">{label}</th>)}
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((person) => (
                  <tr key={person.id} className="border-t border-white/10">
                    <td className="break-words px-4 py-2.5">{person.firstName}</td>
                    <td className="break-words px-4 py-2.5">{person.lastName}</td>
                    <td className="break-all px-4 py-2.5"><a href={`mailto:${person.email}`} className="hover:text-red-400">{person.email}</a></td>
                    <td className="whitespace-nowrap px-4 py-2.5">{person.phone || <span className="text-white/45">None</span>}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-white/75">{joined(person)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">{removeControl(person)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <ul className="mt-6 space-y-3 lg:hidden">
            {visible.map((person) => (
              <li key={person.id} className="border border-white/15 p-4">
                <p className="break-words font-medium">{person.firstName} {person.lastName}</p>
                <a href={`mailto:${person.email}`} className="mt-1 block break-all text-white/80">{person.email}</a>
                {person.phone && <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="mt-1 block text-white/80">{person.phone}</a>}
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-sm text-white/65">Joined {joined(person)}</p>
                  {removeControl(person)}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
