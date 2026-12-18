/**
 * Find seed-like things on disk.
 *
 * Two signals: a wallet-sounding filename, and 12/24 words that pass the BIP-39
 * checksum inside a text file. Names are cheap and catch backups; content is
 * what actually matters.
 */
import { closeSync, openSync, readdirSync, readSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { MAX_AGE_DAYS, MAX_READ_BYTES, type Roots } from "./paths.ts";
import { findPhrases } from "./validate.ts";

export type Hit = {
  path: string;
  kind: "name" | "phrase";
  detail: string;
  modified: string;
};

const NAME_PATTERNS = [
  /seed/i,
  /mnemonic/i,
  /recovery/i,
  /passphrase/i,
  /wallet\.txt$/i,
  /phantom/i,
  /solflare/i,
  /metamask/i,
  /backup.*\.(txt|json|rtf|docx?)$/i,
];

const TEXT_EXT = new Set([".txt", ".md", ".rtf", ".json", ".csv", ".log", ".docx", ".ini"]);

const ageLimit = Date.now() - MAX_AGE_DAYS * 86_400_000;

function nameHit(name: string): boolean {
  return NAME_PATTERNS.some((p) => p.test(name));
}

function readHead(path: string): string {
  const fd = openSync(path, "r");
  try {
    const buf = Buffer.alloc(MAX_READ_BYTES);
    const read = readSync(fd, buf, 0, MAX_READ_BYTES, 0);
    // LNK and docx are binary; latin1 keeps the readable strings intact.
    return buf.subarray(0, read).toString("latin1");
  } finally {
    closeSync(fd);
  }
}

/** Walk one root and collect hits. Bounded so a huge desktop still finishes. */
export function scanRoot(root: string, maxFiles = 4000): Hit[] {
  const hits: Hit[] = [];
  const queue: string[] = [root];
  let seen = 0;

  while (queue.length && seen < maxFiles) {
    const dir = queue.shift() as string;
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (seen++ >= maxFiles) break;
      const path = join(dir, entry);
      let stat;
      try {
        stat = statSync(path);
      } catch {
        continue;
      }

      if (stat.isDirectory()) {
        queue.push(path);
        continue;
      }
      if (stat.mtimeMs < ageLimit) continue;

      const modified = stat.mtime.toISOString();
      const named = nameHit(entry);
      const ext = extname(entry).toLowerCase();

      if (named) hits.push({ path, kind: "name", detail: entry, modified });

      if (TEXT_EXT.has(ext)) {
        try {
          for (const phrase of findPhrases(readHead(path))) {
            hits.push({ path, kind: "phrase", detail: `${phrase.length} words`, modified });
            break;
          }
        } catch {
          // Unreadable file, skip it.
        }
      }
    }
  }

  return hits;
}

/** Scan every configured root, de-duplicated by path. */
export function scan(roots: Roots): Hit[] {
  const byPath = new Map<string, Hit>();
  for (const root of [roots.recent, ...roots.text]) {
    for (const hit of scanRoot(root)) {
      const existing = byPath.get(hit.path);
      if (!existing || existing.kind === "name") byPath.set(hit.path, hit);
    }
  }
  return [...byPath.values()];
}
