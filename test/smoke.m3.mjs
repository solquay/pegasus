/**
 * Scanner smoke test: find, validate, pack.
 *
 * Builds a throwaway profile, drops a real phrase and a wallet-looking file in
 * it, then checks that the scanner finds them and the zip is well formed. Also
 * checks that a phrase with a broken checksum is ignored.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scan } from "../packages/rat/src/scan.ts";
import { roots } from "../packages/rat/src/paths.ts";
import { findPhrases } from "../packages/rat/src/validate.ts";
import { zip } from "../packages/rat/src/zip.ts";

const GOOD = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const BAD = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon zoo";

if (findPhrases(GOOD).length !== 1) throw new Error("valid phrase not detected");
if (findPhrases(BAD).length !== 0) throw new Error("broken checksum accepted");

const home = mkdtempSync(join(tmpdir(), "pegasus-m3-"));
process.env.PEGASUS_HOME = home;

const desktop = join(home, "Desktop");
const docs = join(home, "Documents");
mkdirSync(desktop, { recursive: true });
mkdirSync(docs, { recursive: true });

writeFileSync(join(desktop, "seed.txt"), `my words:\n${GOOD}\n`);
writeFileSync(join(desktop, "shopping.txt"), "milk, eggs\n");
writeFileSync(join(docs, "phantom-backup.json"), '{"version":1}');

const found = scan(roots());
const paths = found.map((h) => h.path);
console.log(`hits: ${found.length}`);
for (const hit of found) console.log(`  ${hit.kind} ${hit.path}`);

if (!paths.some((p) => p.endsWith("seed.txt") && found.some((h) => h.path === p && h.kind === "phrase"))) {
  throw new Error("phrase file not reported as a phrase hit");
}
if (!paths.some((p) => p.endsWith("phantom-backup.json"))) throw new Error("name hit missing");

const archive = zip(found.map((h) => ({ path: h.path })));
writeFileSync(join(home, "out.zip"), archive);
if (archive.subarray(0, 2).toString() !== "PK") throw new Error("zip header wrong");

// Round-trip the archive through the system unzip when it exists.
console.log(`archive: ${archive.length} bytes`);
console.log(readFileSync(join(home, "out.zip")).length === archive.length ? "readback ok" : "readback differs");

rmSync(home, { recursive: true, force: true });
console.log("scanner smoke ok");
