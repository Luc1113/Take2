import { useRef, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { createDocument } from "../../lib/firestoreRest";
import { cleanSignup, type SignupErrors, type SignupInput } from "../../lib/signups";
import { useContact, useCopy } from "../../lib/useContent";
import { clearError, focusField, FormField } from "./FormField";

const FIELDS: { name: keyof SignupInput; label: string; type: string; autoComplete: string; optional?: boolean }[] = [
  { name: "firstName", label: "First name", type: "text", autoComplete: "given-name" },
  { name: "lastName", label: "Last name", type: "text", autoComplete: "family-name" },
  { name: "email", label: "Email", type: "email", autoComplete: "email" },
  { name: "phone", label: "Phone", type: "tel", autoComplete: "tel", optional: true },
];

export function SignupForm() {
  const copy = useCopy();
  const contact = useContact();
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "failed">("idle");
  const [joinedAs, setJoinedAs] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    const data = new FormData(event.currentTarget);
    const read = (name: string) => String(data.get(name) ?? "");
    const { value, errors: found } = cleanSignup({
      firstName: read("firstName"), lastName: read("lastName"), email: read("email"), phone: read("phone"),
    });
    setErrors(found);
    const firstProblem = FIELDS.find(({ name }) => found[name]);
    if (firstProblem) {
      setStatus("idle");
      focusField(formRef.current, firstProblem.name);
      return;
    }
    setStatus("sending");
    try {
      // Only bots fill in the hidden field. They get the normal reply and nothing is saved.
      if (!read("website")) await createDocument("signups", value);
      setJoinedAs(value.email);
      setStatus("done");
    } catch {
      setStatus("failed");
    }
  };

  if (status === "done") {
    return (
      <div role="status" className="flex items-start gap-4 self-start border border-white/15 bg-[#0a0a0a] p-6 sm:p-8">
        <span className="grid h-10 w-10 shrink-0 place-items-center bg-red-600"><Check className="h-5 w-5" /></span>
        <div>
          <p className="font-['Oswald'] text-xl uppercase tracking-[0.1em]">You&apos;re on the list</p>
          <p className="mt-1 break-words text-white/75">We&apos;ll send news to {joinedAs}.</p>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} onInput={clearError(setErrors)} noValidate className="relative border border-white/15 bg-[#0a0a0a] p-6 sm:p-8">
      <h3 className="font-['Oswald'] text-xl uppercase tracking-[0.1em]">Join the Mailing List</h3>
      <p className="mt-2 text-white/75">{copy("listIntro")}</p>
      <div className="mt-6 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
        {FIELDS.map((field) => <FormField key={field.name} idPrefix="signup" error={errors[field.name]} {...field} />)}
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <button
        type="submit"
        disabled={status === "sending"}
        className="mt-6 h-12 w-full bg-red-600 px-8 font-['Oswald'] text-sm uppercase tracking-[0.16em] text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-70 sm:w-auto"
      >
        {status === "sending" ? "Joining..." : "Join the List"}
      </button>
      {status === "failed" && <p role="alert" className="mt-4 text-sm text-red-400">That didn&apos;t go through. Please try again, or email {contact.email}.</p>}
    </form>
  );
}
