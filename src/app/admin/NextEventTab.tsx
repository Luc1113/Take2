import { isEventField } from "../../lib/content";
import { DraftPage } from "./draft";
import { useGeneralForm } from "./generalForm";

export function NextEventTab() {
  const { draft, form, set, input } = useGeneralForm(isEventField);
  return (
    <DraftPage title="Where Are We Next?" note="Your next event on the homepage. It comes off by itself when the event ends." draft={draft} pages={[{ label: "Home", path: "/", showing: "#mailing-list" }]} toPreview={(general) => ({ general })}>
      <div className="max-w-3xl space-y-5">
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
        <p className="text-white/70">Times are New York time.</p>
      </div>
    </DraftPage>
  );
}
