import { isEventField } from "../../lib/content";
import { DangerZone } from "./DangerZone";
import { DraftPage } from "./draft";
import { sectionHeading, useGeneralForm } from "./generalForm";
import type { Outreach } from "./outreach";

const PREVIEWS = [
  { label: "Contact details", path: "/", showing: "#contact" },
  { label: "Build Your Experience", path: "/build-schedule/" },
];

export function GeneralTab({ outreach, isOwner }: { outreach: Outreach; isOwner: boolean }) {
  const { draft, form, set, input } = useGeneralForm((key) => !isEventField(key));

  return (
    <DraftPage title="General" note="Forms and contact details." draft={draft} pages={PREVIEWS} toPreview={(general) => ({ general })}>
      <div className="max-w-3xl space-y-10">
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
