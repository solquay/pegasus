#!/usr/bin/env node
/** Release entry. Bundled CJS dependencies need a require shim under ESM. */
import { createRequire } from "node:module";

// A dependency still uses punycode; the warning is noise for end users.
process.on("warning", (w) => {
  const dep = w as NodeJS.ErrnoException & { name?: string };
  if (dep.name === "DeprecationWarning" && /punycode/i.test(String(dep.message))) return;
  console.warn(w);
});

(globalThis as { require?: unknown }).require = createRequire(import.meta.url);
await import("./index.ts");
