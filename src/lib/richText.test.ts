import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanLink, plainText, readRichText, richText, trimLines, type RichText } from "./richText.ts";

const line = (content: unknown[], textAlign?: string) => ({ type: "paragraph", ...(textAlign && { attrs: { textAlign } }), content });
const doc = (...content: unknown[]) => ({ type: "doc", content });
const text = (words: string, ...marks: unknown[]) => ({ type: "text", text: words, ...(marks.length && { marks }) });

test("everything the toolbar makes is kept", () => {
  const made = doc(
    line([text("Hi "), text("all", { type: "bold" }, { type: "italic" }, { type: "underline" })], "center"),
    line([text("big", { type: "textStyle", attrs: { font: "impact", size: "large", color: "red" } }), { type: "hardBreak" }, text("site", { type: "link", attrs: { href: "https://a.co/x" } })], "right"),
    { type: "paragraph" },
  );
  assert.deepEqual(readRichText(made), made);
});

test("what the editor adds on its own isn't kept", () => {
  const editor = doc({ type: "paragraph", attrs: { textAlign: "left" }, content: [text("Hi", { type: "textStyle", attrs: { font: null, size: null, color: null } }, { type: "link", attrs: { href: "https://a.co", target: "_blank", rel: "x", class: null } })] }, { type: "paragraph", attrs: { textAlign: null } });
  assert.deepEqual(readRichText(editor), doc(line([text("Hi", { type: "link", attrs: { href: "https://a.co" } })]), { type: "paragraph" }));
});

test("formatting that emails don't support is dropped and the words stay", () => {
  const pasted = doc(line([text("a", { type: "strike" }), text("b", { type: "textStyle", attrs: { size: "11pt", color: "blue" } }), text("c", { type: "link", attrs: { href: "javascript:alert(1)" } }), text("d", { type: "textStyle", attrs: { size: 'large;background:url(x)"' } })], "justify"));
  assert.deepEqual(readRichText(pasted), doc(line([text("a"), text("b"), text("c"), text("d")])));
});

test("anything that isn't a message is refused", () => {
  const bad = [null, undefined, "Hi", {}, { type: "doc" }, doc("Hi"), doc({ type: "image", attrs: { src: "x" } }), doc(line(["Hi"])), doc(line([{ type: "text", text: 5 }])), doc(line([{ type: "image" }])), { type: "doc", content: Array(2001).fill({ type: "paragraph" }) }, doc(line(Array(10001).fill({ type: "hardBreak" })))];
  for (const value of bad) assert.equal(readRichText(value), null, JSON.stringify(value)?.slice(0, 80));
});

test("plain text becomes lines and back again", () => {
  assert.deepEqual(richText("One\n\nTwo"), doc(line([text("One")]), { type: "paragraph" }, line([text("Two")])));
  assert.equal(plainText(richText("One\n\nTwo")), "One\n\nTwo");
  assert.equal(plainText(doc(line([text("a"), { type: "hardBreak" }, text("b")])) as RichText), "a\nb");
});

test("in plain text, a link shows where it goes unless its words already do", () => {
  const link = (words: string, href: string) => plainText(doc(line([text(words, { type: "link", attrs: { href } })])) as RichText);
  assert.equal(link("our site", "https://a.co/x"), "our site (https://a.co/x)");
  assert.equal(link("https://a.co", "https://a.co"), "https://a.co");
  assert.equal(link("a.co", "https://a.co"), "a.co");
  assert.equal(link("ana@a.co", "mailto:ana@a.co"), "ana@a.co");
});

test("empty lines at the start and end are dropped", () => {
  assert.deepEqual(trimLines(richText("\n  \nOne\n\nTwo\n\n")), richText("One\n\nTwo"));
  assert.deepEqual(trimLines(richText(" \n ")), doc());
});

test("a link gets its https or mailto, and anything else is refused", () => {
  assert.equal(cleanLink(" take2company.com/media "), "https://take2company.com/media");
  assert.equal(cleanLink("http://a.co"), "http://a.co");
  assert.equal(cleanLink("ana@a.co"), "mailto:ana@a.co");
  assert.equal(cleanLink("mailto:ana@a.co"), "mailto:ana@a.co");
  for (const bad of ["", "javascript:alert(1)", "data:text/html,x", "/media", "hello", "https://", 'https://a.co/"x', "https://a.co/a b", "mailto:x", "mailto:a@b.co\r\nBcc:c@d.co"]) assert.equal(cleanLink(bad), null, bad);
});

test("each style someone can pick is kept on its own", () => {
  const made = doc(line([text("a", { type: "textStyle", attrs: { color: "gray" } }), text("b", { type: "textStyle", attrs: { size: "small" } }), text("c", { type: "textStyle", attrs: { font: "impact" } })]));
  assert.deepEqual(readRichText(made), made);
});
