import { beforeEach, describe, expect, it } from "vitest";
import { buildAccountPayload } from "../../components/accounts/AccountsPanel";
import { validateBackupPayload } from "../../lib/importValidation";
import {
  getFinancialCycle,
  nextRecurrenceDate,
  parseLocalDate,
} from "../../lib/utils";
import { migrateWealthState, useStore } from "../useStore";
import type { Account } from "../../types";

const BASE_RATES = {
  EGP: 1,
  USD: 50,
  EUR: 54,
  GBP: 64,
  SAR: 13.3,
  AED: 13.6,
  GOLD_24K: 5000,
  GOLD_21K: 4375,
};

function resetStore(overrides?: Partial<ReturnType<typeof useStore.getState>>) {
  useStore.setState({
    accounts: [],
    transactions: [],
    budgets: [],
    savingsGoals: [],
    recurring: [],
    ious: [],
    installments: [],
    customCategories: [],
    exchangeRates: { ...BASE_RATES },
    ratesUpdatedAt: null,
    isDemoData: false,
    ...overrides,
  });
}

describe("AccountsPanel edit payload preservation", () => {
  it("preserves assetType, unitBalance, exchangeRateToBase, and currency when editing a gold vault", () => {
    const goldVault: Account = {
      id: "gold-1",
      name: "24K Gold Bar",
      type: "savings",
      balance: 50000,
      currency: "EGP",
      color: "#f59e0b",
      brandTheme: "royal_blue",
      assetType: "gold_24k",
      unitBalance: 10,
      exchangeRateToBase: 5000,
      createdAt: "2025-01-01T00:00:00.000Z",
    };

    // Rename without changing balance -> exact unitBalance preserved
    const renamed = buildAccountPayload(
      {
        name: "My 24K Bullion",
        type: "savings",
        balance: "50000",
        currency: "USD", // even if form had another currency, vault keeps native currency
        color: "#f59e0b",
        brandTheme: "royal_blue",
        accountNumberMasked: "",
      },
      goldVault,
    );

    expect(renamed.name).toBe("My 24K Bullion");
    expect(renamed.assetType).toBe("gold_24k");
    expect(renamed.unitBalance).toBe(10);
    expect(renamed.exchangeRateToBase).toBe(5000);
    expect(renamed.currency).toBe("EGP");

    // Changing EGP balance recalculates unitBalance proportionally instead of wiping metadata
    const rebalanced = buildAccountPayload(
      {
        name: "My 24K Bullion",
        type: "savings",
        balance: "75000",
        currency: "EGP",
        color: "#f59e0b",
        brandTheme: "royal_blue",
        accountNumberMasked: "",
      },
      goldVault,
    );
    expect(rebalanced.assetType).toBe("gold_24k");
    expect(rebalanced.exchangeRateToBase).toBe(5000);
    expect(rebalanced.unitBalance).toBe(15);
  });

  it("preserves foreign_currency vault metadata when editing", () => {
    const gbpVault: Account = {
      id: "gbp-vault",
      name: "GBP Vault",
      type: "savings",
      balance: 6400,
      currency: "GBP",
      color: "#3b82f6",
      assetType: "foreign_currency",
      unitBalance: 100,
      exchangeRateToBase: 64,
      createdAt: "2025-01-01T00:00:00.000Z",
    };

    const edited = buildAccountPayload(
      {
        name: "UK Savings Vault",
        type: "savings",
        balance: "6400",
        currency: "EGP",
        color: "#3b82f6",
        brandTheme: "royal_blue",
        accountNumberMasked: "",
      },
      gbpVault,
    );

    expect(edited.assetType).toBe("foreign_currency");
    expect(edited.currency).toBe("GBP");
    expect(edited.unitBalance).toBe(100);
    expect(edited.exchangeRateToBase).toBe(64);
  });
});

describe("Store migration & exchange rate updates", () => {
  beforeEach(() => resetStore());

  it("migrateWealthState never injects demo recurring bills or IOUs", () => {
    const migrated = migrateWealthState(
      {
        accounts: [],
        transactions: [],
        exchangeRates: { EGP: 1, USD: 49 },
      },
      1,
    ) as {
      recurring: unknown[];
      ious: unknown[];
      installments: unknown[];
      exchangeRates: Record<string, number>;
    };

    expect(migrated.recurring).toEqual([]);
    expect(migrated.ious).toEqual([]);
    expect(migrated.installments).toEqual([]);
    // Missing GBP / AED rates are populated from defaults while preserving existing USD rate
    expect(migrated.exchangeRates.USD).toBe(49);
    expect(migrated.exchangeRates.GBP).toBeGreaterThan(1);
    expect(migrated.exchangeRates.AED).toBeGreaterThan(1);
  });

  it("updateExchangeRates updates GBP/AED/Gold, sets ratesUpdatedAt, recalculates vaults, and ignores invalid values", () => {
    useStore.setState({
      accounts: [
        {
          id: "gbp-v",
          name: "GBP Vault",
          type: "savings",
          balance: 6400,
          currency: "GBP",
          color: "#3b82f6",
          assetType: "foreign_currency",
          unitBalance: 100,
          exchangeRateToBase: 64,
          createdAt: "2025-01-01T00:00:00.000Z",
        },
        {
          id: "gold-v",
          name: "Gold 24K",
          type: "savings",
          balance: 50000,
          currency: "EGP",
          color: "#f59e0b",
          assetType: "gold_24k",
          unitBalance: 10,
          exchangeRateToBase: 5000,
          createdAt: "2025-01-01T00:00:00.000Z",
        },
      ],
    });

    useStore.getState().updateExchangeRates({
      GBP: 68,
      AED: 14.2,
      GOLD_24K: 5500,
      USD: -5, // invalid: must be ignored
      EUR: Number.NaN, // invalid: must be ignored
    });

    const state = useStore.getState();
    expect(state.exchangeRates.GBP).toBe(68);
    expect(state.exchangeRates.AED).toBe(14.2);
    expect(state.exchangeRates.GOLD_24K).toBe(5500);
    expect(state.exchangeRates.USD).toBe(50);
    expect(state.exchangeRates.EUR).toBe(54);
    expect(state.ratesUpdatedAt).toBeTruthy();

    const gbpVault = state.accounts.find((a) => a.id === "gbp-v");
    const goldVault = state.accounts.find((a) => a.id === "gold-v");
    expect(gbpVault?.balance).toBe(6800);
    expect(gbpVault?.exchangeRateToBase).toBe(68);
    expect(goldVault?.balance).toBe(55000);
    expect(goldVault?.exchangeRateToBase).toBe(5500);
  });
});

describe("Date & financial cycle accuracy", () => {
  it("parseLocalDate parses YYYY-MM-DD and ISO timestamps cleanly and rejects malformed dates", () => {
    const d1 = parseLocalDate("2025-03-15");
    expect(d1.getFullYear()).toBe(2025);
    expect(d1.getMonth()).toBe(2);
    expect(d1.getDate()).toBe(15);

    const d2 = parseLocalDate("2025-03-15T23:45:00.000Z");
    expect(d2.getFullYear()).toBe(2025);
    expect(d2.getMonth()).toBe(2);
    expect(d2.getDate()).toBe(15);

    expect(Number.isNaN(parseLocalDate("not-a-date").getTime())).toBe(true);
  });

  it("getFinancialCycle handles ISO timestamps without NaN and matches end-day ISO timestamps", () => {
    const cycle = getFinancialCycle("2025-05-10T18:30:00.000Z", 26);
    expect(cycle.startDate).toBe("2025-04-26");
    expect(cycle.endDate).toBe("2025-05-25");
    expect(cycle.isDateInCycle("2025-05-25")).toBe(true);
    // Previously failed string comparison because "2025-05-25T14:00:00Z" > "2025-05-25"
    expect(cycle.isDateInCycle("2025-05-25T14:00:00.000Z")).toBe(true);
    expect(cycle.isDateInCycle("2025-05-26")).toBe(false);
  });

  it("nextRecurrenceDate preserves month-end anchorDay across short months", () => {
    const feb = nextRecurrenceDate("2025-01-31", "monthly", 31);
    expect(feb).toBe("2025-02-28");
    const mar = nextRecurrenceDate(feb, "monthly", 31);
    expect(mar).toBe("2025-03-31");
  });
});

describe("Transfers & Savings Goals audit fixes", () => {
  beforeEach(() => {
    resetStore({
      accounts: [
        {
          id: "egp",
          name: "EGP Bank",
          type: "bank",
          balance: 20000,
          currency: "EGP",
          color: "#3b82f6",
          createdAt: "2025-01-01T00:00:00.000Z",
        },
        {
          id: "gbp",
          name: "GBP Account",
          type: "bank",
          balance: 100,
          currency: "GBP",
          color: "#10b981",
          createdAt: "2025-01-01T00:00:00.000Z",
        },
        {
          id: "jpy",
          name: "JPY Account",
          type: "bank",
          balance: 10000,
          currency: "JPY",
          color: "#f59e0b",
          createdAt: "2025-01-01T00:00:00.000Z",
        },
      ],
    });
  });

  it("rejects self-transfers without corrupting balances", () => {
    useStore.getState().addTransaction({
      type: "transfer",
      amount: 1000,
      category: "Transfer",
      note: "Self",
      date: "2025-05-01",
      accountId: "egp",
      toAccountId: "egp",
    });

    expect(useStore.getState().transactions).toHaveLength(0);
    expect(useStore.getState().accounts.find((a) => a.id === "egp")?.balance).toBe(20000);
  });

  it("rejects cross-currency transfers when a rate is missing instead of transferring 1:1", () => {
    useStore.getState().addTransaction({
      type: "transfer",
      amount: 1000,
      category: "Transfer",
      note: "Missing rate",
      date: "2025-05-01",
      accountId: "egp",
      toAccountId: "jpy",
    });

    expect(useStore.getState().transactions).toHaveLength(0);
    expect(useStore.getState().accounts.find((a) => a.id === "egp")?.balance).toBe(20000);
    expect(useStore.getState().accounts.find((a) => a.id === "jpy")?.balance).toBe(10000);
  });

  it("converts cross-currency EGP -> GBP transfer accurately and reverses cleanly on delete", () => {
    useStore.getState().addTransaction({
      type: "transfer",
      amount: 6400,
      category: "Transfer",
      note: "Buy GBP",
      date: "2025-05-01",
      accountId: "egp",
      toAccountId: "gbp",
    });

    const tx = useStore.getState().transactions[0];
    expect(tx.amount).toBe(6400);
    expect(tx.toAmount).toBe(100);
    expect(useStore.getState().accounts.find((a) => a.id === "egp")?.balance).toBe(13600);
    expect(useStore.getState().accounts.find((a) => a.id === "gbp")?.balance).toBe(200);

    useStore.getState().deleteTransaction(tx.id);
    expect(useStore.getState().accounts.find((a) => a.id === "egp")?.balance).toBe(20000);
    expect(useStore.getState().accounts.find((a) => a.id === "gbp")?.balance).toBe(100);
  });

  it("converts cross-currency savings goal contribution accurately instead of moving 1:1", () => {
    useStore.getState().addSavingsGoal({
      name: "London Trip",
      targetAmount: 500,
      currentAmount: 0,
      currency: "GBP",
      accountId: "gbp",
      color: "#3b82f6",
    });
    const goal = useStore.getState().savingsGoals[0];

    // Contribute 50 GBP from EGP bank -> should deduct 3,200 EGP and credit 50 GBP
    useStore.getState().contributeSavingsGoal(goal.id, 50, "egp");

    expect(useStore.getState().savingsGoals[0].currentAmount).toBe(50);
    expect(useStore.getState().accounts.find((a) => a.id === "egp")?.balance).toBe(16800);
    expect(useStore.getState().accounts.find((a) => a.id === "gbp")?.balance).toBe(150);
  });
});

describe("IOUs audit fixes", () => {
  beforeEach(() => {
    resetStore({
      accounts: [
        {
          id: "egp",
          name: "EGP Cash",
          type: "cash",
          balance: 10000,
          currency: "EGP",
          color: "#10b981",
          createdAt: "2025-01-01T00:00:00.000Z",
        },
        {
          id: "gbp",
          name: "GBP Bank",
          type: "bank",
          balance: 500,
          currency: "GBP",
          color: "#3b82f6",
          createdAt: "2025-01-01T00:00:00.000Z",
        },
      ],
    });
  });

  it("rejects zero or negative partialAmount in settleIou instead of settling the full IOU", () => {
    useStore.getState().addIou({
      type: "lent",
      personName: "Karim",
      amount: 1000,
      accountId: "egp",
    });
    const iou = useStore.getState().ious[0];

    useStore.getState().settleIou(iou.id, "egp", 0);
    useStore.getState().settleIou(iou.id, "egp", -200);
    useStore.getState().settleIou(iou.id, "egp", Number.NaN);

    const unchanged = useStore.getState().ious[0];
    expect(unchanged.status).toBe("pending");
    expect(unchanged.amount).toBe(1000);
    expect(useStore.getState().accounts.find((a) => a.id === "egp")?.balance).toBe(9000);
  });

  it("restores only the deleted settlement amount when deleting the final partial settlement", () => {
    useStore.getState().addIou({
      type: "lent",
      personName: "Mona",
      amount: 1000,
      accountId: "egp",
    });
    const iouId = useStore.getState().ious[0].id;

    // 1st partial settlement: 400 EGP (remaining: 600)
    useStore.getState().settleIou(iouId, "egp", 400);
    expect(useStore.getState().ious[0].amount).toBe(600);
    expect(useStore.getState().ious[0].status).toBe("pending");

    // 2nd & final settlement: 600 EGP (settled displays originalAmount for history)
    useStore.getState().settleIou(iouId, "egp", 600);
    expect(useStore.getState().ious[0].status).toBe("settled");

    // Delete ONLY the 600 EGP final settlement tx -> IOU must reopen with 600 (NOT 1000!)
    const finalTx = useStore.getState().transactions[0];
    expect(finalTx.amount).toBe(600);
    useStore.getState().deleteTransaction(finalTx.id);

    const reopened = useStore.getState().ious[0];
    expect(reopened.status).toBe("pending");
    expect(reopened.amount).toBe(600);
  });

  it("converts cross-currency IOU settlements accurately", () => {
    // Lent 100 GBP from GBP bank
    useStore.getState().addIou({
      type: "lent",
      personName: "Tarek",
      amount: 100,
      accountId: "gbp",
    });
    const iouId = useStore.getState().ious[0].id;

    // Settled into EGP cash -> should add 6,400 EGP (not 100 EGP!)
    useStore.getState().settleIou(iouId, "egp");
    expect(useStore.getState().ious[0].status).toBe("settled");
    expect(useStore.getState().accounts.find((a) => a.id === "egp")?.balance).toBe(16400);
  });
});

describe("Recurring bills audit fixes", () => {
  beforeEach(() => {
    resetStore({
      accounts: [
        {
          id: "egp",
          name: "EGP Bank",
          type: "bank",
          balance: 10000,
          currency: "EGP",
          color: "#3b82f6",
          createdAt: "2025-01-01T00:00:00.000Z",
        },
      ],
    });
  });

  it("markBillAsPaid skips paused bills and preserves anchorDay on active bills", () => {
    useStore.setState({
      recurring: [
        {
          id: "paused-bill",
          name: "Paused Gym",
          amount: 500,
          category: "Health",
          accountId: "egp",
          frequency: "monthly",
          type: "expense",
          nextDueDate: "2027-01-31",
          anchorDay: 31,
          status: "paused",
          createdAt: "2025-01-01T00:00:00.000Z",
        },
        {
          id: "active-bill",
          name: "Rent",
          amount: 2000,
          category: "Housing",
          accountId: "egp",
          frequency: "monthly",
          type: "expense",
          nextDueDate: "2027-01-31",
          anchorDay: 31,
          status: "active",
          createdAt: "2025-01-01T00:00:00.000Z",
        },
      ],
    });

    // Paused bill must NOT be paid
    useStore.getState().markBillAsPaid("paused-bill");
    expect(useStore.getState().transactions).toHaveLength(0);
    expect(useStore.getState().accounts[0].balance).toBe(10000);

    // Active bill pays and advances Jan 31 -> Feb 28 -> Mar 31 preserving anchorDay
    useStore.getState().markBillAsPaid("active-bill");
    expect(useStore.getState().transactions).toHaveLength(1);
    expect(useStore.getState().accounts[0].balance).toBe(8000);
    expect(useStore.getState().recurring.find((r) => r.id === "active-bill")?.nextDueDate).toBe(
      "2027-02-28",
    );

    useStore.getState().markBillAsPaid("active-bill");
    expect(useStore.getState().recurring.find((r) => r.id === "active-bill")?.nextDueDate).toBe(
      "2027-03-31",
    );
  });

  it("processRecurringTransactions catches up missed dates up to recurrenceEndDate without looping", () => {
    useStore.setState({
      transactions: [
        {
          id: "rec-tx",
          type: "expense",
          amount: 300,
          category: "Subscriptions",
          note: "Netflix",
          date: "2024-01-15",
          accountId: "egp",
          isRecurring: true,
          recurrenceFrequency: "monthly",
          recurrenceEndDate: "2024-03-15",
          createdAt: "2024-01-15T00:00:00.000Z",
        },
      ],
    });

    useStore.getState().processRecurringTransactions();
    // Feb 15 + Mar 15 = 2 generated occurrences; stops at recurrenceEndDate
    expect(useStore.getState().transactions).toHaveLength(3);
    expect(useStore.getState().accounts[0].balance).toBe(9400);
  });
});

describe("Backup import validation", () => {
  const validBackup = {
    version: 4,
    accounts: [
      {
        id: "a1",
        name: "Main Bank",
        type: "bank",
        balance: 5000,
        currency: "EGP",
        color: "#3b82f6",
        createdAt: "2025-01-01T00:00:00.000Z",
      },
    ],
    transactions: [
      {
        id: "t1",
        type: "expense",
        amount: 250,
        category: "Food & Dining",
        note: "Lunch",
        date: "2025-05-01",
        accountId: "a1",
        createdAt: "2025-05-01T00:00:00.000Z",
      },
    ],
    exchangeRates: { ...BASE_RATES },
    investmentsPortfolio: {
      holdings: [],
      watchlist: [],
      displayCurrency: "EGP",
    },
  };

  it("accepts a valid backup including investmentsPortfolio", () => {
    const res = validateBackupPayload(validBackup);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.payload.accounts).toHaveLength(1);
      expect(res.payload.transactions).toHaveLength(1);
      expect(res.payload.investmentsPortfolio?.holdings).toEqual([]);
    }
  });

  it("rejects malformed payloads, NaN/negative amounts, self-transfers, invalid dates, and bad exchangeRates", () => {
    expect(validateBackupPayload(null).ok).toBe(false);
    expect(validateBackupPayload({ accounts: "bad", transactions: [] }).ok).toBe(false);

    // NaN / negative transaction amount
    expect(
      validateBackupPayload({
        ...validBackup,
        transactions: [{ ...validBackup.transactions[0], amount: -50 }],
      }).ok,
    ).toBe(false);

    // Invalid date
    expect(
      validateBackupPayload({
        ...validBackup,
        transactions: [{ ...validBackup.transactions[0], date: "not-a-date" }],
      }).ok,
    ).toBe(false);

    // Self-transfer
    expect(
      validateBackupPayload({
        ...validBackup,
        transactions: [
          {
            ...validBackup.transactions[0],
            type: "transfer",
            accountId: "a1",
            toAccountId: "a1",
          },
        ],
      }).ok,
    ).toBe(false);

    // Non-positive exchange rate
    expect(
      validateBackupPayload({
        ...validBackup,
        exchangeRates: { ...BASE_RATES, GBP: 0 },
      }).ok,
    ).toBe(false);

    // Prototype pollution key in exchangeRates
    const maliciousRates = JSON.parse('{"EGP": 1, "__proto__": 999}');
    expect(
      validateBackupPayload({
        ...validBackup,
        exchangeRates: maliciousRates,
      }).ok,
    ).toBe(false);
  });
});
