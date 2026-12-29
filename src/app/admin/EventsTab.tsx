import { useState } from "react";
import { isEventField } from "../../lib/content";
import { DraftPage } from "./draft";
import { sectionHeading, useGeneralForm } from "./generalForm";
import { Field, inputStyle } from "./ui";

const PAGE_LINKS = [{ path: "/build-schedule/", label: "Build Your Experience" }, { path: "/media/", label: "Media" }, { path: "/staff/", label: "Staff" }];
const OTHER_SITE = "other";
const PREVIEWS = [{ label: "Where Are We Next?", path: "/", showing: "#mailing-list" }, { label: "Alerts", path: "/" }];

export function EventsTab() {
  const { draft, form, set, input } = useGeneralForm(isEventField);
  const [isOtherSite, setIsOtherSite] = useState(false);
  const linkChoice = isOtherSite || (form.noticeLink && !PAGE_LINKS.some(({ path }) => path === form.noticeLink)) ? OTHER_SITE : form.noticeLink;

  return (
    <DraftPage title="Announcements" note="Your next event on the homepage, and the bar across the top of the site." draft={draft} pages={PREVIEWS} toPreview={(general) => ({ general })}>
      <div className="max-w-3xl space-y-10">
        <section className="space-y-5">
          <h2 className={sectionHeading}>Where Are We Next?</h2>
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={form.showEvent} onChange={(event) => set("showEvent", event.target.checked)} className="h-5 w-5 accent-red-600" />
            Show this event on the homepage
          </label>
          {input("eventName", "Event or venue name")}
          <div className="grid gap-5 sm:grid-cols-2">
            {input("eventStreet", "Street address")}
            {input("eventCity", "Town, state and ZIP")}
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            {input("eventDate", "Date", "date")}
            {input("eventStart", "Starts", "time")}
            {input("eventEnd", "Ends", "time")}
          </div>
          <p className="text-white/70">It comes off the homepage by itself when it ends. Times are New York time.</p>
        </section>
        <section>
          <h2 className={sectionHeading}>Alerts</h2>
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
                  <option value={OTHER_SITE}>External link...</option>
                </select>
              )}</Field>
              {input("noticeUntil", "Last day to show it (optional)", "date")}
            </div>
            {linkChoice === OTHER_SITE && input("noticeLink", "External link", "url", "Paste a web address, like https://example.com. It opens in a new tab.")}
          </div>
        </section>
      </div>
    </DraftPage>
  );
}
