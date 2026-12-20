import { describe, expect, it } from "vitest";
import { DEFAULT_EXCHANGE_RATES, type Account, type Transaction } from "../../types";
import { aggregateSpendByTag, extractUniqueTags, normalizeTag } from "../tags";

const ACCOUNTS: Account[] = [
  {
    id: "acc-1",
    name: "Cash",
    type: "cash",
    balance: 10000,
    currency: "EGP",
    color: "#10b981",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

describe("transaction tags helpers", () => {
  it("normalizes leading hashes, casing, commas, and spaces", () => {
    expect(normalizeTag("  #Trip,  ")).toBe("trip");
    expect(normalizeTag("##رحلة   العمل")).toBe("رحلة العمل");
    expect(normalizeTag("  ")).toBe("");
  });

  it("extracts sorted unique tags and aggregates expense spend per tag", () => {
    const txs: Transaction[] = [
      {
        id: "t1",
        type: "expense",
        amount: 500,
        category: "Travel",
        note: "Hotel",
        date: "2026-12-01",
        accountId: "acc-1",
        tags: ["#Trip", "dahab", "trip"],
        createdAt: "2026-12-01T00:00:00.000Z",
      },
      {
        id: "t2",
        type: "expense",
        amount: 300,
        category: "Food & Dining",
        note: "Dinner",
        date: "2026-12-02",
        accountId: "acc-1",
        tags: ["Trip"],
        createdAt: "2026-12-02T00:00:00.000Z",
      },
      {
        id: "t3",
        type: "income",
        amount: 2000,
        category: "Salary",
        note: "Bonus",
        date: "2026-12-03",
        accountId: "acc-1",
        tags: ["trip"],
        createdAt: "2026-12-03T00:00:00.000Z",
      },
    ];

    expect(extractUniqueTags(txs)).toEqual(["dahab", "trip"]);
    expect(aggregateSpendByTag(txs, ACCOUNTS, DEFAULT_EXCHANGE_RATES)).toEqual([
      { tag: "trip", amount: 800, count: 2 },
      { tag: "dahab", amount: 500, count: 1 },
    ]);
  });
});
