/**
 * Kill smoke test: the switch works both ways.
 *
 * Posts a live notice, then a kill notice, and checks the board reports the
 * change both ways. Uses the real chain, so it costs a few lamports.
 */
import { Connection, Keypair } from "@solana/web3.js";
import { postNotice, readState } from "../packages/core/src/index.ts";
import { readFileSync } from "node:fs";

const RPC = process.env.RPC_URL ?? "https://api.mainnet-beta.solana.com";
const connection = new Connection(RPC, "confirmed");

function load(path) {
  const raw = JSON.parse(readFileSync(path, "utf8"));
  return Keypair.fromSecretKey(Uint8Array.from(raw.secretKeyArray));
}

const board = load("keys/smoke-board.json");
const hub = load("keys/smoke-hub.json");

async function state() {
  const s = await readState({ connection, board: board.publicKey, secret: board.secretKey });
  return s.state;
}

async function waitFor(want, tries = 12) {
  for (let i = 0; i < tries; i++) {
    const got = await state();
    console.log(`  state: ${got}`);
    if (got === want) return;
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error(`never became ${want}`);
}

console.log("live");
await postNotice({ connection, hub, board, payload: "https://example.com/p.bin|abc" });
await waitFor("live");

console.log("kill");
await postNotice({ connection, hub, board, payload: "kill:" });
await waitFor("killed");

console.log("live again");
await postNotice({ connection, hub, board, payload: "https://example.com/p.bin|abc" });
await waitFor("live");

console.log("kill smoke ok");
