import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { Navigation } from "../components/Navigation";
import logo from "../../assets/logo.webp";
import { instagramUrl, isNoticeOn, type General } from "../../lib/content";
import { trackView } from "../../lib/metrics";
import { previewDraft } from "../../lib/preview";
import { useContact, useGeneral } from "../../lib/useContent";
import { useSeo } from "../../seo/useSeo";
import seo from "../../seo/routes.json";

export function Root() {
  const { pathname } = useLocation();
  const { data: general } = useGeneral();
  const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;
  useSeo(normalized in seo.routes ? normalized : null);
  useEffect(() => trackView(normalized), [normalized]);

  if (general?.offline && !previewDraft()) return <Offline />;
  return (
    <div className="min-h-screen bg-black font-['Work_Sans']">
      <Navigation />
      <main className="pt-28 sm:pt-20">
        {general && isNoticeOn(general, new Date()) && <Notice general={general} />}
        <Outlet />
      </main>
    </div>
  );
}

function Notice({ general: { noticeText, noticeLink } }: { general: General }) {
  const style = "block bg-red-600 px-5 py-3 text-center font-medium leading-6 text-white [overflow-wrap:anywhere]";
  const linked = `${style} underline underline-offset-4 transition-colors hover:bg-red-700`;
  if (!noticeLink) return <p className={style}>{noticeText}</p>;
  return noticeLink.startsWith("/")
    ? <Link to={noticeLink} className={linked}>{noticeText}</Link>
    : <a href={noticeLink} target="_blank" rel="noreferrer" className={linked}>{noticeText}</a>;
}

function Offline() {
  const contact = useContact();
  const link = "text-red-500 underline underline-offset-4 hover:text-red-400";
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-black px-5 py-12 text-center font-['Work_Sans'] text-white">
      <img src={logo} alt="Take 2" className="h-20 w-40 object-cover" />
      <h1 className="mt-8 font-['Bebas_Neue'] text-6xl leading-none tracking-wide sm:text-7xl">Back <span className="text-red-600">Soon</span></h1>
      <p className="mt-4 max-w-md text-lg leading-8 text-white/75">We&apos;re making some changes to the site. You can still reach us in the meantime.</p>
      <p className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-lg">
        <a href={`mailto:${contact.email}`} className={link}>{contact.email}</a>
        {contact.instagram && <a href={instagramUrl(contact.instagram)} target="_blank" rel="noreferrer" className={link}>{contact.instagram}</a>}
      </p>
    </main>
  );
}
