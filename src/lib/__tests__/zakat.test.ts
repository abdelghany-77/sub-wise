import { describe, expect, it } from "vitest";
import { DEFAULT_EXCHANGE_RATES, type Account, type Iou } from "../../types";
import { DEFAULT_ZAKAT_OPTIONS, NISAB_GOLD_24K_GRAMS, computeZakat } from "../zakat";

const mkAccount = (partial: Partial<Account> & Pick<Account, "id" | "balance">): Account => ({
  name: partial.id,
  type: "bank",
  currency: "EGP",
  color: "#3b82f6",
  createdAt: "2026-01-01T00:00:00.000Z",
  ...partial,
});

describe("computeZakat", () => {
  it("calculates Nisab as 85g of 24K gold and returns 0 when below Nisab", () => {
    const res = computeZakat({
      accounts: [mkAccount({ id: "a1", balance: 100_000 })],
      exchangeRates: { ...DEFAULT_EXCHANGE_RATES, GOLD_24K: 4000 },
      options: DEFAULT_ZAKAT_OPTIONS,
    });

    expect(res.nisabEgp).toBe(NISAB_GOLD_24K_GRAMS * 4000);
    expect(res.aboveNisab).toBe(false);
    expect(res.zakatDueEgp).toBe(0);
  });

  it("charges 2.5% when net zakatable wealth meets Nisab and Hawl is completed", () => {
    const res = computeZakat({
      accounts: [mkAccount({ id: "a1", balance: 500_000 })],
      exchangeRates: { ...DEFAULT_EXCHANGE_RATES, GOLD_24K: 4000 },
      options: DEFAULT_ZAKAT_OPTIONS,
    });

    expect(res.aboveNisab).toBe(true);
    expect(res.zakatDueEgp).toBeCloseTo(12_500, 2);

    const noHawl = computeZakat({
      accounts: [mkAccount({ id: "a1", balance: 500_000 })],
      exchangeRates: { ...DEFAULT_EXCHANGE_RATES, GOLD_24K: 4000 },
      options: { ...DEFAULT_ZAKAT_OPTIONS, hawlCompleted: false },
    });
    expect(noHawl.zakatDueEgp).toBe(0);
  });

  it("values gold 24K/21K vaults and respects manual gold override & toggles", () => {
    const ious: Iou[] = [
      {
        id: "iou-l",
        personName: "Ali",
        amount: 20_000,
        type: "lent",
        accountId: "a1",
        status: "pending",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "iou-b",
        personName: "Omar",
        amount: 10_000,
        type: "borrowed",
        accountId: "a1",
        status: "pending",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];

    const res = computeZakat({
      accounts: [
        mkAccount({ id: "a1", balance: 300_000 }),
        mkAccount({
          id: "g24",
          balance: 40_000,
          assetType: "gold_24k",
          unitBalance: 20,
        }),
        mkAccount({
          id: "g21",
          balance: 35_000,
          assetType: "gold_21k",
          unitBalance: 24,
        }),
        mkAccount({ id: "cc", type: "card", balance: -5_000 }),
      ],
      exchangeRates: DEFAULT_EXCHANGE_RATES,
      ious,
      options: {
        ...DEFAULT_ZAKAT_OPTIONS,
        manualGold24kEgp: 5000,
        includeReceivables: false,
        deductShortTermDebts: true,
      },
    });

    // 20g * 5000 + 24g * (5000 * 21/24) = 100,000 + 105,000 = 205,000
    expect(res.goldEgp).toBeCloseTo(205_000, 2);
    expect(res.receivablesEgp).toBe(0);
    expect(res.deductibleDebtsEgp).toBe(15_000);
    expect(res.netZakatableEgp).toBeCloseTo(300_000 + 205_000 - 15_000, 2);
    expect(res.nisabEgp).toBe(85 * 5000);
    expect(res.aboveNisab).toBe(true);
    expect(res.zakatDueEgp).toBeCloseTo(490_000 * 0.025, 2);
  });
});
