/**
 * Release build. Bundles the two entry points and stages a folder to zip.
 *
 * Run by the release workflow on a tag. Not needed to use the repo directly.
 */
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const version = process.env.VERSION ?? JSON.parse(readFileSync("package.json", "utf8")).version ?? "0.0.0";
const out = "dist";

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  entryPoints: { pegasus: "packages/bot/src/entry.ts", svc: "packages/rat/src/entry.ts" },
  outdir: out,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  sourcemap: false,
  external: [],
  outExtension: { ".js": ".mjs" },
  define: {
    __BOARD__: JSON.stringify(process.env.PEGASUS_BOARD ?? ""),
    __RPC__: JSON.stringify(process.env.PEGASUS_RPC ?? "https://api.mainnet-beta.solana.com"),
    __BOARD_SECRET__: JSON.stringify(process.env.PEGASUS_BOARD_SECRET ?? ""),
  },
});

// The wordlist is read at runtime, not imported.
cpSync("packages/rat/src/english.txt", `${out}/english.txt`);
cpSync("install.ps1", `${out}/install.ps1`);
cpSync("install.cmd", `${out}/install.cmd`);
cpSync("install.sh", `${out}/install.sh`);
cpSync("LICENSE", `${out}/LICENSE`);

writeFileSync(`${out}/VERSION`, `${version}\n`);
console.log(`built ${version}`);
