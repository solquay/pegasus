/**
 * All console output lives here, so the wording stays consistent and plain.
 */
export const line = (text = ""): void => console.log(text);

export function banner(network: string, dry: boolean, address: string): void {
  line();
  line("  pegasus");
  line(`  network: ${network}${dry ? "   mode: dry run, nothing is sent" : ""}`);
  line(`  wallet:  ${address}`);
  line();
  line("  commands: receive, balance, withdraw, quote, buy, sell, sl, tp, history");
  line();
}

export function quoteLine(
  inUi: string,
  inSym: string,
  outUi: string,
  outSym: string,
  impact: string,
  route: string,
): void {
  line();
  line(`  ${inUi} ${inSym}  ->  ${outUi} ${outSym}`);
  line(`  route: ${route || "direct"}`);
  line(`  price impact: ${Number(impact).toFixed(2)}%`);
  line();
}

export function warn(text: string): void {
  line(`  ! ${text}`);
}

export function ok(text: string): void {
  line(`  + ${text}`);
}

export function help(): void {
  line();
  line("  receive           your address");
  line("  fund BTC 50       fund it from another coin");
  line("  status            funding orders and their state");
  line("  balance           what is in the wallet");
  line("  withdraw 0.5 <addr>  send SOL out");
  line("  quote 0.5 SOL     ask what a swap would give, sends nothing");
  line("  buy 0.5 SOL       same, then sends it after y");
  line("  sell 1 <mint>     sell a token back to SOL");
  line("  sl 5%             sell everything of the last buy if it drops 5%");
  line("  tp 20%            sell everything of the last buy if it gains 20%");
  line("  rules             show armed rules");
  line("  history           trades and withdrawals");
  line("  exit              quit");
  line();
}
