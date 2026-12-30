import { useState } from "react";
import { readTestAddresses, TESTS_MAX } from "../../lib/email";
import { saveTests } from "../../lib/emailApi";
import { EditorModal, Field, inputStyle } from "./ui";

/** Chooses where the test button sends to. It's the same for every admin. */
export function TestAddresses({ tests, me, onSaved, onClose }: { tests: string[]; me: string; onSaved: (tests: string[]) => void; onClose: () => void }) {
  const [start] = useState(() => (tests.length ? tests : [me]).join("\n"));
  const [typed, setTyped] = useState(start);
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSave = async () => {
    const { value, error: found } = readTestAddresses(typed);
    setError(found);
    if (found) return;
    setIsBusy(true);
    setProblem(null);
    try {
      await saveTests(value);
      onSaved(value);
    } catch {
      setProblem("That didn't save. Check your connection and try again.");
      setIsBusy(false);
    }
  };

  return (
    <EditorModal title="Where tests go" submitLabel="Save" dirty={typed !== start} busy={isBusy} problem={problem} onSubmit={handleSave} onClose={onClose}>
      <Field label="Email addresses" error={error} hint={`One per line, up to ${TESTS_MAX}. Each uses one email. Leave it empty to send tests to whoever presses the button. This changes it for every admin.`}>{(props) => (
        <textarea {...props} rows={TESTS_MAX} value={typed} autoCapitalize="none" spellCheck={false} onChange={(event) => { setTyped(event.target.value); setError(undefined); }} className={`${inputStyle} h-auto py-2.5 leading-7`} />
      )}</Field>
    </EditorModal>
  );
}
