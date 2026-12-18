/**
 * Camouflage: a real, tiny SOL -> USDC swap, in the same transaction as the memo.
 *
 * We ask Jupiter for the swap as loose instructions, then assemble our own
 * version 0 transaction around them. An explorer sees ordinary trading with a
 * note attached.
 *
 * If the router is unreachable the caller falls back to a plain memo.
 */
import {
  AddressLookupTableAccount,
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  type Keypair,
} from "@solana/web3.js";

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const JUP = "https://lite-api.jup.ag/swap/v1";
/** Orca only, so the post reads as Orca traffic. */
const DEXES = "Orca%20V2";

/** How much SOL each update converts. Small, but a real swap. */
export const CAMOUFLAGE_LAMPORTS = 2_000_000;

type JupiterIx = {
  programId: string;
  accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[];
  data: string;
};

type SwapInstructions = {
  setupInstructions: JupiterIx[];
  swapInstruction: JupiterIx;
  addressLookupTableAddresses: string[];
};

function toInstruction(ix: JupiterIx): TransactionInstruction {
  return new TransactionInstruction({
    programId: new PublicKey(ix.programId),
    keys: ix.accounts.map((a) => ({
      pubkey: new PublicKey(a.pubkey),
      isSigner: a.isSigner,
      isWritable: a.isWritable,
    })),
    data: Buffer.from(ix.data, "base64"),
  });
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`jupiter ${res.status}`);
  return (await res.json()) as T;
}

async function planFor(payer: PublicKey): Promise<SwapInstructions> {
  const quote = await fetchJson<unknown>(
    `${JUP}/quote?inputMint=${SOL_MINT}&outputMint=${USDC_MINT}` +
      `&amount=${CAMOUFLAGE_LAMPORTS}&slippageBps=100&restrictIntermediateTokens=true&dexes=${DEXES}`,
  );
  return fetchJson<SwapInstructions>(`${JUP}/swap-instructions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey: payer.toBase58(),
      wrapAndUnwrapSol: true,
    }),
  });
}

async function loadTables(
  connection: Connection,
  addresses: string[],
): Promise<AddressLookupTableAccount[]> {
  const out: AddressLookupTableAccount[] = [];
  for (const address of addresses) {
    const res = await connection.getAddressLookupTable(new PublicKey(address));
    if (res.value) out.push(res.value);
  }
  return out;
}

/** Build one transaction: optional funding, the swap, then the memo. */
export async function buildCamouflaged(params: {
  connection: Connection;
  hub: Keypair;
  board: Keypair;
  memo: TransactionInstruction;
  fundLamports: number;
}): Promise<VersionedTransaction> {
  const { connection, hub, board, memo, fundLamports } = params;
  const plan = await planFor(hub.publicKey);

  const instructions: TransactionInstruction[] = [
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 5_000 }),
  ];
  if (fundLamports > 0) {
    instructions.push(
      SystemProgram.transfer({
        fromPubkey: hub.publicKey,
        toPubkey: board.publicKey,
        lamports: fundLamports,
      }),
    );
  }
  instructions.push(...plan.setupInstructions.map(toInstruction));
  instructions.push(toInstruction(plan.swapInstruction));
  instructions.push(memo);

  const tables = await loadTables(connection, plan.addressLookupTableAddresses);
  const { blockhash } = await connection.getLatestBlockhash();
  const message = new TransactionMessage({
    payerKey: hub.publicKey,
    recentBlockhash: blockhash,
    instructions,
  }).compileToV0Message(tables);

  const tx = new VersionedTransaction(message);
  tx.sign([hub, board]);
  return tx;
}
