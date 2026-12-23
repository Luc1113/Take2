import type { FormEvent, InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "name"> & { idPrefix: string; name: string; label: string; error?: string; optional?: boolean; rows?: number };

export function FormField({ idPrefix, name, label, error, optional, rows, ...input }: Props) {
  const id = `${idPrefix}-${name}`;
  const shared = {
    id, name, "aria-required": !optional, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : undefined,
    className: `mt-1.5 w-full border bg-black px-3.5 text-base text-white outline-none transition-colors focus:border-red-600 ${error ? "border-red-500" : "border-white/20"}`,
  };
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-sm text-white/80">{label}{optional && <span className="text-white/55"> (optional)</span>}</label>
      {rows ? <textarea {...shared} rows={rows} className={`${shared.className} block py-2.5`} /> : <input {...input} {...shared} className={`${shared.className} h-12`} />}
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm text-red-400">{error}</p>}
    </div>
  );
}

/** Clears a field's error as soon as someone starts fixing it. Use as a form's onInput. */
export const clearError = <T extends object>(update: (change: (errors: T) => T) => void) => (event: FormEvent<HTMLFormElement>) => {
  const { name } = event.target as HTMLInputElement;
  update((errors) => (name in errors ? { ...errors, [name]: undefined } : errors));
};

export const focusField = (form: HTMLElement | null, name: string) => form?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();
