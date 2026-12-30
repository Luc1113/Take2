// Saves one of a client's secrets, encrypted, without showing it or leaving it in the terminal's history:
//   node server/secret.mjs take2 stripe-key              asks for it
//   node server/secret.mjs take2 google-key ~/key.json   reads it from a file
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";

const NAMES = ["google-key", "stripe-key", "stripe-webhook", "unsubscribe", "only-to"];
const [id, name, file] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(id ?? "") || !NAMES.includes(name)) throw new Error(`Use: node server/secret.mjs <client> <${NAMES.join(" | ")}> [file]`);

async function ask() {
  const input = createInterface({ input: process.stdin, output: new Writable({ write: (_, __, done) => done() }), terminal: process.stdin.isTTY });
  // Asked only once typing is hidden, or a fast paste would show.
  process.stdout.write(`Paste the ${name} for ${id} and press Return (it won't show): `);
  const answer = await new Promise((resolve) => { input.question("", resolve); });
  input.close();
  process.stdout.write("\n");
  return answer;
}
const value = (file ? readFileSync(file, "utf8") : await ask()).trim();
if (!value) throw new Error("That was empty, so nothing was saved.");
if (name === "google-key") JSON.parse(value);
// Passed in a file only this user can open, so it never shows in the list of running programs. It's deleted straight after.
const folder = mkdtempSync(join(tmpdir(), "secret-"));
try {
  const request = join(folder, "request.json");
  writeFileSync(request, JSON.stringify({ Name: `/email/${id}/${name}`, Value: value, Type: "SecureString", Overwrite: true }), { mode: 0o600 });
  execFileSync("aws", ["ssm", "put-parameter", "--cli-input-json", `file://${request}`, "--profile", "clients", "--region", "us-east-2"], { stdio: ["ignore", "ignore", "inherit"] });
} finally {
  rmSync(folder, { recursive: true, force: true });
}
console.log(`Saved ${name} for ${id}.`);
