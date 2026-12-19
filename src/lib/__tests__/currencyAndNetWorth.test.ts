import { beforeEach, describe, expect, it } from "vitest";
import {
  accountBalanceInBase,
  amountInBase,
  convertTransferAmount,
  resolveExchangeRate,
  tryAccountBalanceInBase,
  tryAmountInBase,
} from "../utils";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useStore } from "../../store/useStore";
import { DEFAULT_EXCHANGE_RATES, type Account } from "../../types";

const SAMPLE_RATES = {
  EGP: 1,
  USD: 50,
  EUR: 54,
  GBP: 64,
  SAR: 13.3,
  AED: 13.6,
  GOLD_24K: 5000,
  GOLD_21K: 4375,
};

function makeAccount(overrides: Partial<Account>): Account {
  return {
    id: overrides.id ?? "acc-1",
    name: overrides.name ?? "Test Account",
    type: overrides.type ?? "bank",
    balance: overrides.balance ?? 0,
    currency: overrides.currency ?? "EGP",
    color: overrides.color ?? "#3b82f6",
    createdAt: overrides.createdAt ?? "2025-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("Currency conversion & missing-rate safety", () => {
  it("resolves base EGP to 1 and includes default GBP and AED rates", () => {
    expect(DEFAULT_EXCHANGE_RATES.GBP).toBeGreaterThan(1);
    expect(DEFAULT_EXCHANGE_RATES.AED).toBeGreaterThan(1);

    expect(resolveExchangeRate("EGP", SAMPLE_RATES)).toBe(1);
    expect(resolveExchangeRate("GBP", SAMPLE_RATES)).toBe(64);
    expect(resolveExchangeRate("AED", SAMPLE_RATES)).toBe(13.6);
    expect(resolveExchangeRate("USD", SAMPLE_RATES)).toBe(50);
  });

  it("NEVER defaults a missing or invalid currency rate to 1", () => {
    expect(resolveExchangeRate("JPY", SAMPLE_RATES)).toBeNull();
    expect(resolveExchangeRate("CHF", {})).toBeNull();
    expect(resolveExchangeRate("GBP", { USD: 50 })).toBeNull();
    expect(resolveExchangeRate("AED", { AED: 0 })).toBeNull();
    expect(resolveExchangeRate("USD", { USD: -10 })).toBeNull();
    expect(resolveExchangeRate("USD", { USD: Number.NaN })).toBeNull();

    const jpyAccount = makeAccount({ currency: "JPY", balance: 10000 });
    expect(tryAccountBalanceInBase(jpyAccount, SAMPLE_RATES)).toBeNull();
    expect(Number.isNaN(accountBalanceInBase(jpyAccount, SAMPLE_RATES))).toBe(true);
    expect(tryAmountInBase(500, jpyAccount, SAMPLE_RATES)).toBeNull();
    expect(Number.isNaN(amountInBase(500, jpyAccount, SAMPLE_RATES))).toBe(true);
  });

  it("converts standard foreign accounts and preserves vault EGP balances accurately", () => {
    const gbpAcc = makeAccount({ currency: "GBP", balance: 100 });
    const aedAcc = makeAccount({ currency: "AED", balance: 250 });
    const goldVault = makeAccount({
      currency: "EGP",
      assetType: "gold_24k",
      unitBalance: 10,
      exchangeRateToBase: 5000,
      balance: 50000,
    });
    const usdVault = makeAccount({
      currency: "USD",
      assetType: "foreign_currency",
      unitBalance: 200,
      exchangeRateToBase: 50,
      balance: 10000,
    });

    expect(accountBalanceInBase(gbpAcc, SAMPLE_RATES)).toBe(6400);
    expect(accountBalanceInBase(aedAcc, SAMPLE_RATES)).toBe(3400);
    // Vaults already store balance in base EGP, must NOT be multiplied twice
    expect(accountBalanceInBase(goldVault, SAMPLE_RATES)).toBe(50000);
    expect(accountBalanceInBase(usdVault, SAMPLE_RATES)).toBe(10000);
  });

  it("converts cross-currency transfers accurately and returns NaN if a rate is missing", () => {
    const egp = makeAccount({ currency: "EGP" });
    const gbp = makeAccount({ currency: "GBP" });
    const aed = makeAccount({ currency: "AED" });
    const chf = makeAccount({ currency: "CHF" });

    // 100 GBP -> EGP = 6400
    expect(convertTransferAmount(100, gbp, egp, SAMPLE_RATES)).toBe(6400);
    // 6400 EGP -> GBP = 100
    expect(convertTransferAmount(6400, egp, gbp, SAMPLE_RATES)).toBe(100);
    // 100 GBP -> AED = 6400 / 13.6 = 470.59
    expect(convertTransferAmount(100, gbp, aed, SAMPLE_RATES)).toBe(470.59);
    // Missing rate -> NaN (never 1:1)
    expect(Number.isNaN(convertTransferAmount(100, chf, egp, SAMPLE_RATES))).toBe(true);
    expect(Number.isNaN(convertTransferAmount(100, egp, chf, SAMPLE_RATES))).toBe(true);
  });

  it("converts investment display currencies for GBP/AED and returns NaN on unknown currency", () => {
    useInvestmentsStore.setState((s) => ({
      profile: { ...s.profile, displayCurrency: "EGP" },
      goldFx: {
        usdEgp: 50,
        eurEgp: 54,
        gbpEgp: 64,
        sarEgp: 13.3,
        aedEgp: 13.6,
        goldOunceUsd: 3110,
        goldChangePercent: 0,
        gold24kEgp: 5000,
        gold21kEgp: 4375,
        gold18kEgp: 3750,
        fiftyTwoWeekHigh24k: 5200,
        fiftyTwoWeekLow24k: 4200,
        candles24kEgp: [],
        updatedAt: "2025-01-01T00:00:00.000Z",
      },
    }));

    expect(useInvestmentsStore.getState().convertToDisplayCurrency(10, "GBP")).toBe(640);
    expect(useInvestmentsStore.getState().convertToDisplayCurrency(100, "AED")).toBe(1360);
    expect(Number.isNaN(useInvestmentsStore.getState().convertToDisplayCurrency(100, "JPY"))).toBe(
      true,
    );

    // Switch display currency to USD
    useInvestmentsStore.setState((s) => ({
      profile: { ...s.profile, displayCurrency: "USD" },
    }));
    expect(useInvestmentsStore.getState().convertToDisplayCurrency(640, "EGP")).toBe(12.8);
  });
});

describe("Net worth breakdown accuracy", () => {
  beforeEach(() => {
    useStore.setState({
      accounts: [],
      transactions: [],
      budgets: [],
      savingsGoals: [],
      recurring: [],
      ious: [],
      installments: [],
      exchangeRates: { ...SAMPLE_RATES },
      isDemoData: false,
    });
  });

  it("computes exact net worth across EGP, USD, GBP, AED, Gold vaults, IOUs, and foreign-currency budgets", () => {
    useStore.setState({
      accounts: [
        makeAccount({ id: "egp", currency: "EGP", balance: 10000 }),
        makeAccount({ id: "gbp", currency: "GBP", balance: 100 }), // 6,400 EGP
        makeAccount({ id: "aed", currency: "AED", balance: 500 }), // 6,800 EGP
        makeAccount({
          id: "gold",
          currency: "EGP",
          assetType: "gold_24k",
          unitBalance: 2,
          exchangeRateToBase: 5000,
          balance: 10000,
        }),
      ],
      ious: [
        {
          id: "iou-lent",
          type: "lent",
          personName: "Omar",
          amount: 50,
          originalAmount: 50,
          accountId: "gbp", // 50 GBP = 3,200 EGP
          status: "pending",
          createdAt: "2025-05-01T00:00:00.000Z",
        },
        {
          id: "iou-borrowed",
          type: "borrowed",
          personName: "Ali",
          amount: 100,
          originalAmount: 100,
          accountId: "aed", // 100 AED = 1,360 EGP
          status: "pending",
          createdAt: "2025-05-01T00:00:00.000Z",
        },
      ],
      budgets: [
        {
          id: "b-gbp",
          category: "Travel",
          limit: 10, // 10 GBP = 640 EGP
          currency: "GBP",
          deductFromNetWorth: true,
          createdAt: "2025-05-01T00:00:00.000Z",
        },
      ],
    });

    const nw = useStore.getState().getNetWorthBreakdown();
    // Liquid cash: 10,000 + 6,400 + 6,800 = 23,200
    expect(nw.liquidCash).toBe(23200);
    // Hard assets (Gold vault): 10,000
    expect(nw.hardAssets).toBe(10000);
    // Receivables: 3,200
    expect(nw.receivables).toBe(3200);
    // Payables: 1,360
    expect(nw.payables).toBe(1360);
    // Committed budgets: 10 GBP * 64 = 640
    expect(nw.committedBudgets).toBe(640);
    // Total Net Worth: 23,200 + 10,000 + 3,200 - 1,360 - 640 = 34,400
    expect(nw.totalNetWorth).toBe(34400);
    expect(nw.unpricedCurrencies).toBeUndefined();
  });

  it("excludes unpriced currencies from EGP totals instead of counting them 1:1 and flags them", () => {
    useStore.setState({
      accounts: [
        makeAccount({ id: "egp", currency: "EGP", balance: 5000 }),
        makeAccount({ id: "jpy", currency: "JPY", balance: 100000 }),
      ],
    });

    const nw = useStore.getState().getNetWorthBreakdown();
    // Must NOT become 105,000! Must stay 5,000 and report JPY in unpricedCurrencies.
    expect(nw.liquidCash).toBe(5000);
    expect(nw.totalNetWorth).toBe(5000);
    expect(nw.unpricedCurrencies).toContain("JPY");
  });
});
