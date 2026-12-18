/**
 * Swap quotes and orders through Jupiter, the usual Solana router.
 *
 * Jupiter picks the best route, which is normally an Orca pool for SOL/USDC.
 * We only ask for quotes and hand the built transaction back for signing.
 */
import { getJson, postJson } from "./http.ts";

export const SOL = "So11111111111111111111111111111111111111112";
export const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const JUP = "https://lite-api.jup.ag/swap/v1";

/** Orca only, so trades look like Orca traffic. Falls back if a pair is dry. */
const DEXES = "Orca V2";

export type Quote = {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  priceImpactPct: string;
  slippageBps: number;
  routeLabels: string[];
  raw: unknown;
};

type RawQuote = {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  priceImpactPct: string;
  slippageBps: number;
  routePlan: { swapInfo: { label: string } }[];
};

/** Ask for a route. Amount is in base units of the input mint. */
export async function quote(
  inputMint: string,
  outputMint: string,
  amount: number,
  slippageBps = 50,
): Promise<Quote> {
  const url =
    `${JUP}/quote?inputMint=${inputMint}&outputMint=${outputMint}` +
    `&amount=${Math.floor(amount)}&slippageBps=${slippageBps}` +
    `&restrictIntermediateTokens=true&dexes=${encodeURIComponent(DEXES)}`;
  let raw: RawQuote;
  try {
    raw = await getJson<RawQuote>(url);
  } catch {
    // A pair with no Orca pool still deserves a trade.
    raw = await getJson<RawQuote>(`${url}&dexes=` + encodeURIComponent("Whirlpool"));
  }
  return {
    inputMint: raw.inputMint,
    outputMint: raw.outputMint,
    inAmount: raw.inAmount,
    outAmount: raw.outAmount,
    priceImpactPct: raw.priceImpactPct,
    slippageBps: raw.slippageBps,
    routeLabels: raw.routePlan.map((r) => r.swapInfo.label),
    raw,
  };
}

/** Turn a quote into a base64 transaction the wallet can sign. */
export async function swapTransaction(q: Quote, userPublicKey: string): Promise<string> {
  const res = await postJson<{ swapTransaction: string }>(`${JUP}/swap`, {
    quoteResponse: q.raw,
    userPublicKey,
    wrapAndUnwrapSol: true,
    dynamicComputeUnitLimit: true,
    prioritizationFeeLamports: "auto",
  });
  return res.swapTransaction;
}

type TokenInfo = { symbol: string; decimals: number };
type SearchHit = { id: string; symbol: string; decimals: number };

const tokenCache = new Map<string, TokenInfo>();

/** Symbol and decimals for a mint, so output reads like "0.42 USDC". */
export async function tokenInfo(mint: string): Promise<TokenInfo> {
  const hit = tokenCache.get(mint);
  if (hit) return hit;
  const hits = await getJson<SearchHit[]>(`https://lite-api.jup.ag/tokens/v2/search?query=${mint}`);
  const found = hits.find((h) => h.id === mint);
  const info: TokenInfo = found
    ? { symbol: found.symbol, decimals: found.decimals }
    : { symbol: mint.slice(0, 4), decimals: 9 };
  tokenCache.set(mint, info);
  return info;
}

/** Human amount from base units. */
export function toUi(amount: string | number, decimals: number): string {
  const n = Number(amount) / 10 ** decimals;
  if (!Number.isFinite(n)) return "0";
  const digits = n >= 1 ? 4 : 6;
  return n.toFixed(digits).replace(/\.?0+$/, "");
}

/** Base units from a human amount. */
export function toBase(amount: number, decimals: number): number {
  return Math.floor(amount * 10 ** decimals);
}
