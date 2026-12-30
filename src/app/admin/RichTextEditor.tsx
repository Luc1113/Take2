import { useState, type ReactNode } from "react";
import { Extension } from "@tiptap/core";
import TiptapLink from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { Plugin } from "@tiptap/pm/state";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Link, Underline } from "lucide-react";
import { cleanLink, readRichText, STYLE_KEYS, styleCss, STYLES, type RichText, type StyleKey } from "../../lib/richText";
import { inputStyle, quietButton } from "./ui";

/** Only our own fonts, sizes and colors, so a paste from Word can't bring in others that wouldn't be sent. */
const EmailStyles = Extension.create({
  name: "emailStyles",
  addGlobalAttributes: () => [{
    types: ["textStyle"],
    attributes: Object.fromEntries(STYLE_KEYS.map((key) => [key, {
      default: null,
      parseHTML: (element: HTMLElement) => (styleCss(key, element.dataset[key]) ? element.dataset[key] : null),
      renderHTML: (attributes: Record<string, string | null>) => (attributes[key] ? { [`data-${key}`]: attributes[key], style: styleCss(key, attributes[key]) } : {}),
    }])),
  }],
});

/** Pressing Enter after a web address turns it into a link, which would otherwise forget the bold or color for the new line. */
const KeepStyle = Extension.create({
  name: "keepStyle",
  priority: 1, // The lowest runs last, so links have been made by then.
  addProseMirrorPlugins: () => [new Plugin({
    appendTransaction: (changes, _, state) => {
      const marks = changes.find((change) => change.storedMarks)?.storedMarks;
      return marks && !state.storedMarks && state.selection.empty && !state.selection.$from.parent.content.size ? state.tr.setStoredMarks(marks) : null;
    },
  })],
});

const extensions = [
  StarterKit.configure({
    blockquote: false, bulletList: false, code: false, codeBlock: false, gapcursor: false, heading: false, horizontalRule: false,
    listItem: false, listKeymap: false, orderedList: false, strike: false, trailingNode: false, link: false,
  }),
  // Not inclusive, so what you type after a link, or on the next line, isn't part of it.
  TiptapLink.extend({ inclusive: false }).configure({ openOnClick: false, defaultProtocol: "https", isAllowedUri: (url) => cleanLink(url) !== null }),
  KeepStyle, TextStyle, EmailStyles, TextAlign.configure({ types: ["paragraph"], alignments: ["left", "center", "right"] }),
];

const PICKERS: [StyleKey, string][] = [["font", "Font"], ["size", "Font size"], ["color", "Text color"]];
const ALIGNMENTS = [["left", "Align left", AlignLeft], ["center", "Center", AlignCenter], ["right", "Align right", AlignRight]] as const;

type Props = {
  id: string; label: string; value: RichText; onChange: (value: RichText) => void; className?: string; plainLinks?: boolean;
  "aria-invalid"?: boolean; "aria-describedby"?: string;
};

/** Starts from `value` and reports changes. To replace what's in it, give it a new `key`. The page is white, so it looks like the email. */
export default function RichTextEditor({ id, label, value, onChange, className = "min-h-72", plainLinks, ...aria }: Props) {
  const [address, setAddress] = useState<string | null>(null); // The link being typed, or null when that row is closed.
  const [problem, setProblem] = useState(false);
  const editor = useEditor({
    extensions,
    content: value.content.length ? value : "",
    enableInputRules: false, // Stars and underscores stay as typed.
    enablePasteRules: ["link"],
    editorProps: {
      attributes: {
        id, role: "textbox", "aria-multiline": "true", "aria-label": label, "aria-invalid": String(aria["aria-invalid"] ?? false),
        ...(aria["aria-describedby"] && { "aria-describedby": aria["aria-describedby"] }),
        class: `${className} bg-white px-3.5 py-3 font-[Arial,Helvetica,sans-serif] text-base leading-[1.6] text-[#1a1a1a] outline-none [color-scheme:light] ${plainLinks ? "" : "[&_a]:text-[#dc2626] [&_a]:underline"}`,
      },
    },
    // Too long to read back is kept as it is, so checking the email can say so.
    onUpdate: ({ editor: changed }) => { const json = changed.getJSON(); onChange(readRichText(json) ?? (json as RichText)); },
  });
  const now = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"), italic: current.isActive("italic"), underline: current.isActive("underline"),
      ...(Object.fromEntries(STYLE_KEYS.map((key) => [key, (current.getAttributes("textStyle")[key] as string | null) ?? ""])) as Record<StyleKey, string>),
      align: current.isActive({ textAlign: "center" }) ? "center" : current.isActive({ textAlign: "right" }) ? "right" : "left",
      link: (current.getAttributes("link").href as string | undefined) ?? "",
    }),
  });

  const closeLink = () => { setAddress(null); setProblem(false); };
  const applyLink = () => {
    const href = cleanLink(address ?? "");
    if (!href) return setProblem(true);
    const change = editor.chain().focus();
    if (now.link) change.extendMarkRange("link").setLink({ href }).run();
    else if (editor.state.selection.empty) change.insertContent([{ type: "text", text: address!.trim(), marks: [{ type: "link", attrs: { href } }] }, { type: "text", text: " " }]).run();
    else change.setLink({ href }).run();
    closeLink();
  };
  const tool = (name: string, isOn: boolean, icon: ReactNode, onClick: () => void) => (
    <button key={name} type="button" title={name} aria-label={name} aria-pressed={isOn} onMouseDown={(event) => event.preventDefault()} onClick={onClick}
      className={`grid h-10 w-10 place-items-center transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-500 ${isOn ? "bg-white text-black" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>{icon}</button>
  );
  const divider = <span aria-hidden="true" className="mx-1 h-6 w-px bg-white/15" />;
  const icon = "h-[18px] w-[18px]";

  return (
    <div className={`border bg-black transition-colors focus-within:border-red-600 ${aria["aria-invalid"] ? "border-red-600" : "border-white/20"}`}>
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center border-b border-white/15 p-1">
        {tool("Bold", now.bold, <Bold className={icon} />, () => editor.chain().focus().toggleBold().run())}
        {tool("Italic", now.italic, <Italic className={icon} />, () => editor.chain().focus().toggleItalic().run())}
        {tool("Underline", now.underline, <Underline className={icon} />, () => editor.chain().focus().toggleUnderline().run())}
        {divider}
        {PICKERS.map(([key, name]) => (
          <select key={key} aria-label={name} title={name} value={now[key]} onChange={(event) => editor.chain().focus().setMark("textStyle", { [key]: event.target.value || null }).removeEmptyTextStyle().run()}
            className="h-10 bg-black px-2 text-white/85 [color-scheme:dark] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-500">
            {STYLES[key].map(({ id: style, label: shown }) => <option key={style} value={style}>{shown}</option>)}
          </select>
        ))}
        {divider}
        <span className="flex">{ALIGNMENTS.map(([align, name, Icon]) => tool(name, now.align === align, <Icon className={icon} />, () => editor.chain().focus().setTextAlign(align).run()))}</span>
        {divider}
        {tool("Link", Boolean(now.link) || address !== null, <Link className={icon} />, () => { if (address === null) setAddress(now.link.replace(/^mailto:/, "")); else closeLink(); })}
      </div>
      {address !== null && (
        <div className="border-b border-white/15 p-2">
          <div className="flex flex-wrap gap-2">
            <input autoFocus aria-label="Link address" aria-invalid={problem} placeholder="take2company.com/media" value={address}
              onChange={(event) => { setAddress(event.target.value); setProblem(false); }}
              onKeyDown={(event) => {
                if (event.key === "Enter") { event.preventDefault(); applyLink(); }
                if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeLink(); editor.commands.focus(); }
              }} className={`${inputStyle} min-w-48 flex-1`} />
            <button type="button" onClick={applyLink} className={quietButton}>{now.link ? "Change link" : "Add link"}</button>
            {now.link && <button type="button" onClick={() => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); closeLink(); }} className={quietButton}>Remove link</button>}
          </div>
          {problem && <p role="alert" className="mt-1.5 text-sm text-red-400">Enter a web address or an email address.</p>}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
