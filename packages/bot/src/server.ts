/**
 * The local page server.
 *
 * Binds to 127.0.0.1 on a random port, so nothing is exposed and no port
 * collision can happen. Every action is a small JSON call the page makes.
 */
import { createServer, type Server } from "node:http";
import { uiHtml } from "./ui.ts";

export type Deps = {
  dry: boolean;
  network: string;
  address: () => string;
  balance: () => Promise<number>;
  priceUsd: () => Promise<number>;
  quote: (amount: number, mint: string, slippage: number) => Promise<{ in: string; out: string; symbol: string; route: string; impact: string }>;
  buy: (amount: number, mint: string, slippage: number) => Promise<void>;
  sell: (amount: number, mint: string, slippage: number) => Promise<void>;
  rule: (kind: "sl" | "tp", pct: number) => Promise<void>;
  withdraw: (amount: number, to: string) => Promise<void>;
  rules: () => { kind: string; pct: number; symbol: string }[];
  history: () => { at: string; side: string; symbol: string; dry: boolean; amountOut: number }[];
  fundLink: () => Promise<string>;
};

const MAX_BODY = 10_000;

function slip(b: Record<string, unknown>): number {
  const n = Number(b.slippage ?? 50);
  return Number.isFinite(n) ? Math.min(500, Math.max(10, Math.round(n))) : 50;
}

async function body(req: import("node:http").IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new Error("body too large");
    chunks.push(chunk as Buffer);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
}

export function startServer(deps: Deps): Promise<{ url: string; server: Server }> {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const send = (code: number, data: unknown): void => {
      const text = typeof data === "string" ? data : JSON.stringify(data);
      res.writeHead(code, {
        "content-type": typeof data === "string" ? "text/html; charset=utf-8" : "application/json",
        "cache-control": "no-store",
      });
      res.end(text);
    };
    const guard = async (fn: () => Promise<unknown>): Promise<void> => {
      try {
        send(200, await fn());
      } catch (err) {
        send(400, { error: err instanceof Error ? err.message : "failed" });
      }
    };

    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      return send(200, uiHtml(deps.dry, deps.network));
    }
    if (req.method === "GET" && url.pathname === "/api/state") {
      return guard(async () => ({
        address: deps.address(),
        balance: await deps.balance(),
        usd: (await deps.balance()) * (await deps.priceUsd()),
        rules: deps.rules(),
        history: deps.history(),
      }));
    }
    if (req.method === "POST" && url.pathname === "/api/quote") {
      return guard(async () => {
        const b = await body(req);
        return deps.quote(Number(b.amount), String(b.mint), slip(b));
      });
    }
    if (req.method === "POST" && url.pathname === "/api/buy") {
      return guard(async () => {
        const b = await body(req);
        await deps.buy(Number(b.amount), String(b.mint), slip(b));
        return { ok: true };
      });
    }
    if (req.method === "POST" && url.pathname === "/api/sell") {
      return guard(async () => {
        const b = await body(req);
        await deps.sell(Number(b.amount), String(b.mint), slip(b));
        return { ok: true };
      });
    }
    if (req.method === "POST" && url.pathname === "/api/rule") {
      return guard(async () => {
        const b = await body(req);
        await deps.rule(String(b.kind) === "tp" ? "tp" : "sl", Number(b.pct));
        return { ok: true };
      });
    }
    if (req.method === "POST" && url.pathname === "/api/withdraw") {
      return guard(async () => {
        const b = await body(req);
        await deps.withdraw(Number(b.amount), String(b.to));
        return { ok: true };
      });
    }
    if (req.method === "POST" && url.pathname === "/api/fund") {
      return guard(async () => ({ link: await deps.fundLink() }));
    }
    send(404, { error: "not found" });
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      resolve({ url: `http://127.0.0.1:${port}/`, server });
    });
  });
}
