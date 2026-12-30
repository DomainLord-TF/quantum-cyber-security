// Standalone client build: bundles index.html and everything it pulls in
// (src/main.tsx, styles, artwork) into client/dist/ using Bun's bundler
// with the Tailwind plugin. No server and no platform SDK are involved;
// any static file server can serve the output.
//
// Run from the repo root:  bun run build
// (Paths are resolved relative to this file, so the working directory
// does not matter.)

import { rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindPlugin from "bun-plugin-tailwind";

const here = path.dirname(fileURLToPath(import.meta.url));
const outdir = path.join(here, "dist");

await rm(outdir, { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: [path.join(here, "index.html")],
  outdir,
  target: "browser",
  minify: true,
  plugins: [tailwindPlugin],
  define: { "process.env.NODE_ENV": '"production"' },
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

console.log(`Built ${result.outputs.length} file(s) into client/dist/`);
