import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { BarChart3, BookOpen, CalendarCheck, FolderOpen, Images, LayoutDashboard, Mail, Megaphone, Menu, Send, Settings, Star, Type, UserCog, Users, X, type LucideIcon } from "lucide-react";
import logo from "../../assets/logo.webp";
import { signIn, signOutAdmin, watchAdmin, type AdminState, type AdminUser } from "../../lib/adminApi";
import { EMAIL_URL } from "../../lib/emailApi";
import { arrangeMenu } from "../../lib/menu";
import { useSeo } from "../../seo/useSeo";
import { CopyTab } from "../admin/CopyTab";
import { CoursesTab } from "../admin/CoursesTab";
import { DashboardTab } from "../admin/DashboardTab";
import { UnsavedContext } from "../admin/draft";
import { DropboxTab } from "../admin/DropboxTab";
import { EmailTab } from "../admin/EmailTab";
import { EventsTab } from "../admin/EventsTab";
import { FavoritesTab, useFavorites, type Favorites } from "../admin/FavoritesTab";
import { GeneralTab } from "../admin/GeneralTab";
import { MailingListTab } from "../admin/MailingListTab";
import { MediaTab } from "../admin/MediaTab";
import { MetricsTab } from "../admin/MetricsTab";
import { useOutreach, type Outreach } from "../admin/outreach";
import { AlsoHere, SameTabContext, useOtherTabs, usePresence } from "../admin/presence";
import { SchedulesTab } from "../admin/SchedulesTab";
import { StaffTab } from "../admin/StaffTab";
import { Avatar, quietButton, UnsavedDialog } from "../admin/ui";
import { UsersTab } from "../admin/UsersTab";

type TabProps = { outreach: Outreach; me: AdminUser; favorites: Favorites; groups: Group[] };
type Tab = { id: string; label: string; icon: LucideIcon; ownersOnly?: boolean; render: (props: TabProps) => ReactNode };
type Group = { name: string; tabs: Tab[] };
const EDIT_FAVORITES = "favorites";
// Dashboard is always the first favorite. Everyone adds their own after it.
const GROUPS: Group[] = [
  { name: "Favorites", tabs: [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, render: ({ outreach, me }) => <DashboardTab outreach={outreach} name={me.name} /> },
  ] },
  { name: "Outreach", tabs: [
    { id: "schedules", label: "Submitted Schedules", icon: CalendarCheck, render: ({ outreach }) => <SchedulesTab outreach={outreach} /> },
    { id: "mailing-list", label: "Mailing List", icon: Mail, render: ({ outreach }) => <MailingListTab outreach={outreach} /> },
    // Hidden until the site knows where the email server is.
    ...(EMAIL_URL ? [{ id: "email", label: "Email", icon: Send, render: ({ outreach, me }: TabProps) => <EmailTab outreach={outreach} me={me} /> }] : []),
    { id: "metrics", label: "Metrics", icon: BarChart3, render: ({ outreach }) => <MetricsTab outreach={outreach} /> },
  ] },
  { name: "Media", tabs: [
    { id: "media", label: "Photos & Videos", icon: Images, render: () => <MediaTab /> },
    { id: "dropbox", label: "Dropbox", icon: FolderOpen, render: () => <DropboxTab /> },
  ] },
  { name: "Website", tabs: [
    { id: "events", label: "Announcements", icon: Megaphone, render: () => <EventsTab /> },
    { id: "staff", label: "Staff", icon: Users, render: () => <StaffTab /> },
    { id: "courses", label: "Courses", icon: BookOpen, render: () => <CoursesTab /> },
    { id: "copy", label: "Copy", icon: Type, render: () => <CopyTab /> },
  ] },
  { name: "Settings", tabs: [
    { id: "general", label: "General", icon: Settings, render: ({ outreach, me }) => <GeneralTab outreach={outreach} isOwner={me.role === "owner"} /> },
    { id: "users", label: "Users", icon: UserCog, ownersOnly: true, render: ({ me }) => <UsersTab myEmail={me.email} /> },
    { id: EDIT_FAVORITES, label: "Edit Favorites", icon: Star, render: ({ favorites, groups }) => <FavoritesTab favorites={favorites} groups={groups} /> },
  ] },
];

const BLOCKED = {
  denied: { title: "No Access", text: (email: string) => `${email} isn't on the list of people who can sign in. Use a different account, or ask a Take 2 owner to add this one.` },
  inactive: { title: "Account Inactive", text: (email: string) => `${email} is switched off. Ask a Take 2 owner to turn it back on.` },
  failed: { title: "Couldn't Check Access", text: () => "Something went wrong while checking your account. Reload the page to try again." },
};

export function Admin() {
  useSeo("/admin/");
  const [state, setState] = useState<AdminState>({ status: "checking" });
  useEffect(() => watchAdmin(setState), []);

  if (state.status === "checking") return <Gate><p role="status" className="text-white/70">Checking your account...</p></Gate>;
  if (state.status === "signedOut") return <Gate><SignIn /></Gate>;
  if (state.status === "ready") return <Workspace me={state.me} />;
  const { title, text } = BLOCKED[state.status];
  return (
    <Gate>
      <h1 className="font-['Bebas_Neue'] text-4xl tracking-wider">{title}</h1>
      <p className="mt-3 break-words leading-7 text-white/75">{text(state.email)}</p>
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
      <p className="mt-2 text-white/75">Sign in to manage the Take 2 site.</p>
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

function Workspace({ me }: { me: AdminUser }) {
  const outreach = useOutreach();
  const { hash } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const unsaved = useRef(false);
  const favorites = useFavorites(me);
  const groups = GROUPS.map((group) => ({ ...group, tabs: group.tabs.filter((tab) => !tab.ownersOnly || me.role === "owner") }));
  const tabs = groups.flatMap((group) => group.tabs);
  const current = tabs.find((tab) => `#${tab.id}` === hash) ?? tabs[0];
  const choices = groups.slice(1).map((group) => ({ ...group, tabs: group.tabs.filter((tab) => tab.id !== EDIT_FAVORITES) }));
  const { others, isElsewhere } = usePresence(me, current.id, unsaved);
  const hasOtherTabs = useOtherTabs();
  const onSameTab = others.filter(({ tab }) => tab === current.id).map(({ name }) => name);
  const waiting = outreach.data?.schedules.filter((item) => item.status === "new").length ?? 0;

  useEffect(() => { window.scrollTo(0, 0); setIsMenuOpen(false); }, [current.id]);

  return (
    <UnsavedContext.Provider value={unsaved}>
      <div className="min-h-screen bg-black font-['Work_Sans'] text-white [color-scheme:dark] md:grid md:grid-cols-[248px_minmax(0,1fr)] md:grid-rows-[auto_1fr]">
        <div className="min-w-0 md:col-span-2">
          <header className="flex items-center justify-between gap-4 border-b border-white/15 px-4 py-2.5 sm:px-6">
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Menu" aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen(!isMenuOpen)} className="grid h-11 w-11 place-items-center border border-white/20 md:hidden">{isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
              <Link to="/"><img src={logo} alt="Take 2 home" className="h-11 w-[5.5rem] object-cover" /></Link>
            </div>
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <div className="hidden min-w-0 text-right sm:block">
                <p className="truncate font-medium">{me.name}</p>
                <p className="truncate text-sm text-white/70">{me.email} · {me.role === "owner" ? "Owner" : "Editor"}</p>
              </div>
              <Avatar name={me.name} photo={me.photo || me.googlePhoto} className="h-10 w-10" />
              <button type="button" onClick={() => (unsaved.current ? setIsLeaving(true) : void signOutAdmin())} className={`${quietButton} shrink-0`}>Sign out</button>
            </div>
          </header>
          <AlsoHere others={others} hasOtherSessions={hasOtherTabs || isElsewhere} labelOf={(id) => GROUPS.flatMap((group) => group.tabs).find((tab) => tab.id === id)?.label} />
        </div>
        <nav aria-label="Admin" className={`${isMenuOpen ? "block" : "hidden"} border-b border-white/15 bg-[#0a0a0a] py-3 md:block md:border-b-0 md:border-r md:py-4`}>
          <div className="md:sticky md:top-5 md:max-h-[calc(100dvh-2.5rem)] md:overflow-y-auto">
            {arrangeMenu(groups, favorites.ids).map((group, index) => (
              <div key={group.name} className={index ? "mt-5 md:mt-3" : ""}>
                <p className="px-4 pb-1.5 text-sm font-medium text-white/60 sm:px-6">{group.name}</p>
                {group.tabs.map((tab) => (
                  <Link key={tab.id} to={`#${tab.id}`} aria-current={tab === current ? "page" : undefined} className={`flex items-center gap-3 px-4 py-2.5 transition-colors sm:px-6 md:py-1.5 ${tab === current ? "bg-white/10 font-medium text-white" : "text-white/75 hover:bg-white/5 hover:text-white"}`}>
                    <tab.icon className={`h-5 w-5 shrink-0 ${tab === current ? "text-red-500" : ""}`} />
                    {tab.label}
                    {tab.id === "schedules" && waiting > 0 && <span className="ml-auto min-w-6 rounded-full bg-red-600 px-1.5 text-center text-sm font-medium leading-6 text-white">{waiting}<span className="sr-only"> new</span></span>}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </nav>
        <main key={current.id} className="min-w-0 px-4 py-6 sm:px-6 md:p-8"><SameTabContext.Provider value={onSameTab}>{current.render({ outreach, me, favorites, groups: choices })}</SameTabContext.Provider></main>
      </div>
      {isLeaving && <UnsavedDialog onResume={() => setIsLeaving(false)} onCancel={() => { setIsLeaving(false); void signOutAdmin(); }} />}
    </UnsavedContext.Provider>
  );
}
