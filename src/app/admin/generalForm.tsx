import { useState } from "react";
import { publishGeneral } from "../../lib/adminApi";
import { BLANK_GENERAL, cleanGeneral, type Errors, type General } from "../../lib/content";
import { readGeneral } from "../../lib/useContent";
import { useDraft } from "./draft";
import { Field, inputStyle } from "./ui";

const read = async () => ({ ...BLANK_GENERAL, ...(await readGeneral()) });
type TextKey = { [K in keyof General]-?: General[K] extends string ? K : never }[keyof General];

export const sectionHeading = "mb-4 border-b border-white/15 pb-2 text-xl font-medium";

/** The next event and alerts are saved with the other settings but edited on their own page. `isMine` picks the fields this page checks. */
export function useGeneralForm(isMine: (key: keyof General) => boolean) {
  const [errors, setErrors] = useState<Errors<General>>({});
  const draft = useDraft(read, publishGeneral, (value) => {
    const { value: cleaned, errors: all } = cleanGeneral(value);
    const found = Object.fromEntries(Object.entries(all).filter(([key]) => isMine(key as keyof General)));
    setErrors(found);
    return Object.keys(found).length ? null : cleaned;
  });
  const form = draft.value ?? BLANK_GENERAL;
  const set = <K extends keyof General>(key: K, value: General[K]) => {
    draft.change({ ...form, [key]: value });
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const input = (key: TextKey, label: string, type = "text", hint?: string) => (
    <Field label={label} error={errors[key]} hint={hint}>{(props) => <input {...props} type={type} value={form[key]} disabled={(key.startsWith("event") && !form.showEvent) || (key.startsWith("notice") && !form.showNotice)} onChange={(event) => set(key, event.target.value)} className={`${inputStyle} [color-scheme:dark]`} />}</Field>
  );
  return { draft, form, set, input };
}
