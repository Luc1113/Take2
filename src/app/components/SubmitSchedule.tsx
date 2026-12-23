import { useRef, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { createDocument } from "../../lib/firestoreRest";
import { cleanContact, hoursLabel, trainingMinutes, type ContactInput, type PlanItem } from "../../lib/schedule";
import type { Errors } from "../../lib/content";
import { useContact } from "../../lib/useContent";
import { clearError, focusField, FormField } from "./FormField";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

const FIELDS: { name: keyof ContactInput; label: string; type?: string; autoComplete?: string; optional?: boolean; rows?: number; wide?: boolean }[] = [
  { name: "firstName", label: "First name", autoComplete: "given-name" },
  { name: "lastName", label: "Last name", autoComplete: "family-name" },
  { name: "email", label: "Email", type: "email", autoComplete: "email" },
  { name: "phone", label: "Phone", type: "tel", autoComplete: "tel", optional: true },
  { name: "studio", label: "Studio", autoComplete: "organization", optional: true, wide: true },
  { name: "message", label: "Anything we should know?", optional: true, rows: 3, wide: true },
];

export function SubmitSchedule({ open, onOpenChange, items }: { open: boolean; onOpenChange: (open: boolean) => void; items: PlanItem[] }) {
  const contact = useContact();
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Errors<ContactInput>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "failed">("idle");
  const [sentTo, setSentTo] = useState("");
  const classCount = items.filter((item) => item.kind === "class").length;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    const data = new FormData(event.currentTarget);
    const read = (name: string) => String(data.get(name) ?? "");
    const { value, errors: found } = cleanContact(Object.fromEntries(FIELDS.map(({ name }) => [name, read(name)])) as ContactInput);
    setErrors(found);
    const firstProblem = FIELDS.find(({ name }) => found[name]);
    if (firstProblem) {
      setStatus("idle");
      focusField(formRef.current, firstProblem.name);
      return;
    }
    setStatus("sending");
    try {
      if (!read("website")) await createDocument("schedules", { ...value, items, status: "new" });
      setSentTo(value.email);
      setStatus("done");
    } catch {
      setStatus("failed");
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (status === "sending") return;
    if (!next) { setStatus("idle"); setErrors({}); }
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-none border-white/20 bg-[#0a0a0a] p-6 font-['Work_Sans'] text-white sm:max-w-xl sm:p-8">
        {status === "done" ? (
          <div role="status">
            <span className="grid h-10 w-10 place-items-center bg-red-600"><Check className="h-5 w-5" /></span>
            <DialogTitle className="mt-4 font-['Bebas_Neue'] text-4xl font-normal leading-none tracking-wide">Schedule Sent</DialogTitle>
            <DialogDescription className="mt-3 break-words text-base leading-7 text-white/75">The Take 2 team has your plan and will reply to {sentTo}.</DialogDescription>
            <button type="button" onClick={() => handleOpenChange(false)} className="mt-6 h-12 bg-red-600 px-8 font-['Oswald'] text-sm uppercase tracking-[0.16em] transition-colors hover:bg-red-700">Done</button>
          </div>
        ) : (
          <form ref={formRef} onSubmit={handleSubmit} onInput={clearError(setErrors)} noValidate className="relative">
            <DialogTitle className="pr-8 font-['Bebas_Neue'] text-4xl font-normal leading-none tracking-wide">Send Your Schedule</DialogTitle>
            <DialogDescription className="mt-2 text-base text-white/75">
              {classCount} {classCount === 1 ? "class" : "classes"}, {hoursLabel(trainingMinutes(items))} of training. Tell us how to reach you.
            </DialogDescription>
            <div className="mt-6 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
              {FIELDS.map(({ wide, ...field }) => (
                <div key={field.name} className={wide ? "sm:col-span-2" : ""}><FormField idPrefix="schedule" error={errors[field.name]} {...field} /></div>
              ))}
            </div>
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <button type="submit" disabled={status === "sending"} className="mt-6 h-12 w-full bg-red-600 px-8 font-['Oswald'] text-sm uppercase tracking-[0.16em] transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-70 sm:w-auto">
              {status === "sending" ? "Sending..." : "Send to Take 2"}
            </button>
            {status === "failed" && <p role="alert" className="mt-4 text-sm leading-6 text-red-400">That didn&apos;t go through. Please try again, or email {contact.email}.</p>}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
