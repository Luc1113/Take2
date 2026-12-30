// Runs the real AWS command against a stand-in for Amazon, with made-up credentials.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../secret.mjs", import.meta.url));
const hasAws = spawnSync("aws", ["--version"]).status === 0;

test("a secret is saved encrypted, and no copy is left behind", { skip: !hasAws && "the AWS command isn't installed" }, async () => {
  const folder = mkdtempSync(join(tmpdir(), "secret-test-"));
  const saved: any[] = [];
  const amazon = createServer((request, response) => {
    let body = "";
    request.on("data", (part) => { body += part; }).on("end", () => { saved.push([request.headers["x-amz-target"], JSON.parse(body)]); response.setHeader("content-type", "application/x-amz-json-1.1").end('{"Version":1}'); });
  });
  await new Promise<void>((resolve) => { amazon.listen(0, "127.0.0.1", resolve); });
  try {
    const secret = JSON.stringify({ private_key: "line one\nline two", note: 'quotes " and é' });
    writeFileSync(join(folder, "key.json"), secret);
    writeFileSync(join(folder, "config"), "[profile clients]\naws_access_key_id = local\naws_secret_access_key = local\n");
    const temporary = mkdtempSync(join(folder, "tmp-"));
    const shown = await new Promise<string>((resolve, reject) => {
      execFile("node", [script, "take2", "google-key", join(folder, "key.json")], {
        env: { PATH: process.env.PATH, HOME: folder, TMPDIR: temporary, AWS_CONFIG_FILE: join(folder, "config"), AWS_ENDPOINT_URL: `http://127.0.0.1:${(amazon.address() as AddressInfo).port}`, AWS_EC2_METADATA_DISABLED: "true" },
      }, (error, stdout, stderr) => (error ? reject(new Error(stderr)) : resolve(stdout + stderr)));
    });
    assert.deepEqual(saved, [["AmazonSSM.PutParameter", { Name: "/email/take2/google-key", Value: secret, Type: "SecureString", Overwrite: true }]]);
    assert.equal(shown, "Saved google-key for take2.\n");
    assert.deepEqual(readdirSync(temporary), []);
  } finally {
    amazon.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
