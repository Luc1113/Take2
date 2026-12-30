// Formatted text in emails and signatures, as the editor writes it. No React or browser code in here: the email server uses it too.

export type Mark =
  | { type: "bold" | "italic" | "underline" }
  | { type: "textStyle"; attrs: Partial<Record<StyleKey, string>> }
  | { type: "link"; attrs: { href: string } };
export type Inline = { type: "text"; text: string; marks?: Mark[] } | { type: "hardBreak" };
export type Line = { type: "paragraph"; attrs?: { textAlign: "center" | "right" }; content?: Inline[] };
export type RichText = { type: "doc"; content: Line[] };

/** What someone can pick for some words. The one with an empty id is how text looks to begin with. */
export type StyleKey = "font" | "size" | "color";
export const STYLES: Record<StyleKey, { id: string; label: string; css: string }[]> = {
  font: [{ id: "", label: "Arial", css: "" }, { id: "impact", label: "Impact", css: "font-family:Impact,Haettenschweiler,'Arial Narrow Bold',sans-serif" }],
  size: [{ id: "small", label: "Small", css: "font-size:13px" }, { id: "", label: "Normal", css: "" }, { id: "large", label: "Large", css: "font-size:20px" }, { id: "huge", label: "Huge", css: "font-size:28px" }],
  color: [{ id: "", label: "Black", css: "" }, { id: "gray", label: "Gray", css: "color:#666666" }, { id: "red", label: "Red", css: "color:#dc2626" }],
};
export const STYLE_KEYS = Object.keys(STYLES) as StyleKey[];
/** The CSS for a picked style, or nothing if there's no such style. */
export const styleCss = (key: StyleKey, id: unknown) => STYLES[key].find((style) => style.id === id)?.css ?? "";
export const EMPTY_TEXT: RichText = { type: "doc", content: [] };

const LINES_MAX = 2000;
const PIECES_MAX = 10000;
const LINK_MAX = 2000;

/** A full web address, or null if it isn't one. */
export function webAddress(raw: string): string | null {
  const link = raw.trim();
  const full = link.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(link) ? link : `https://${link}`;
  return full.length <= LINK_MAX && /^https?:\/\/[^\s/"<>]+\.[^\s"<>]+$/i.test(full) ? full : null;
}
/** A web address or an email address, ready to be a link. */
export function cleanLink(raw: string): string | null {
  const [, email] = /^(?:mailto:)?([^\s@/:?"<>]+@[^\s@/:?"<>]+\.[^\s@/:?"<>]+)$/i.exec(raw.trim()) ?? [];
  return email ? `mailto:${email}` : webAddress(raw);
}

type Loose = { type?: unknown; text?: unknown; marks?: unknown; attrs?: Record<string, unknown> | null; content?: unknown };
const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null;

function readMark(value: unknown): Mark | null {
  if (!isObject(value)) return null;
  const { type, attrs } = value;
  if (type === "bold" || type === "italic" || type === "underline") return { type };
  if (type === "textStyle") {
    const picked = STYLE_KEYS.flatMap((key) => (styleCss(key, attrs?.[key]) ? [[key, attrs![key] as string]] : []));
    return picked.length ? { type, attrs: Object.fromEntries(picked) } : null;
  }
  const href = type === "link" && typeof attrs?.href === "string" ? cleanLink(attrs.href) : null;
  return href ? { type: "link", attrs: { href } } : null;
}
function readInline(value: unknown): Inline | null {
  if (!isObject(value)) return null;
  if (value.type === "hardBreak") return { type: "hardBreak" };
  if (value.type !== "text" || typeof value.text !== "string") return null;
  const marks = Array.isArray(value.marks) ? value.marks.flatMap((mark) => readMark(mark) ?? []) : [];
  return { type: "text", text: value.text, ...(marks.length && { marks }) };
}

/** Rebuilds a message from the parts emails support, so nothing else can get into one. Null if it isn't a message. */
export function readRichText(value: unknown): RichText | null {
  if (!isObject(value) || value.type !== "doc" || !Array.isArray(value.content) || value.content.length > LINES_MAX) return null;
  let pieces = 0;
  const lines: Line[] = [];
  for (const line of value.content as unknown[]) {
    if (!isObject(line) || line.type !== "paragraph" || (line.content !== undefined && !Array.isArray(line.content))) return null;
    const content = ((line.content ?? []) as unknown[]).map(readInline);
    pieces += content.length;
    if (pieces > PIECES_MAX || content.includes(null)) return null;
    const align = line.attrs?.textAlign;
    lines.push({ type: "paragraph", ...((align === "center" || align === "right") && { attrs: { textAlign: align } }), ...(content.length && { content: content as Inline[] }) });
  }
  return { type: "doc", content: lines };
}

export const richText = (text: string): RichText =>
  ({ type: "doc", content: text.split("\n").map((line) => ({ type: "paragraph", ...(line && { content: [{ type: "text", text: line }] }) })) });

export const linkOf = (piece: Inline): string | null => {
  const link = piece.type === "text" ? piece.marks?.find((mark) => mark.type === "link") : undefined;
  return link?.type === "link" ? link.attrs.href : null;
};
const bare = (link: string) => link.replace(/^(https?:\/\/|mailto:)/i, "").replace(/\/$/, "").toLowerCase();
const plainPiece = (piece: Inline) => {
  if (piece.type === "hardBreak") return "\n";
  const href = linkOf(piece);
  return href && bare(href) !== bare(piece.text.trim()) ? `${piece.text} (${href})` : piece.text;
};
const plainLine = (line: Line) => (line.content ?? []).map(plainPiece).join("");
export const plainText = ({ content }: RichText) => content.map(plainLine).join("\n");

/** Without the empty lines at the start and end. */
export function trimLines({ content }: RichText): RichText {
  const isFull = (line: Line) => plainLine(line).trim() !== "";
  const start = content.findIndex(isFull);
  return { type: "doc", content: start < 0 ? [] : content.slice(start, content.findLastIndex(isFull) + 1) };
}
