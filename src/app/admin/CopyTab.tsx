import { publishSite } from "../../lib/adminApi";
import { grouped } from "../../lib/content";
import { COPY, COPY_KEYS, copyOr, type CopyText } from "../../lib/copy";
import { readCopy } from "../../lib/useContent";
import { DraftPage, useDraft } from "./draft";
import { Field, inputStyle } from "./ui";

/** Every field filled in, so the form always shows what visitors see. */
const readAll = async (): Promise<CopyText> => {
  const saved = await readCopy();
  return Object.fromEntries(COPY_KEYS.map((key) => [key, copyOr(saved, key)]));
};
const publish = (_: CopyText, after: CopyText) => publishSite("copy", after);
const fillBlanks = (value: CopyText): CopyText => Object.fromEntries(COPY_KEYS.map((key) => [key, copyOr(value, key)]));
const PAGES = [{ label: "Home", path: "/" }, { label: "Staff", path: "/staff/" }, { label: "Media", path: "/media/" }, { label: "Build Your Experience", path: "/build-schedule/" }];

export function CopyTab() {
  const draft = useDraft(readAll, publish, fillBlanks);
  const value = draft.value ?? {};
  return (
    <DraftPage title="Copy" note="The wording on each page. Clear a field to go back to the original wording." draft={draft} pages={PAGES} toPreview={(copy) => ({ copy })}>
      <div className="max-w-3xl space-y-10">
        {grouped(COPY_KEYS, (key) => COPY[key].page).map((group) => (
          <section key={group.name}>
            <h2 className="mb-4 border-b border-white/15 pb-2 text-xl font-medium">{group.name}</h2>
            <div className="space-y-5">
              {group.items.map((key) => (
                <Field key={key} label={COPY[key].label}>{(props) => COPY[key].long
                  ? <textarea {...props} value={value[key] ?? ""} rows={Math.min(12, Math.max(3, Math.ceil(COPY[key].text.length / 75)))} maxLength={5000} onChange={(event) => draft.change({ ...value, [key]: event.target.value })} className={`${inputStyle} h-auto py-2.5 leading-7`} />
                  : <input {...props} value={value[key] ?? ""} maxLength={300} onChange={(event) => draft.change({ ...value, [key]: event.target.value })} className={inputStyle} />}
                </Field>
              ))}
            </div>
          </section>
        ))}
      </div>
    </DraftPage>
  );
}
