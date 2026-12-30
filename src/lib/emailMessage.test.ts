import { test } from "node:test";
import assert from "node:assert/strict";
import type { EmailDraft } from "./email.ts";
import { renderEmail } from "./emailMessage.ts";
import { richText, type Mark, type RichText } from "./richText.ts";

const draft: EmailDraft = { subject: "Hello", message: richText("Hi everyone"), signature: null, buttonLabel: "", buttonLink: "" };
const options = { siteUrl: "https://take2company.com", unsubscribeUrl: "{{unsubscribe}}" };
const render = (over: Partial<EmailDraft>) => renderEmail({ ...draft, ...over }, options);
const styled = (text: string, marks: Mark[], textAlign?: "center" | "right"): RichText => ({ type: "doc", content: [{ type: "paragraph", ...(textAlign && { attrs: { textAlign } }), content: [{ type: "text", text, marks }] }] });
const tags = (text: string) => text.match(/\{\{.*?\}\}/g);

test("curly braces someone types are shown, not treated as Amazon's instructions", () => {
  const { subject, html, text } = render({ subject: "{{x}} {{{y}}}", message: richText("Hi {{name}} and {{{z}}} {{#if}}"), signature: { signOff: "{{bye}}", logo: true, body: richText("{{me}}") }, buttonLabel: "{{b}}", buttonLink: "https://a.co/{{c}}" });
  assert.equal(tags(subject), null);
  assert.deepEqual(tags(html), ["{{unsubscribe}}"]);
  assert.deepEqual(tags(text), ["{{unsubscribe}}"]);
  assert.ok(html.includes("&#123;&#123;name&#125;&#125;"));
});

test("code someone types is shown as text", () => {
  const { html } = render({ message: richText('<b>Hi</b> <img src=x onerror="alert(1)"> & more'), buttonLabel: "<i>Go</i>", buttonLink: "https://a.co/?a=1&b=2" });
  assert.ok(html.includes("&lt;b&gt;Hi&lt;/b&gt;") && html.includes("&amp; more") && html.includes("&lt;i&gt;Go&lt;/i&gt;"));
  assert.ok(html.includes('href="https://a.co/?a=1&amp;b=2"') && !html.includes("<img src=x"));
});

test("lines and empty lines are sent just as they look in the editor", () => {
  const { html, text } = render({ message: richText("One\nTwo\n\nThree  four") });
  assert.match(html, /<p [^>]*>One<\/p><p [^>]*>Two<\/p><p [^>]*>&nbsp;<\/p><p [^>]*>Three &nbsp;four<\/p>/);
  assert.ok(text.startsWith("One\nTwo\n\nThree  four\n"));
});

test("bold, italic, underline and size are sent", () => {
  const { html } = render({ message: styled("Big news", [{ type: "bold" }, { type: "italic" }, { type: "underline" }, { type: "textStyle", attrs: { size: "huge" } }]) });
  assert.ok(html.includes('<span style="font-size:28px"><strong><em><u>Big news</u></em></strong></span>'));
});

test("lines are left, centered or right", () => {
  const style = (align?: "center" | "right") => /<p style="([^"]*)">Hi<\/p>/.exec(render({ message: styled("Hi", [], align) }).html)![1];
  assert.ok(style("center").includes("text-align:center") && style("right").includes("text-align:right") && style().includes("text-align:left"));
});

test("a link shows its words and goes to its address", () => {
  const { html, text } = render({ message: styled("our <site>", [{ type: "link", attrs: { href: "https://a.co/?a=1&b={{c}}" } }]) });
  assert.match(html, /<a href="https:\/\/a\.co\/\?a=1&amp;b=&#123;&#123;c&#125;&#125;"[^>]*>our &lt;site&gt;<\/a>/);
  assert.ok(text.startsWith("our <site> (https://a.co/?a=1&b={ {c} })"));
});

test("the signature goes last, after the button", () => {
  const { html, text } = render({ signature: { signOff: "Best regards,", logo: false, body: richText("Ana\nTake 2") }, buttonLabel: "Sign up", buttonLink: "https://a.co/join" });
  for (const version of [html, text]) {
    const places = ["Hi everyone", "Sign up", "Best regards,", "Ana", "joined Take 2"].map((words) => version.indexOf(words));
    assert.ok(places.every((place, index) => place > (places[index - 1] ?? -1)), places.join());
  }
  assert.ok(!render({}).html.includes("data-signature") && html.includes("data-signature"));
});

test("web addresses become links, without the punctuation after them", () => {
  const { html } = render({ message: richText("See https://a.co/b?c=1. Or (https://d.co/e), ok") });
  assert.match(html, /See <a href="https:\/\/a\.co\/b\?c=1"[^>]*>https:\/\/a\.co\/b\?c=1<\/a>\. Or \(<a href="https:\/\/d\.co\/e"[^>]*>https:\/\/d\.co\/e<\/a>\), ok/);
});

test("a web address with stars in it still works", () => {
  assert.match(render({ message: richText("https://a.co/x*y*z") }).html, /href="https:\/\/a\.co\/x\*y\*z"/);
});

test("the button only shows when there is one", () => {
  assert.ok(!render({}).html.includes("data-button"));
  const { html, text } = render({ buttonLabel: "Sign up", buttonLink: "https://a.co/join" });
  assert.match(html, /<a data-button href="https:\/\/a\.co\/join"[^>]*>Sign up<\/a>/);
  assert.ok(text.includes("Sign up: https://a.co/join"));
});

test("it has the logo, why they got it, and a way out", () => {
  const { html, text } = render({});
  assert.match(html, /<img src="https:\/\/take2company\.com\/email-logo\.png"[^>]*alt="Take 2"/);
  assert.match(html, /<a href="\{\{unsubscribe\}\}"[^>]*>Unsubscribe<\/a>/);
  for (const version of [html, text]) assert.ok(version.includes("joined Take 2's mailing list"));
  assert.ok(text.includes("Unsubscribe: {{unsubscribe}}"));
});

test("styles are inline, because a style block's braces would confuse Amazon", () => {
  assert.ok(!render({}).html.includes("<style"));
});

test("fonts and colors are sent", () => {
  const { html } = render({ message: styled("Founders", [{ type: "textStyle", attrs: { font: "impact", size: "large", color: "red" } }]) });
  assert.match(html, /<span style="font-family:Impact,[^"]*;font-size:20px;color:#dc2626">Founders<\/span>/);
});

test("a signature can have the logo beside it, with a line between", () => {
  const signature = { signOff: "Best regards,", logo: true, body: richText("Ana") };
  const part = (over: object) => render({ signature: { ...signature, ...over } }).html.split("data-signature")[1];
  assert.match(part({}), /email-logo\.png[^]*border-left:3px solid[^]*>Ana</);
  assert.ok(!part({ logo: false }).includes("email-logo.png") && !part({ logo: false }).includes("border-left"));
  assert.ok(!part({ signOff: "" }).includes("Best regards"));
});

test("links in a signature look like the words around them", () => {
  const body = styled("take2company.com", [{ type: "link", attrs: { href: "https://take2company.com" } }]);
  const { html } = render({ message: body, signature: { signOff: "", logo: false, body } });
  const [message, signature] = html.split("data-signature");
  assert.match(message, /<a href="https:\/\/take2company\.com" style="color:#dc2626"/);
  assert.match(signature, /<a href="https:\/\/take2company\.com" style="color:inherit;text-decoration:none"/);
});
