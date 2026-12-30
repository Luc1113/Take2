// Bundles each function into build/<name>/index.js, ready to upload.
import { rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL(".", import.meta.url));
rmSync(`${root}build`, { recursive: true, force: true });
await Promise.all(["web", "worker", "events"].map(async (name) => {
  await build({
    entryPoints: [`${root}src/${name}.ts`], outfile: `${root}build/${name}/index.js`,
    bundle: true, platform: "node", target: "node24", format: "cjs", minify: true, keepNames: true, logLevel: "warning",
  });
  // The Google libraries only bundle as CommonJS, and the server's own package.json says otherwise.
  writeFileSync(`${root}build/${name}/package.json`, '{ "type": "commonjs" }\n');
}));
