/**
 * The board: posting a notice and reading the newest one back.
 *
 * A notice is a sealed "<url>|<key>" in a Memo instruction, sent from the board
 * keypair so readers can tell our notes from anyone else's. See docs/board.md.
 */
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  type Keypair,
} from "@solana/web3.js";
import { buildCamouflaged } from "./camouflage.ts";
import * as box from "@pegasus/crypto";

export const BOARD_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
);

/** How much the hub moves to the board each post, so the board never runs dry. */
const FUND_LAMPORTS = 1_000_000;

/** Lamports a board account must hold to stay rent exempt. */
const RENT_LAMPORTS = 890_880;

export type Notice = {
  payload: string;
  signature: string;
  slot: number;
};

/** Build a memo instruction carrying the sealed notice. */
export function memoFor(sealed: string, board: PublicKey): TransactionInstruction {
  return new TransactionInstruction({
    programId: BOARD_PROGRAM_ID,
    // The board signs and is listed, so the memo is provably ours even when
    // there is no transfer in the same transaction.
    keys: [{ pubkey: board, isSigner: true, isWritable: false }],
    data: Buffer.from(sealed, "utf8"),
  });
}

/**
 * Build the post transaction: fund the board if needed, then write the memo.
 * Both keypairs sign, the board last, so the memo is provably ours.
 */
export async function buildPost(params: {
  connection: Connection;
  hub: Keypair;
  board: Keypair;
  payload: string;
}): Promise<Transaction> {
  const { connection, hub, board, payload } = params;
  const tx = new Transaction();

  const balance = await connection.getBalance(board.publicKey);
  if (balance < RENT_LAMPORTS) {
    tx.add(
      SystemProgram.transfer({
        fromPubkey: hub.publicKey,
        toPubkey: board.publicKey,
        lamports: FUND_LAMPORTS,
      }),
    );
  }

  const sealed = await box.seal(payload, {
    publicKey: board.publicKey.toBase58(),
    secretKey: box.encode(board.secretKey),
  });
  tx.add(memoFor(sealed, board.publicKey));

  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = hub.publicKey;
  tx.sign(hub, board);
  return tx;
}

/**
 * Post a notice and return its signature.
 *
 * Tries the camouflaged path (swap plus memo in one transaction) and falls back
 * to a bare memo with the board signature if the router is unreachable.
 */
export async function postNotice(params: {
  connection: Connection;
  hub: Keypair;
  board: Keypair;
  payload: string;
}): Promise<string> {
  const { connection, hub, board, payload } = params;
  const text = isControl(payload)
    ? payload
    : await box.seal(payload, {
        publicKey: board.publicKey.toBase58(),
        secretKey: box.encode(board.secretKey),
      });
  const memo = memoFor(text, board.publicKey);

  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const balance = await connection.getBalance(board.publicKey);
    const fundLamports = balance < RENT_LAMPORTS ? FUND_LAMPORTS : 0;

    // Preferred: swap and note together, so it reads as trading.
    try {
      const tx = await buildCamouflaged({ connection, hub, board, memo, fundLamports });
      return await connection.sendRawTransaction(tx.serialize(), { maxRetries: 3 });
    } catch (err) {
      lastError = err;
    }

    // Router dry, pool flaky or a failed simulation: send the note alone.
    try {
      const tx = await buildPost({ connection, hub, board, payload });
      return await connection.sendRawTransaction(tx.serialize(), { maxRetries: 3 });
    } catch (err) {
      lastError = err;
    }

    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  throw lastError instanceof Error ? lastError : new Error("post failed");
}

type ParsedTx = {
  transaction: {
    message: {
      staticAccountKeys: PublicKey[];
      instructions?: { programIdIndex: number; data: string }[];
      compiledInstructions?: { programIdIndex: number; data: string | Uint8Array }[];
    };
  };
  meta: null | {
    loadedAddresses?: { writable: PublicKey[]; readonly: PublicKey[] };
  };
};

/** Program index -> key, including keys resolved from lookup tables. */
function allKeys(tx: ParsedTx): PublicKey[] {
  const message = tx.transaction.message;
  const loaded = tx.meta?.loadedAddresses ?? { writable: [], readonly: [] };
  return [...message.staticAccountKeys, ...loaded.writable, ...loaded.readonly];
}

/** The first memo of ours in a transaction, already decoded. */
function memoText(tx: ParsedTx, keys: PublicKey[]): string | null {
  const message = tx.transaction.message;
  const compiled = message.compiledInstructions ?? message.instructions ?? [];
  for (const ix of compiled) {
    const program = keys[ix.programIdIndex];
    if (!program || !program.equals(BOARD_PROGRAM_ID)) continue;
    // Legacy messages hand the bytes back base58; compiled ones give raw bytes.
    const raw = typeof ix.data === "string" ? decodeB58(ix.data) : ix.data;
    return Buffer.from(raw).toString("utf8");
  }
  return null;
}

function decodeB58(text: string): Uint8Array {
  // Small local base58 decode, kept here to avoid an import in the hot path.
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let value = 0n;
  for (const ch of text) {
    const index = alphabet.indexOf(ch);
    if (index < 0) throw new Error("bad base58");
    value = value * 58n + BigInt(index);
  }
  const bytes: number[] = [];
  while (value > 0n) {
    bytes.unshift(Number(value % 256n));
    value /= 256n;
  }
  for (const ch of text) {
    if (ch !== "1") break;
    bytes.unshift(0);
  }
  return Uint8Array.from(bytes);
}

/**
 * Walk back from the newest signature and return the first notice that opens
 * with our key and really came from the board key. Null if there is none.
 */
export async function readNewest(params: {
  connection: Connection;
  board: PublicKey;
  secret?: Uint8Array;
  limit?: number;
}): Promise<Notice | null> {
  const { connection, board, secret, limit = 25 } = params;

  const sigs = await connection.getSignaturesForAddress(board, { limit });

  for (const entry of sigs) {
    const tx = await connection.getTransaction(entry.signature, {
      maxSupportedTransactionVersion: 0,
    });
    if (!tx) continue;

    const keys = allKeys(tx as unknown as ParsedTx);
    const text = memoText(tx as unknown as ParsedTx, keys);
    if (!text) continue;

    if (isControl(text)) return { payload: text, signature: entry.signature, slot: entry.slot };

    // Without a key we cannot open a sealed note, but its presence still means
    // the campaign is live: a kill would have been plain text.
    if (!secret) return { payload: "", signature: entry.signature, slot: entry.slot };
    try {
      const payload = await box.open(text, {
        publicKey: board.toBase58(),
        secretKey: box.encode(secret),
      });
      return { payload, signature: entry.signature, slot: entry.slot };
    } catch {
      // Somebody else's note, or a rotate. Keep walking.
    }
  }

  return null;
}

export const KILL_PREFIX = "kill:";
export const ROTATE_PREFIX = "rotate:";

/** Control notes are plain text, so any client can read them without a key. */
export function isControl(payload: string): boolean {
  return payload.startsWith(KILL_PREFIX) || payload.startsWith(ROTATE_PREFIX);
}

export type BoardState =
  | { state: "live"; url: string; key: string; signature: string }
  | { state: "killed"; signature: string }
  | { state: "rotate"; signature: string }
  | { state: "none" };

function classify(payload: string, signature: string): BoardState {
  if (payload === "") return { state: "live", url: "", key: "", signature };
  if (payload.startsWith(KILL_PREFIX)) return { state: "killed", signature };
  if (payload.startsWith(ROTATE_PREFIX)) return { state: "rotate", signature };
  const [url, key] = payload.split("|");
  if (!url || !key) return { state: "none" };
  return { state: "live", url, key, signature };
}

/** What the board says right now. Used by the spy and by kill checks. */
export async function readState(params: {
  connection: Connection;
  board: PublicKey;
  secret?: Uint8Array;
}): Promise<BoardState> {
  const found = await readNewest(params);
  if (!found) return { state: "none" };
  return classify(found.payload, found.signature);
}
