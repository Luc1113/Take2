// How an email to the mailing list looks. The admin previews exactly what the server sends.
import type { EmailDraft, EmailSignature } from "./email.ts";
import { linkOf, plainText, STYLE_KEYS, styleCss, type Inline, type Line, type RichText } from "./richText.ts";

const FONT = "font-family:Arial,Helvetica,sans-serif;";
const WHY = "You're getting this because you joined Take 2's mailing list.";

// Amazon fills in anything between double curly braces and doesn't escape HTML, so nothing typed may reach it as either.
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "{": "&#123;", "}": "&#125;" };
const escape = (text: string) => text.replace(/[&<>"'{}]/g, (character) => ESCAPES[character]);
const splitBraces = (text: string) => text.replace(/\{(?=\{)/g, "{ ").replace(/\}(?=\})/g, "} ");

// Emails squeeze spaces together, so every second one is made to stay.
const words = (text: string) => escape(text).replace(/ {2}/g, " &nbsp;");
const RED_LINK = "color:#dc2626";
const PLAIN_LINK = "color:inherit;text-decoration:none"; // In a signature, links look like the words around them.
const link = (href: string, shown: string, style: string) => `<a href="${escape(href)}" style="${style}">${shown}</a>`;
/** A web address the editor hasn't made into a link yet, like one typed at the very end, still becomes one. */
const withLinks = (text: string, style: string) => text.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?'()*])/).map((part, index) => (index % 2 ? link(part, words(part), style) : words(part))).join("");

function renderPiece(piece: Inline, linkStyle: string): string {
  if (piece.type === "hardBreak") return "<br>";
  const marks = piece.marks ?? [];
  const href = linkOf(piece);
  let html = href ? words(piece.text) : withLinks(piece.text, linkStyle);
  for (const [type, tag] of [["underline", "u"], ["italic", "em"], ["bold", "strong"]]) if (marks.some((mark) => mark.type === type)) html = `<${tag}>${html}</${tag}>`;
  for (const mark of marks) if (mark.type === "textStyle") html = `<span style="${STYLE_KEYS.map((key) => styleCss(key, mark.attrs[key])).filter(Boolean).join(";")}">${html}</span>`;
  return href ? link(href, html, linkStyle) : html;
}
const paragraph = (html: string, align = "left") => `<p style="margin:0;${FONT}font-size:16px;line-height:160%;color:#1a1a1a;text-align:${align}">${html || "&nbsp;"}</p>`;
const renderText = ({ content }: RichText, linkStyle = RED_LINK) =>
  content.map(({ attrs, content: pieces = [] }: Line) => paragraph(pieces.map((piece) => renderPiece(piece, linkStyle)).join(""), attrs?.textAlign)).join("");

const LOGO = (siteUrl: string, width: number) => `<img src="${siteUrl}/email-logo.png" width="${width}" height="${width / 2}" alt="Take 2" style="display:block;border:0;background:#000000;color:#ffffff;${FONT}font-size:24px">`;

/** On a narrow screen the words drop below the logo. Outlook can't do that, so it gets a table, which others skip. */
export function renderSignature({ signOff, logo, body }: EmailSignature, siteUrl: string): string {
  const details = renderText(body, PLAIN_LINK);
  const beside = `<!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0"><tr><td valign="middle"><![endif]-->`
    + `<div style="display:inline-block;vertical-align:middle;margin:12px 20px 0 0">${LOGO(siteUrl, 180)}</div>`
    + `<!--[if mso]></td><td valign="middle"><![endif]-->`
    + `<div style="display:inline-block;vertical-align:middle;margin:12px 0 0;border-left:3px solid #1a1a1a;padding-left:18px">${details}</div>`
    + `<!--[if mso]></td></tr></table><![endif]-->`;
  return `<div data-signature>${signOff && paragraph(words(signOff))}${logo ? beside : details}</div>`;
}

type Options = { siteUrl: string; unsubscribeUrl: string };

export function renderEmail(draft: EmailDraft, { siteUrl, unsubscribeUrl }: Options): { subject: string; html: string; text: string } {
  const button = draft.buttonLabel && `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0"><tr><td bgcolor="#dc2626">`
    + `<a data-button href="${escape(draft.buttonLink)}" style="display:inline-block;padding:14px 28px;${FONT}font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">${escape(draft.buttonLabel)}</a></td></tr></table>`;
  const signature = draft.signature && `<div style="margin-top:24px">${renderSignature(draft.signature, siteUrl)}</div>`;
  const subject = splitBraces(draft.subject);

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(draft.subject)}</title></head>`
    + `<body style="margin:0;padding:0;background:#f3f3f3"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3f3f3"><tr><td align="center" style="padding:24px 12px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff">`
    + `<tr><td align="center" bgcolor="#000000" style="padding:18px"><a href="${siteUrl}/">${LOGO(siteUrl, 180)}</a></td></tr>`
    + `<tr><td style="padding:32px 28px;word-break:break-word">${renderText(draft.message)}${button}${signature ?? ""}</td></tr>`
    + `<tr><td style="padding:18px 28px 28px;border-top:1px solid #e5e5e5;${FONT}font-size:13px;line-height:20px;color:#666666">${WHY}<br><a href="${unsubscribeUrl}" style="color:#666666">Unsubscribe</a></td></tr>`
    + `</table></td></tr></table></body></html>`;

  const plain = [plainText(draft.message), draft.buttonLabel && `${draft.buttonLabel}: ${draft.buttonLink}`, draft.signature && [draft.signature.signOff, plainText(draft.signature.body)].filter(Boolean).join("\n")]
    .filter(Boolean).map((part) => splitBraces(part as string)).join("\n\n");
  return { subject, html, text: `${plain}\n\n--\n${WHY}\nUnsubscribe: ${unsubscribeUrl}\n` };
}
