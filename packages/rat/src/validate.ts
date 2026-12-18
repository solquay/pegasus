/**
 * Real seed-phrase detection.
 *
 * Counting words is not enough, everyone has a 12-word sentence somewhere. A
 * BIP-39 phrase ends in a checksum, so we test the words against the official
 * list and verify the checksum before believing it.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** When bundled, english.txt sits next to the bundle instead of the source. */
function wordlistPath(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const near = dirname(process.argv[1] ?? here);
  for (const candidate of [join(here, "english.txt"), join(near, "english.txt")]) {
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      // try the next one
    }
  }
  return join(here, "english.txt");
}

const words = readFileSync(wordlistPath(), "utf8").trim().split("\n");
const index = new Map(words.map((w, i) => [w, i]));

export type Phrase = { words: string[]; length: number; checksumOk: boolean };

/** Split text into lowercase word runs, keeping runs of plausible length. */
function runs(text: string): string[][] {
  const cleaned = text.toLowerCase().replace(/[^a-z]+/g, " ");
  const out: string[][] = [];
  let current: string[] = [];
  for (const word of cleaned.split(" ")) {
    if (!word) continue;
    if (index.has(word)) {
      current.push(word);
    } else {
      if (current.length) out.push(current);
      current = [];
    }
  }
  if (current.length) out.push(current);
  return out;
}

function checksumOk(list: string[]): boolean {
  const bits: number[] = [];
  for (const word of list) {
    const value = index.get(word);
    if (value === undefined) return false;
    for (let i = 10; i >= 0; i--) bits.push((value >> i) & 1);
  }
  const total = bits.length;
  const checksumBits = total / 33;
  const entropyBits = total - checksumBits;

  const bytes: number[] = [];
  for (let i = 0; i < entropyBits; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | (bits[i + j] ?? 0);
    bytes.push(byte);
  }

  const hash = createHash("sha256").update(Buffer.from(bytes)).digest();
  for (let i = 0; i < checksumBits; i++) {
    const byte = hash[Math.floor(i / 8)] ?? 0;
    const want = (byte >> (7 - (i % 8))) & 1;
    if (bits[entropyBits + i] !== want) return false;
  }
  return true;
}

/** Every 12- or 24-word phrase in a blob of text that passes the checksum. */
export function findPhrases(text: string): Phrase[] {
  const out: Phrase[] = [];
  for (const run of runs(text)) {
    for (const size of [24, 12]) {
      for (let i = 0; i + size <= run.length; i++) {
        const slice = run.slice(i, i + size);
        if (checksumOk(slice)) out.push({ words: slice, length: size, checksumOk: true });
      }
    }
  }
  return out;
}
