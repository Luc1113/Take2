import type { Client } from "./client.ts";

const escape = (text: string) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/** Asks first, because mail scanners open every link in an email. */
export function unsubscribePage(state: "ask" | "done" | "invalid", { name, siteUrl, from }: Client): string {
  const [title, text] = {
    ask: [`Unsubscribe from ${name} emails?`, "You won't get any more emails from the mailing list."],
    done: ["You're unsubscribed", `You won't get any more emails from ${name}. You can join again on the website any time.`],
    invalid: ["That link didn't work", `It may have been cut short. Email ${from} and we'll take you off the list.`],
  }[state];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escape(title)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#000;color:#fff;font:17px/1.6 system-ui,sans-serif}main{max-width:440px;margin:20px;padding:32px;border:1px solid #333;background:#0a0a0a}h1{margin:0 0 10px;font-size:26px;line-height:1.25}p{margin:0 0 22px;color:#c4c4c4}button{height:48px;padding:0 24px;border:0;background:#dc2626;color:#fff;font:inherit;font-weight:600;cursor:pointer}a{color:#f87171}button:focus-visible,a:focus-visible{outline:2px solid #fff;outline-offset:3px}</style></head>
<body><main><h1>${escape(title)}</h1><p>${escape(text)}</p>${state === "ask" ? '<form method="post"><button>Unsubscribe</button></form>' : `<a href="${escape(siteUrl)}/">Go to ${escape(name)}</a>`}</main></body></html>`;
}
