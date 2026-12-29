import { useState } from "react";
import { isEventField } from "../../lib/content";
import { DangerZone } from "./DangerZone";
import { DraftPage } from "./draft";
import { sectionHeading, useGeneralForm } from "./generalForm";
import type { Outreach } from "./outreach";
import { Field, inputStyle } from "./ui";

const PAGE_LINKS = [{ path: "/build-schedule/", label: "Build Your Experience" }, { path: "/media/", label: "Media" }, { path: "/staff/", label: "Staff" }];
const OTHER_SITE = "other";
const PREVIEWS = [
  { label: "Contact details", path: "/", showing: "#contact" },
  { label: "Announcement", path: "/" }, { label: "Build Your Experience", path: "/build-schedule/" },
];

export function GeneralTab({ outreach, isOwner }: { outreach: Outreach; isOwner: boolean }) {
  const { draft, form, set, input } = useGeneralForm((key) => !isEventField(key));
  const [isOtherSite, setIsOtherSite] = useState(false);
  const linkChoice = isOtherSite || (form.noticeLink && !PAGE_LINKS.some(({ path }) => path === form.noticeLink)) ? OTHER_SITE : form.noticeLink;

  return (
    <DraftPage title="General" note="Announcements, forms and contact details." draft={draft} pages={PREVIEWS} toPreview={(general) => ({ general })}>
      <div className="max-w-3xl space-y-10">
        <section>
          <h2 className={sectionHeading}>Announcement</h2>
          <label className="mb-5 flex items-center gap-3">
            <input type="checkbox" checked={form.showNotice} onChange={(event) => set("showNotice", event.target.checked)} className="h-5 w-5 accent-red-600" />
            Show a red bar at the top of every page
          </label>
          <div className="space-y-5">
            {input("noticeText", "What it says", "text", "For example: Spots are open for our January workshop.")}
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Clicking it opens">{(props) => (
                <select {...props} value={linkChoice} disabled={!form.showNotice} onChange={(event) => { const isOther = event.target.value === OTHER_SITE; setIsOtherSite(isOther); set("noticeLink", isOther ? "" : event.target.value); }} className={inputStyle}>
                  <option value="">Nothing</option>
                  {PAGE_LINKS.map(({ path, label }) => <option key={path} value={path}>{label}</option>)}
                  <option value={OTHER_SITE}>Another website...</option>
                </select>
              )}</Field>
              {input("noticeUntil", "Last day to show it (optional)", "date")}
            </div>
            {linkChoice === OTHER_SITE && input("noticeLink", "Web address", "url")}
          </div>
        </section>
        <section>
          <h2 className={sectionHeading}>Forms</h2>
          <div className="space-y-4">
            <Toggle checked={!form.pauseSchedules} onChange={(on) => set("pauseSchedules", !on)} label="Take new schedules" note="When this is off, people can still build and export a schedule, but not send it to you." />
            <Toggle checked={!form.pauseSignups} onChange={(on) => set("pauseSignups", !on)} label="Take mailing list signups" note="When this is off, the form comes off the homepage." />
          </div>
        </section>
        <section>
          <h2 className={sectionHeading}>Contact details</h2>
          <div className="space-y-5">
            {input("email", "Email", "email")}
            {input("phones", "Phone numbers")}
            <div className="grid gap-5 sm:grid-cols-3">
              {input("instagram", "Instagram")}
              {input("youtube", "YouTube (optional)")}
              {input("tiktok", "TikTok (optional)")}
            </div>
          </div>
        </section>
        {isOwner && <DangerZone outreach={outreach} />}
      </div>
    </DraftPage>
  );
}

function Toggle({ checked, onChange, label, note }: { checked: boolean; onChange: (on: boolean) => void; label: string; note: string }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-red-600" />
      <span>{label}<span className="block font-normal text-white/65">{note}</span></span>
    </label>
  );
}
