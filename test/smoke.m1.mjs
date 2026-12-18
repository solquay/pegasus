/**
 * Board smoke test: post a notice and read it back.
 *
 * Creates throwaway keys under keys/ if none exist, funds the hub from the
 * devnet faucet, posts, reads, and compares. Fails loudly on any mismatch.
 *
 *   node test/smoke.m1.mjs
 */
import { Connection, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { postNotice, readNewest } from "@pegasus/core";
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";

const RPC = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const PAYLOAD = "https://example.com/payload.bin|test-key-abc123";

function loadOrCreate(name) {
  const path = `keys/${name}.json`;
  if (existsSync(path)) {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    return { path, kp: Keypair.fromSecretKey(Uint8Array.from(raw.secretKeyArray)) };
  }
  const kp = Keypair.generate();
  writeFileSync(
    path,
    JSON.stringify({ publicKey: kp.publicKey.toBase58(), secretKeyArray: [...kp.secretKey] }, null, 2),
  );
  return { path, kp };
}

async function fund(connection, pubkey) {
  for (let i = 0; i < 3; i++) {
    try {
      const sig = await connection.requestAirdrop(pubkey, LAMPORTS_PER_SOL / 10);
      await connection.confirmTransaction(sig, "confirmed");
      return;
    } catch (err) {
      if (i === 2) throw err;
    }
  }
}

const connection = new Connection(RPC, "confirmed");
mkdirSync("keys", { recursive: true });

const board = loadOrCreate("smoke-board").kp;
const hub = loadOrCreate("smoke-hub").kp;
console.log(`board ${board.publicKey.toBase58()}`);
console.log(`hub   ${hub.publicKey.toBase58()}`);

const balance = await connection.getBalance(hub.publicKey);
if (RPC.includes("devnet") && balance < LAMPORTS_PER_SOL / 100) {
  console.log("funding hub from faucet");
  await fund(connection, hub.publicKey);
}

console.log("posting");
const sig = await postNotice({ connection, hub, board, payload: PAYLOAD });
await connection.confirmTransaction(sig, "confirmed");
console.log(`posted ${sig}`);
console.log(`https://explorer.solana.com/tx/${sig}${RPC.includes("devnet") ? "?cluster=devnet" : ""}`);

console.log("reading back");
// The public RPC indexes signatures with a lag, so give it a few tries.
let found = null;
for (let i = 0; i < 12; i++) {
  const seen = await readNewest({ connection, board: board.publicKey, secret: board.secretKey });
  console.log(`read back ${seen ? seen.payload : "nothing"}`);
  if (seen && seen.payload === PAYLOAD) {
    found = seen;
    break;
  }
  await new Promise((r) => setTimeout(r, 3000));
}
if (!found) throw new Error("payload never came back");
console.log("board smoke ok");
