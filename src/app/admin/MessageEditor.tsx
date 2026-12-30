import { lazy, Suspense, type ComponentProps } from "react";

const RichTextEditor = lazy(() => import("./RichTextEditor"));

/** The formatted text editor. It's big, so it's only downloaded when someone writes an email. */
export function MessageEditor(props: ComponentProps<typeof RichTextEditor>) {
  return (
    <Suspense fallback={<p role="status" className={`${props.className ?? "min-h-72"} border border-white/20 px-3.5 py-3 text-white/60`}>Loading...</p>}>
      <RichTextEditor {...props} />
    </Suspense>
  );
}
