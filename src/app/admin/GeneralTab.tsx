import { useState } from "react";
import { publishSite } from "../../lib/adminApi";
import { cleanGeneral, type Errors, type General } from "../../lib/content";
import { readGeneral } from "../../lib/useContent";
import { DraftPage, useDraft } from "./draft";
import { Field, inputStyle } from "./ui";

const BLANK: General = { email: "", phones: "", instagram: "", showEvent: false, eventName: "", eventStreet: "", eventCity: "", eventDate: "", eventStart: "", eventEnd: "" };
const read = async () => ({ ...BLANK, ...(await readGeneral()) });
const publish = (_: General, after: General) => publishSite("general", after);
const heading = "mb-4 border-b border-white/15 pb-2 text-xl font-medium";

export function GeneralTab() {
  const [errors, setErrors] = useState<Errors<General>>({});
  const draft = useDraft(read, publish, (value) => {
    const { value: cleaned, errors: found } = cleanGeneral(value);
    setErrors(found);
    return Object.keys(found).length ? null : cleaned;
  });
  const form = draft.value ?? BLANK;
  const set = <K extends keyof General>(key: K, value: General[K]) => {
    draft.change({ ...form, [key]: value });
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const input = (key: Exclude<keyof General, "showEvent">, label: string, type = "text", hint?: string) => (
    <Field label={label} error={errors[key]} hint={hint}>{(props) => <input {...props} type={type} value={form[key]} disabled={key.startsWith("event") && !form.showEvent} onChange={(event) => set(key, event.target.value)} className={`${inputStyle} [color-scheme:dark]`} />}</Field>
  );

  return (
    <DraftPage title="General" note="Your next event and how people reach you." draft={draft} pages={[{ label: "Next event", path: "/", showing: "#mailing-list" }, { label: "Contact details", path: "/", showing: "#contact" }]} toPreview={(general) => ({ general })}>
      <div className="max-w-3xl space-y-10">
        <section>
          <h2 className={heading}>Where Are We Next?</h2>
          <label className="mb-5 flex items-center gap-3">
            <input type="checkbox" checked={form.showEvent} onChange={(event) => set("showEvent", event.target.checked)} className="h-5 w-5 accent-red-600" />
            Show this event on the homepage
          </label>
          <div className="space-y-5">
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
          </div>
        </section>
        <section>
          <h2 className={heading}>Contact details</h2>
          <div className="space-y-5">
            {input("email", "Email", "email")}
            {input("phones", "Phone numbers")}
            {input("instagram", "Instagram")}
          </div>
        </section>
      </div>
    </DraftPage>
  );
}
