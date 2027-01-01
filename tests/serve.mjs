// Tiny static server for client/dist/, used by the browser checks.
// Usage: bun tests/serve.mjs [port]   (default 8765)
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "client", "dist");
const port = Number(process.argv[2] || process.env.PORT || 8765);

Bun.serve({
  hostname: "127.0.0.1",
  port,
  async fetch(req) {
    let p = decodeURIComponent(new URL(req.url).pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.resolve(root, "." + p);
    if (!file.startsWith(root + path.sep)) return new Response("Forbidden", { status: 403 });
    const f = Bun.file(file);
    return (await f.exists()) ? new Response(f) : new Response("Not found", { status: 404 });
  },
});
console.log(`Serving ${root} on http://127.0.0.1:${port}/`);
