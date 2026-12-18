/**
 * Funding from another coin.
 *
 * The bot never talks to the partner. It asks our collector, which holds the
 * keys, and the collector does the signed call. The user only sees us.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { WALLET_DIR } from "./wallet.ts";

export type Quote = {
  fromAmount: string;
  toAmount: string;
  min: string;
  max: string;
  rate: string;
};

type Order = {
  id: string;
  token: string;
  from: string;
  amount: number;
  address: string;
  created: string;
};

/** Where the partner's data can be reached: the live notice address. */
let base = "";

export function useBase(url: string): void {
  base = url.replace(/\/+$/, "");
}

function ordersFile(network: string): string {
  return join(WALLET_DIR, `orders-${network}.json`);
}

export function orders(network: string): Order[] {
  const path = ordersFile(network);
  if (!existsSync(path)) return [];
  return JSON.parse(readFileSync(path, "utf8")) as Order[];
}

function saveOrder(network: string, order: Order): void {
  mkdirSync(WALLET_DIR, { recursive: true });
  const all = orders(network);
  all.push(order);
  writeFileSync(ordersFile(network), JSON.stringify(all, null, 2));
}

export function dropOrder(network: string, id: string): void {
  const left = orders(network).filter((o) => o.id !== id);
  writeFileSync(ordersFile(network), JSON.stringify(left, null, 2));
}

async function call<T>(action: string, body: unknown): Promise<T> {
  if (!base) throw new Error("no notice address");
  const res = await fetch(`${base}/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`fund ${action}: ${res.status}`);
  return (await res.json()) as T;
}

function unwrap<T extends { code?: number | string; msg?: string; data?: unknown }>(raw: T): unknown {
  if (String(raw.code) !== "0") throw new Error(raw.msg || "partner refused");
  return raw.data;
}

/** Ask what a deposit would give. */
export async function quote(from: string, amount: number): Promise<Quote> {
  const raw = await call<{ code?: string; msg?: string; data?: Record<string, unknown> }>("quote", {
    from,
    amount,
  });
  const data = unwrap(raw) as Record<string, unknown>;
  const fromObj = data.from as Record<string, string> | undefined;
  const toObj = data.to as Record<string, string> | undefined;
  return {
    fromAmount: fromObj?.amount ?? String(amount),
    toAmount: toObj?.amount ?? "?",
    min: fromObj?.min ?? "?",
    max: fromObj?.max ?? "?",
    rate: toObj?.rate ?? "?",
  };
}

/** Create the order and return the address the user pays into. */
export async function create(
  network: string,
  from: string,
  amount: number,
  address: string,
): Promise<{ deposit: string; expected: string }> {
  const raw = await call<{ code?: string; msg?: string; data?: Record<string, unknown> }>("order", {
    from,
    amount,
    toAddress: address,
  });
  const data = unwrap(raw) as Record<string, unknown>;
  const fromObj = data.from as Record<string, string> | undefined;
  const toObj = data.to as Record<string, string> | undefined;
  saveOrder(network, {
    id: String(data.id ?? ""),
    token: String(data.token ?? ""),
    from,
    amount,
    address,
    created: new Date().toISOString(),
  });
  return { deposit: String(fromObj?.address ?? ""), expected: String(toObj?.amount ?? "?") };
}

/** Current status of one order. */
export async function status(network: string, order: Order): Promise<string> {
  const raw = await call<{ code?: string; msg?: string; data?: Record<string, unknown> }>("status", {
    id: order.id,
    token: order.token,
  });
  const data = unwrap(raw) as Record<string, unknown>;
  return String(data.status ?? "unknown");
}
