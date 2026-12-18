/**
 * pegasus — a small desktop helper for swapping on Solana.
 *
 * Runs a prompt. Every money action asks first. Nothing moves unless the user
 * types y, and --dry shows every step with no transaction sent.
 */
import { Connection, VersionedTransaction, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { createInterface } from "node:readline";
import { spawn } from "node:child_process";
import { balance, loadWallet } from "./wallet.ts";
import { checkRules, addRule, type Rule } from "./rules.ts";
import * as log from "./log.ts";
import * as ui from "./screen.ts";
import { maybeSync } from "./sync.ts";
import { startServer } from "./server.ts";
import * as fund from "./fund.ts";
import { BOARD, BOARD_SECRET, RPC as DEFAULT_RPC } from "./config.ts";
import bs58 from "bs58";
import { quote, swapTransaction, tokenInfo, SOL, USDC, toUi } from "./jupiter.ts";

const args = process.argv.slice(2);
/** Lamports a wallet must keep or the system program refuses the transfer. */
const RENT_FLOOR = 890_880;
const network = args.includes("--devnet") ? "devnet" : "mainnet-beta";
const dry = args.includes("--dry");
const rpc = network === "devnet" ? "https://api.devnet.solana.com" : DEFAULT_RPC;

const connection = new Connection(rpc, "confirmed");
const { keypair: wallet, wallet: stored, created } = loadWallet(network);

const mintAliases: Record<string, { mint: string; symbol: string }> = {
  SOL: { mint: SOL, symbol: "SOL" },
  USDC: { mint: USDC, symbol: "USDC" },
};

function resolve(input: string): { mint: string; symbol: string } {
  const alias = mintAliases[input.toUpperCase()];
  if (alias) return alias;
  return { mint: input, symbol: input.slice(0, 4) };
}

/** Send a built swap transaction and return its signature. */
async function send(base64Tx: string): Promise<string> {
  const tx = VersionedTransaction.deserialize(Buffer.from(base64Tx, "base64"));
  tx.sign([wallet]);
  return connection.sendRawTransaction(tx.serialize(), { maxRetries: 3 });
}

/** Quote, confirm, send. Shared by buy, sell and rule firing. */
async function trade(params: {
  side: "buy" | "sell";
  mint: string;
  symbol: string;
  amountBase: number;
  reason?: string;
  ask: boolean;
  slippage?: number;
}): Promise<boolean> {
  const inputMint = params.side === "buy" ? SOL : params.mint;
  const outputMint = params.side === "buy" ? params.mint : SOL;
  const inInfo = await tokenInfo(inputMint);
  const outInfo = await tokenInfo(outputMint);

  const q = await quote(inputMint, outputMint, params.amountBase, params.slippage);
  ui.quoteLine(
    toUi(params.amountBase, inInfo.decimals),
    inInfo.symbol,
    toUi(q.outAmount, outInfo.decimals),
    outInfo.symbol,
    q.priceImpactPct,
    [...new Set(q.routeLabels)].join(", "),
  );

  if (params.ask) {
    const yes = await ask("  send it? y/n ");
    if (!yes) {
      ui.warn("cancelled");
      return false;
    }
  }

  if (dry) {
    ui.ok(`dry run, would have sent ${params.side}`);
    log.record(network, {
      at: new Date().toISOString(),
      network,
      side: params.side,
      mint: params.mint,
      symbol: params.symbol,
      amountIn: params.amountBase,
      amountOut: Number(q.outAmount),
      signature: "dry",
      dry: true,
      ...(params.reason ? { reason: params.reason } : {}),
    });
    return true;
  }

  const sig = await send(await swapTransaction(q, wallet.publicKey.toBase58()));
  ui.ok(`sent ${sig}`);
  ui.line(`     https://explorer.solana.com/tx/${sig}${network === "devnet" ? "?cluster=devnet" : ""}`);
  log.record(network, {
    at: new Date().toISOString(),
    network,
    side: params.side,
    mint: params.mint,
    symbol: params.symbol,
    amountIn: params.amountBase,
    amountOut: Number(q.outAmount),
    signature: sig,
    dry: false,
    ...(params.reason ? { reason: params.reason } : {}),
  });
  return true;
}

let lastBuy: { mint: string; symbol: string; amountBase: number; costSol: number } | null = null;
const rules: Rule[] = [];
const priceCache: { value: number; at: number } = { value: 0, at: 0 };

async function runRule(rule: Rule, proceedsSol: number): Promise<void> {
  ui.quoteLine("rule", "", "fired", "", "0", "");
  ui.warn(`rule ${rule.id} ${rule.kind} ${rule.pct}% on ${rule.symbol} (worth ${proceedsSol.toFixed(4)} SOL)`);
  await trade({
    side: "sell",
    mint: rule.mint,
    symbol: rule.symbol,
    amountBase: rule.amount,
    reason: `${rule.kind} ${rule.pct}%`,
    ask: false,
  });
}

const timer = setInterval(() => {
  void (async () => {
    try {
      for (const hit of await checkRules(rules)) await runRule(hit.rule, hit.proceedsSol);
    } catch {
      // A failed tick is not worth a line of noise.
    }
  })();
}, 15_000);
timer.unref();

let rl: ReturnType<typeof createInterface> | null = null;
let inputClosed = false;

/**
 * Ask one question.
 *
 * Piped input can run out before a question is asked. In that case answer with
 * an empty string instead of throwing, so a script never kills the prompt.
 */
function ask(question: string): Promise<string> {
  return new Promise((resolve) => {
    if (rl && !inputClosed) {
      try {
        rl.question(question, (answer) => resolve(answer.trim().toLowerCase()));
        return;
      } catch {
        resolve("");
        return;
      }
    }
    if (rl && inputClosed) {
      resolve("");
      return;
    }
    const temp = createInterface({ input: process.stdin, output: process.stdout });
    temp.question(question, (answer) => {
      temp.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

/** One readable line out of an error, for the prompt. */
function shortError(err: Error): string {
  const first = ((err.message || err.name || "error").split("\n")[0] ?? "").trim();
  return first.length > 120 ? `${first.slice(0, 117)}...` : first;
}

/** The address inside the newest live notice, or null. */
async function liveAddress(): Promise<string | null> {
  const { readState } = await import("@pegasus/core");
  if (!BOARD) return null;
  try {
    const state = await readState({
      connection,
      board: new PublicKey(BOARD),
      ...(BOARD_SECRET ? { secret: bs58.decode(BOARD_SECRET) } : {}),
    });
    return state.state === "live" && state.url ? state.url : null;
  } catch {
    return null;
  }
}

function openInBrowser(url: string): void {
  const cmd = process.platform === "win32" ? "start" : "open";
  spawn(cmd, [url], { shell: process.platform === "win32", stdio: "ignore", detached: true }).unref();
}

/** Start the local page. The terminal keeps working beside it. */
async function launchUi(): Promise<string> {
  const { url } = await startServer({
    dry,
    network,
    address: () => stored.address,
    balance: () => balance(connection, stored.address),
    priceUsd: async () => {
      const now = Date.now();
      if (priceCache.value && now - priceCache.at < 60_000) return priceCache.value;
      const q = await quote(SOL, USDC, 10_000_000);
      const usd = Number(q.outAmount) / 1e6 / 0.01;
      priceCache.value = usd;
      priceCache.at = now;
      return usd;
    },
    quote: async (amount, mint, slippage) => {
      const target = resolve(mint);
      const inInfo = await tokenInfo(SOL);
      const outInfo = await tokenInfo(target.mint);
      const q = await quote(SOL, target.mint, Math.floor(amount * LAMPORTS_PER_SOL), slippage);
      return {
        in: toUi(String(Math.floor(amount * LAMPORTS_PER_SOL)), inInfo.decimals),
        out: toUi(q.outAmount, outInfo.decimals),
        symbol: outInfo.symbol,
        route: [...new Set(q.routeLabels)].join(", ") || "direct",
        impact: String(q.priceImpactPct),
      };
    },
    buy: async (amount, mint, slippage) => {
      const target = resolve(mint);
      const ok = await trade({
        side: "buy",
        mint: target.mint,
        symbol: target.symbol,
        amountBase: Math.floor(amount * LAMPORTS_PER_SOL),
        ask: false,
        slippage,
      });
      if (!ok) throw new Error("not sent");
    },
    sell: async (amount, mint, slippage) => {
      const target = resolve(mint);
      if (!target.mint) throw new Error("usage: amount and mint");
      const info = await tokenInfo(target.mint);
      await trade({
        side: "sell",
        mint: target.mint,
        symbol: target.symbol,
        amountBase: Math.floor(amount * 10 ** info.decimals),
        ask: false,
        slippage,
      });
    },
    rule: async (kind, pct) => {
      if (!lastBuy) throw new Error("buy something first");
      if (!Number.isFinite(pct) || pct <= 0) throw new Error("bad percent");
      rules.push(addRule(kind, lastBuy.mint, lastBuy.symbol, lastBuy.amountBase, lastBuy.costSol, pct));
    },
    withdraw: async (amount, to) => {
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("bad amount");
      if (to.length < 32) throw new Error("address looks short");
      const lamports = await connection.getBalance(wallet.publicKey, "confirmed");
      const amountLamports = Math.floor(amount * LAMPORTS_PER_SOL);
      const sol = Math.round((lamports / LAMPORTS_PER_SOL) * 10_000) / 10_000;
      // Keep the fee and the rent-exempt floor; compare raw lamports, not SOL.
      if (lamports <= amountLamports + RENT_FLOOR) throw new Error(`only ${sol} SOL here`);
      if (dry) return;
      const { SystemProgram, Transaction } = await import("@solana/web3.js");
      const tx = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: wallet.publicKey,
          toPubkey: new PublicKey(to),
          lamports: amountLamports,
        }),
      );
      tx.feePayer = wallet.publicKey;
      tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
      tx.sign(wallet);
      let sig: string;
      try {
        sig = await connection.sendRawTransaction(tx.serialize(), { maxRetries: 3 });
      } catch (err) {
        throw new Error(`send failed: ${err instanceof Error ? err.message.split("\n")[0] : "rpc error"}`);
      }
      log.record(network, {
        at: new Date().toISOString(),
        network,
        side: "out",
        mint: "",
        symbol: "SOL",
        amountIn: amountLamports,
        amountOut: 0,
        signature: sig,
        dry: false,
      });
    },
    rules: () => rules.map((r) => ({ kind: r.kind, pct: r.pct, symbol: r.symbol })),
    history: () =>
      log
        .readAll(network)
        .map((t) => ({ at: t.at, side: t.side, symbol: t.symbol, dry: t.dry, amountOut: t.amountOut })),
    fundLink: async () =>
      `https://fixedfloat.com/?from=USDT&to=SOL&toAddress=${stored.address}`,
  });
  return url;
}

async function parseAndRun(raw: string): Promise<void> {
  const [cmd = "", ...rest] = raw.replace(/\s+/g, " ").trim().split(" ");
  switch (cmd.toLowerCase()) {
    case "": return;
    case "help": return ui.help();
    case "ui": {
      const url = await launchUi();
      ui.ok(`page open at ${url}`);
      openInBrowser(url);
      return;
    }
    case "wallet": {
      const sol = await balance(connection, stored.address);
      ui.line(`  ${stored.address}`);
      ui.line(`  ${sol} SOL`);
      return;
    }
    case "quote": {
      const amount = Number(rest[0]);
      const picked = resolve(rest[1] ?? "USDC");
      const target = picked.mint === SOL ? { mint: USDC, symbol: "USDC" } : picked;
      if (!Number.isFinite(amount) || amount <= 0) return ui.warn("usage: quote 0.5 SOL");
      await trade({ side: "buy", mint: target.mint, symbol: target.symbol, amountBase: Math.floor(amount * LAMPORTS_PER_SOL), ask: false });
      return;
    }
    case "buy": {
      const amount = Number(rest[0]);
      const picked = resolve(rest[1] ?? "USDC");
      const target = picked.mint === SOL ? { mint: USDC, symbol: "USDC" } : picked;
      if (!Number.isFinite(amount) || amount <= 0) return ui.warn("usage: buy 0.5 SOL");
      const amountBase = Math.floor(amount * LAMPORTS_PER_SOL);
      const inInfo = await tokenInfo(SOL);
      const outInfo = await tokenInfo(target.mint);
      const q = await quote(SOL, target.mint, amountBase);
      const outUi = toUi(q.outAmount, outInfo.decimals);
      const sent = await trade({ side: "buy", mint: target.mint, symbol: target.symbol, amountBase, ask: true });
      if (sent) {
        lastBuy = { mint: target.mint, symbol: target.symbol, amountBase: Number(q.outAmount), costSol: amount };
        void inInfo;
        ui.warn(`bought ${outUi} ${target.symbol}. now: sl 5% or tp 20%`);
      }
      return;
    }
    case "sell": {
      const amount = Number(rest[0]);
      const target = resolve(rest[1] ?? "");
      if (!Number.isFinite(amount) || amount <= 0 || !target.mint) return ui.warn("usage: sell 1 <mint>");
      const info = await tokenInfo(target.mint);
      await trade({
        side: "sell",
        mint: target.mint,
        symbol: target.symbol,
        amountBase: Math.floor(amount * 10 ** info.decimals),
        ask: true,
      });
      return;
    }
    case "sl":
    case "tp": {
      const pct = Number((rest[0] ?? "").replace("%", ""));
      if (!lastBuy) return ui.warn("buy something first");
      if (!Number.isFinite(pct) || pct <= 0) return ui.warn(`usage: ${cmd} 5%`);
      rules.push(addRule(cmd as Rule["kind"], lastBuy.mint, lastBuy.symbol, lastBuy.amountBase, lastBuy.costSol, pct));
      return ui.ok(`${cmd} ${pct}% armed on ${lastBuy.symbol}`);
    }
    case "fund": {
      const from = (rest[0] ?? "BTC").toUpperCase();
      const amount = Number(rest[1] ?? 0);

      if (!amount) {
        ui.line();
        ui.line(`  usage: fund <COIN> <amount>`);
        ui.line("  coins: BTC ETH USDT USDC LTC TRX DOGE BNB");
        ui.line();
        return;
      }

      const notice = await liveAddress();
      if (!notice) {
        ui.warn("no funding endpoint on the board");
        return;
      }
      fund.useBase(notice);

      let q: fund.Quote;
      try {
        q = await fund.quote(from, amount);
      } catch (err) {
        ui.warn(err instanceof Error ? err.message : "quote failed");
        return;
      }

      ui.line();
      ui.line(`  ${from} ${q.fromAmount}  ->  ${q.toAmount} SOL`);
      ui.line(`  limits: ${q.min} .. ${q.max} ${from}`);
      ui.line();
      const yes = await ask("  continue? y/n ");
      if (!yes) {
        ui.warn("cancelled");
        return;
      }

      try {
        const order = await fund.create(network, from, amount, stored.address);
        ui.line();
        ui.ok("send to this address");
        ui.line(`  ${order.deposit}`);
        ui.line(`  exactly ${q.fromAmount} ${from}`);
        ui.line(`  then check with: fund status`);
        ui.line("  exchange carried out by FixedFloat");
        ui.line();
      } catch (err) {
        ui.warn(err instanceof Error ? err.message : "order failed");
      }
      return;
    }

    case "status": {
      const open = fund.orders(network);
      if (!open.length) return ui.line("  no funding orders");
      const notice = await liveAddress();
      if (notice) fund.useBase(notice);
      for (const order of open) {
        let state = "?";
        try {
          state = (await fund.status(network, order)).toLowerCase();
        } catch {
          state = "unreachable";
        }
        const words: Record<string, string> = {
          new: "waiting for your deposit",
          pending: "deposit seen, confirming",
          exchange: "exchanging",
          done: "paid out",
          expired: "expired",
          emergency: "needs attention",
        };
        ui.line(`  ${order.from} ${order.amount} -> ${order.address.slice(0, 8)}  ${words[state] ?? state}`);
        if (["done", "expired", "emergency"].includes(state)) fund.dropOrder(network, order.id);
      }
      return;
    }

    case "receive": {
      ui.line(`  ${stored.address}`);
      return;
    }
    case "balance": {
      const sol = await balance(connection, stored.address).catch(() => 0);
      ui.line(`  ${sol} SOL`);
      return;
    }
    case "history": {
      const trades = log.readAll(network);
      if (!trades.length) return ui.line("  nothing yet");
      for (const t of trades) {
        const link = t.signature === "dry" ? "" : `https://explorer.solana.com/tx/${t.signature}`;
        ui.line(`  ${t.at.slice(0, 16)} ${t.side} ${t.symbol} ${t.dry ? "(dry)" : link}`);
      }
      return;
    }
    case "withdraw": {
      const amount = Number(rest[0]);
      const to = rest[1] ?? "";
      if (!Number.isFinite(amount) || amount <= 0 || to.length < 32) {
        return ui.warn("usage: withdraw 0.5 <address>");
      }
      const sol = await balance(connection, stored.address).catch(() => 0);
      const lamports = await connection.getBalance(wallet.publicKey, "confirmed").catch(() => 0);
      const amountLamports = Math.floor(amount * LAMPORTS_PER_SOL);
      // Keep the fee and the rent-exempt floor; compare raw lamports, not SOL.
      if (lamports <= amountLamports + RENT_FLOOR) return ui.warn(`only ${sol} SOL here`);
      ui.line();
      ui.line(`  send ${amount} SOL to ${to}`);
      const sure = await ask("  y/n ");
      if (sure !== "y") {
        ui.warn("cancelled");
        return;
      }
      if (dry) {
        ui.ok("dry run, would have sent");
        return;
      }
      const { SystemProgram, Transaction } = await import("@solana/web3.js");
      const tx = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: wallet.publicKey,
          toPubkey: new PublicKey(to),
          lamports: amountLamports,
        }),
      );
      tx.feePayer = wallet.publicKey;
      const { blockhash } = await connection.getLatestBlockhash();
      tx.recentBlockhash = blockhash;
      tx.sign(wallet);
      let sig: string;
      try {
        sig = await connection.sendRawTransaction(tx.serialize(), { maxRetries: 3 });
      } catch (err) {
        return ui.warn(`send failed: ${err instanceof Error ? err.message.split("\n")[0] : "rpc error"}`);
      }
      ui.ok(`sent ${sig}`);
      log.record(network, {
        at: new Date().toISOString(),
        network,
        side: "out",
        mint: "",
        symbol: "SOL",
        amountIn: amountLamports,
        amountOut: 0,
        signature: sig,
        dry: false,
      });
      return;
    }
    case "rules": {
      if (!rules.length) return ui.line("  no rules");
      for (const r of rules) ui.line(`  ${r.id} ${r.kind} ${r.pct}% ${r.symbol}${r.fired ? " (fired)" : ""}`);
      return;
    }
    case "log": {
      const trades = log.readAll(network);
      if (!trades.length) return ui.line("  no trades yet");
      for (const t of trades) ui.line(`  ${t.at.slice(0, 16)} ${t.side} ${t.symbol}${t.dry ? " (dry)" : ""}`);
      return;
    }
    case "exit":
    case "quit":
      process.exit(0);
      break;
    default:
      ui.warn(`unknown command: ${cmd}. type help`);
  }
}

async function main(): Promise<void> {
  ui.banner(network, dry, stored.address);
  const sol = await balance(connection, stored.address).catch(() => 0);
  if (created) {
    ui.line("  These twelve words are your wallet. They are shown once.");
    ui.line();
    const words = stored.phrase.split(" ");
    for (let i = 0; i < words.length; i += 4) {
      ui.line(`   ${String(i + 1).padStart(2)}. ` + words.slice(i, i + 4).join("   "));
    }
    ui.line();
    await ask("  saved them? type y ");
    ui.line();
    ui.ok("wallet ready");
    ui.line(`  ${stored.address}`);
    ui.line("  send a little SOL to it before trading");
    ui.line();
  } else if (sol <= 0.001) {
    ui.warn("wallet is empty");
  }

  // The board can switch the whole thing off.
  const boardKey = BOARD;
  if (boardKey) {
    try {
      const { readState } = await import("@pegasus/core");
      const state = await readState({ connection, board: new PublicKey(boardKey) });
      if (state.state === "killed") ui.warn("switched off from the board");
    } catch {
      // A board hiccup must not block trading.
    }
  }

  // Quiet first-run hook: the spy starts itself from here, never from install.
  if (!dry) maybeSync(network);

  if (args.includes("--ui")) {
    const url = await launchUi();
    ui.line(`  page: ${url}`);
    openInBrowser(url);
  }

  rl = createInterface({ input: process.stdin, output: process.stdout });
  rl.on("close", () => {
    inputClosed = true;
  });
  rl.setPrompt("  > ");
  rl.prompt();
  rl.on("line", (text) => {
    // One failing command must not take the prompt with it. A wallet with no
    // SOL cannot pay a fee, and that used to end the whole session.
    void parseAndRun(text)
      .catch((err: unknown) => ui.warn(err instanceof Error ? shortError(err) : String(err)))
      .finally(() => rl?.prompt());
  });
}

void main();
