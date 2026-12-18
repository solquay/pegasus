/**
 * Stop-loss and take-profit.
 *
 * Each rule remembers what a position cost and the percentage that trips it.
 * On every tick we ask what the position would sell for. Cross the line and
 * the rule fires once, never twice.
 */
import { quote, SOL } from "./jupiter.ts";

export type Rule = {
  id: number;
  kind: "sl" | "tp";
  mint: string;
  symbol: string;
  amount: number;
  entrySol: number;
  pct: number;
  fired: boolean;
};

export type RuleHit = { rule: Rule; proceedsSol: number };

let nextId = 1;

export function addRule(
  kind: Rule["kind"],
  mint: string,
  symbol: string,
  amount: number,
  entrySol: number,
  pct: number,
): Rule {
  return { id: nextId++, kind, mint, symbol, amount, entrySol, pct, fired: false };
}

function tripped(rule: Rule, proceedsSol: number): boolean {
  if (rule.kind === "sl") return proceedsSol <= rule.entrySol * (1 - rule.pct / 100);
  return proceedsSol >= rule.entrySol * (1 + rule.pct / 100);
}

/** Check every live rule and return the ones that tripped. */
export async function checkRules(rules: Rule[]): Promise<RuleHit[]> {
  const hits: RuleHit[] = [];
  for (const rule of rules) {
    if (rule.fired) continue;
    const out = await quote(rule.mint, SOL, rule.amount, 100);
    const proceedsSol = Number(out.outAmount) / 1e9;
    if (tripped(rule, proceedsSol)) {
      rule.fired = true;
      hits.push({ rule, proceedsSol });
    }
  }
  return hits;
}
