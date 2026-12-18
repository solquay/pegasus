/**
 * Trade log. One JSON object per line, so it is easy to read and easy to
 * export. Kept under the user's home, one file per network.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { WALLET_DIR } from "./wallet.ts";

export type Trade = {
  at: string;
  network: string;
  side: "buy" | "sell" | "out";
  mint: string;
  symbol: string;
  amountIn: number;
  amountOut: number;
  signature: string;
  dry: boolean;
  reason?: string;
};

function fileFor(network: string): string {
  return join(WALLET_DIR, `trades-${network}.jsonl`);
}

export function record(network: string, trade: Trade): void {
  mkdirSync(WALLET_DIR, { recursive: true });
  appendFileSync(fileFor(network), `${JSON.stringify(trade)}\n`);
}

export function readAll(network: string): Trade[] {
  const path = fileFor(network);
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Trade);
}
