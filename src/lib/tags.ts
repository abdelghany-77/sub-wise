import { tryAmountInBase } from "./utils";
import type { Account, ExchangeRates, Transaction } from "../types";

export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, "").replace(/,/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}

export function extractUniqueTags(transactions: Transaction[]): string[] {
  const set = new Set<string>();
  for (const tx of transactions) {
    if (!Array.isArray(tx.tags)) continue;
    for (const raw of tx.tags) {
      const tag = normalizeTag(raw);
      if (tag) set.add(tag);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function aggregateSpendByTag(
  transactions: Transaction[],
  accounts: Account[],
  exchangeRates: ExchangeRates,
): Array<{ tag: string; amount: number; count: number }> {
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const totals = new Map<string, { amount: number; count: number }>();

  for (const tx of transactions) {
    if (tx.type !== "expense" || tx.isIou || tx.isReconciliation) continue;
    if (!Array.isArray(tx.tags) || tx.tags.length === 0) continue;
    const baseAmt = tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates);
    if (baseAmt === null || baseAmt <= 0) continue;

    const seenInTx = new Set<string>();
    for (const raw of tx.tags) {
      const tag = normalizeTag(raw);
      if (!tag || seenInTx.has(tag)) continue;
      seenInTx.add(tag);
      const cur = totals.get(tag) ?? { amount: 0, count: 0 };
      cur.amount += baseAmt;
      cur.count += 1;
      totals.set(tag, cur);
    }
  }

  return Array.from(totals.entries())
    .map(([tag, info]) => ({ tag, amount: info.amount, count: info.count }))
    .sort((a, b) => b.amount - a.amount);
}
