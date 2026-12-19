import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Account,
  Transaction,
  Budget,
  SavingsGoal,
  RecurringBill,
  Iou,
  Installment,
  CustomCategory,
  AppLanguage,
  ExchangeRates,
  SafeToSpendResult,
  NetWorthBreakdown,
} from "../types";
import { DEFAULT_EXCHANGE_RATES } from "../types";
import {
  generateId,
  getFinancialCycle,
  todayISO,
  addDaysISO,
  nextRecurrenceDate,
  parseLocalDate,
  tryAccountBalanceInBase,
  tryAmountInBase,
  resolveExchangeRate,
  convertTransferAmount,
  getAccountBalanceCurrency,
  setDateFormatPreference,
} from "../lib/utils";
import { DEMO_ACCOUNTS, DEMO_TRANSACTIONS } from "../data/demo";
import { useToastStore } from "./useToastStore";
import { createSplitPersistStorage } from "../lib/storage/splitStorage";
import { NotificationService } from "../lib/NotificationService";

// Migrate localStorage key from old "subwise-wealth-data" to "walleteer-wealth-data"
(function migrateStorageKey() {
  const OLD_KEY = "subwise-wealth-data";
  const NEW_KEY = "walleteer-wealth-data";
  try {
    const oldData = localStorage.getItem(OLD_KEY);
    if (oldData && !localStorage.getItem(NEW_KEY)) {
      localStorage.setItem(NEW_KEY, oldData);
      localStorage.removeItem(OLD_KEY);
    }
  } catch {
    // Silently ignore storage errors
  }
})();

export interface AppSettings {
  defaultCurrency: string;
  dateFormat: "MMM D, YYYY" | "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD";
  weekStartsOn: "sunday" | "monday" | "saturday";
  monthStartsOnDay: number; // 1 to 31 (e.g. 26 for salary payday)
  notificationsEnabled: boolean;
  language: AppLanguage;
  pinHash: string | null;
  autoLockOnResume: boolean;
  biometricCredentialId: string | null;
  showInvestmentsOnDashboard: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  defaultCurrency: "EGP",
  dateFormat: "MMM D, YYYY",
  weekStartsOn: "saturday",
  monthStartsOnDay: 1,
  notificationsEnabled: true,
  language: "en",
  pinHash: null,
  autoLockOnResume: false,
  biometricCredentialId: null,
  showInvestmentsOnDashboard: true,
};

const INITIAL_RECURRING: RecurringBill[] = [
  {
    id: "rec-1",
    name: "Home Internet & Fiber",
    amount: 520,
    frequency: "monthly",
    nextDueDate: addDaysISO(3),
    accountId: "acc-1",
    type: "expense",
    category: "Utilities",
    status: "active",
    createdAt: new Date().toISOString(),
  },
  {
    id: "rec-2",
    name: "Gym & Fitness Membership",
    amount: 1200,
    frequency: "monthly",
    nextDueDate: addDaysISO(5),
    accountId: "acc-1",
    type: "expense",
    category: "Personal Care",
    status: "active",
    createdAt: new Date().toISOString(),
  },
  {
    id: "rec-3",
    name: "Netflix & Spotify Bundle",
    amount: 450,
    frequency: "monthly",
    nextDueDate: addDaysISO(12),
    accountId: "acc-1",
    type: "expense",
    category: "Subscriptions",
    status: "active",
    createdAt: new Date().toISOString(),
  },
];

const INITIAL_IOUS: Iou[] = [
  {
    id: "iou-1",
    personName: "Ahmed Tarek",
    amount: 2500,
    type: "lent", // Owed to user
    accountId: "acc-1",
    dueDate: addDaysISO(10),
    note: "Emergency weekend loan",
    status: "pending",
    createdAt: new Date().toISOString(),
  },
  {
    id: "iou-2",
    personName: "Mohamed Samir",
    amount: 1400,
    type: "borrowed", // User owes
    accountId: "acc-1",
    dueDate: addDaysISO(15),
    note: "Group dinner split contribution",
    status: "pending",
    createdAt: new Date().toISOString(),
  },
];

interface WealthState {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  recurring: RecurringBill[];
  ious: Iou[];
  installments: Installment[];
  customCategories: CustomCategory[];
  exchangeRates: ExchangeRates;
  ratesUpdatedAt: string | null;
  monthlyBudgetTarget: number;
  lastBackupDate: string | null;
  transactionsSinceLastBackup: number;
  privacyMode: boolean;
  isDemoData: boolean;
  settings: AppSettings;

  // Actions - Core
  togglePrivacyMode: () => void;
  updateSettings: (updates: Partial<AppSettings>) => void;
  dismissDemoMode: () => void;
  startFresh: () => void;

  // Custom Categories
  addCustomCategory: (cat: Omit<CustomCategory, "id">) => void;
  deleteCustomCategory: (id: string) => void;

  // Accounts
  addAccount: (account: Omit<Account, "id" | "createdAt">) => void;
  updateAccount: (id: string, updates: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
  reconcileAccountBalance: (
    accountId: string,
    actualBalance: number,
    note?: string,
  ) => void;

  // Transactions
  addTransaction: (tx: Omit<Transaction, "id" | "createdAt">) => void;
  updateTransaction: (
    id: string,
    updates: Omit<Transaction, "id" | "createdAt">,
  ) => void;
  deleteTransaction: (id: string) => void;
  stopRecurringTransaction: (id: string) => void;

  // Budgets
  addBudget: (budget: Omit<Budget, "id" | "createdAt">) => void;
  updateBudget: (id: string, updates: Partial<Budget>) => void;
  deleteBudget: (id: string) => void;

  // Savings Goals
  addSavingsGoal: (goal: Omit<SavingsGoal, "id" | "createdAt">) => void;
  updateSavingsGoal: (id: string, updates: Partial<SavingsGoal>) => void;
  deleteSavingsGoal: (id: string) => void;
  /** When the goal has a linked account and `fromAccountId` is given, the amount is transferred into it. */
  contributeSavingsGoal: (
    id: string,
    amount: number,
    fromAccountId?: string,
  ) => void;

  // Recurring & Subscriptions
  addRecurringBill: (bill: Omit<RecurringBill, "id" | "createdAt">) => void;
  updateRecurring: (id: string, updates: Partial<RecurringBill>) => void;
  toggleRecurringStatus: (id: string) => void;
  deleteRecurringBill: (id: string) => void;
  markBillAsPaid: (id: string, customDate?: string) => void;

  // Installments / BNPL
  addInstallment: (
    plan: Omit<Installment, "id" | "createdAt" | "status">,
  ) => void;
  updateInstallment: (id: string, updates: Partial<Installment>) => void;
  deleteInstallment: (id: string) => void;
  payInstallment: (id: string, customDate?: string) => void;

  // IOUs (Lent / Borrowed)
  addIou: (
    iou: Omit<Iou, "id" | "createdAt" | "status">,
    deductFromAccount?: boolean,
  ) => void;
  updateIou: (id: string, updates: Partial<Iou>) => void;
  /** When `reverseTransactions` is true the IOU's ledger entries are deleted and balances restored. */
  deleteIou: (id: string, reverseTransactions?: boolean) => void;
  settleIou: (
    id: string,
    targetAccountId?: string,
    partialAmount?: number,
  ) => void;

  // Multi-Currency & Gold Asset Vault
  updateExchangeRates: (rates: Partial<ExchangeRates>) => void;

  // Safe-To-Spend Daily Engine
  setMonthlyBudgetTarget: (target: number) => void;
  getSafeToSpend: () => SafeToSpendResult;

  // Backup Indicator
  recordBackup: () => void;
  isBackupNeeded: () => boolean;

  // Data
  importData: (data: {
    accounts: Account[];
    transactions: Transaction[];
    budgets?: Budget[];
    savingsGoals?: SavingsGoal[];
    recurring?: RecurringBill[];
    ious?: Iou[];
    installments?: Installment[];
    customCategories?: CustomCategory[];
    exchangeRates?: ExchangeRates;
    monthlyBudgetTarget?: number;
    lastBackupDate?: string | null;
    settings?: Partial<AppSettings>;
  }) => void;
  clearAll: () => void;

  // Computed helpers
  getNetWorthBreakdown: () => NetWorthBreakdown;
  getAccountById: (id: string) => Account | undefined;
  getAccount30DayNetFlow: (accountId: string) => number;
  processRecurringTransactions: () => void;
}

/** Keeps foreign-currency / gold unit balances in sync with their base balance. */
function syncUnitBalances(accounts: Account[]): Account[] {
  return accounts.map((acc) =>
    acc.exchangeRateToBase && acc.exchangeRateToBase > 0
      ? { ...acc, unitBalance: acc.balance / acc.exchangeRateToBase }
      : acc,
  );
}

/** Returns accounts with the balance effect of `tx` undone. */
function reverseTransactionEffect(
  accounts: Account[],
  tx: Transaction,
): Account[] {
  const creditAmount = tx.toAmount ?? tx.amount;
  return syncUnitBalances(
    accounts.map((acc) => {
      if (tx.type === "income" && acc.id === tx.accountId) {
        return { ...acc, balance: acc.balance - tx.amount };
      }
      if (tx.type === "expense" && acc.id === tx.accountId) {
        return { ...acc, balance: acc.balance + tx.amount };
      }
      if (tx.type === "transfer") {
        if (acc.id === tx.accountId)
          return { ...acc, balance: acc.balance + tx.amount };
        if (acc.id === tx.toAccountId)
          return { ...acc, balance: acc.balance - creditAmount };
      }
      return acc;
    }),
  );
}

const isSettlementTx = (tx: Transaction) =>
  tx.category.startsWith("Settlement");

function buildCurrencyByAccount(accounts: Account[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const a of accounts) {
    map[a.id] = getAccountBalanceCurrency(a);
  }
  return map;
}

/** Warn when the budget for the just-spent category crosses 80% or 100% */
function checkBudgetAlerts(
  budgets: Budget[],
  transactions: Transaction[],
  accounts: Account[],
  exchangeRates: ExchangeRates,
  category: string,
  monthStartsOnDay = 1,
) {
  const cycle = getFinancialCycle(new Date(), monthStartsOnDay);
  const accMap = new Map(accounts.map((a) => [a.id, a]));

  const spending: Record<string, number> = {};
  transactions
    .filter(
      (tx) =>
        tx.type === "expense" &&
        cycle.isDateInCycle(tx.date) &&
        !tx.isIou &&
        !tx.isReconciliation,
    )
    .forEach((tx) => {
      const baseAmt = tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates);
      if (baseAmt !== null) {
        spending[tx.category] = (spending[tx.category] ?? 0) + baseAmt;
      }
    });

  const { addToast } = useToastStore.getState();

  for (const b of budgets) {
    if (b.category !== category) continue;
    const rate = resolveExchangeRate(b.currency, exchangeRates);
    if (rate === null) continue;
    const spentBase = spending[b.category] ?? 0;
    const spent = spentBase / rate;
    const pct = b.limit > 0 ? (spent / b.limit) * 100 : 0;
    if (pct >= 100) {
      addToast({
        type: "error",
        message: `⚠️ Budget exceeded! "${b.category}" is at ${Math.round(pct)}% (${b.currency} ${spent.toFixed(0)} / ${b.limit.toFixed(0)})`,
        duration: 6000,
      });
    } else if (pct >= 80) {
      addToast({
        type: "warning",
        message: `⚡ "${b.category}" budget is at ${Math.round(pct)}% — getting close to the limit!`,
        duration: 5000,
      });
    }
  }
}

/** Pure migration function for persisted Walleteer wealth state (exported for unit tests). */
export function migrateWealthState(persistedState: unknown, version: number): unknown {
  if (!persistedState || typeof persistedState !== "object") {
    return persistedState;
  }
  const state = persistedState as Record<string, unknown>;
  const existingSettings =
    (state.settings as Record<string, unknown>) ?? {};
  const migrated: Record<string, unknown> = {
    ...state,
    recurring: Array.isArray(state.recurring) ? state.recurring : [],
    ious: Array.isArray(state.ious) ? state.ious : [],
    installments: Array.isArray(state.installments) ? state.installments : [],
    customCategories: Array.isArray(state.customCategories)
      ? state.customCategories
      : [],
    ratesUpdatedAt: state.ratesUpdatedAt ?? null,
    exchangeRates: {
      ...DEFAULT_EXCHANGE_RATES,
      ...((state.exchangeRates as Record<string, number>) || {}),
    },
    monthlyBudgetTarget: state.monthlyBudgetTarget ?? 0,
    lastBackupDate: state.lastBackupDate ?? null,
    transactionsSinceLastBackup: state.transactionsSinceLastBackup ?? 0,
    isDemoData: state.isDemoData ?? false,
    settings: {
      ...DEFAULT_SETTINGS,
      ...existingSettings,
    },
  };
  // v2 → v3: migrate date format default + defaultCurrency
  if (version < 3) {
    migrated.settings = {
      ...DEFAULT_SETTINGS,
      ...existingSettings,
      dateFormat: "MMM D, YYYY",
      defaultCurrency: "EGP",
    };
  }
  return migrated;
}

export const useStore = create<WealthState>()(
  persist(
    (set, get) => ({
      accounts: DEMO_ACCOUNTS,
      transactions: DEMO_TRANSACTIONS,
      budgets: [],
      savingsGoals: [],
      recurring: INITIAL_RECURRING,
      ious: INITIAL_IOUS,
      installments: [],
      customCategories: [],
      exchangeRates: DEFAULT_EXCHANGE_RATES,
      ratesUpdatedAt: null,
      monthlyBudgetTarget: 0,
      lastBackupDate: null,
      transactionsSinceLastBackup: 0,
      privacyMode: false,
      isDemoData: true,
      settings: DEFAULT_SETTINGS,

      togglePrivacyMode: () => set((s) => ({ privacyMode: !s.privacyMode })),

      dismissDemoMode: () => set({ isDemoData: false }),

      startFresh: () => {
        set({
          accounts: [],
          transactions: [],
          budgets: [],
          savingsGoals: [],
          recurring: [],
          ious: [],
          installments: [],
          monthlyBudgetTarget: 0,
          lastBackupDate: null,
          transactionsSinceLastBackup: 0,
          isDemoData: false,
        });
        useToastStore.getState().addToast({
          type: "success",
          message: "Sample data cleared! Add your first account to begin.",
        });
      },

      addCustomCategory: (cat) => {
        const trimmed = cat.name.trim();
        if (!trimmed) return;
        const exists = get().customCategories.some(
          (c) =>
            c.name.toLowerCase() === trimmed.toLowerCase() &&
            c.type === cat.type,
        );
        if (exists) return;
        set((s) => ({
          customCategories: [
            ...s.customCategories,
            { ...cat, name: trimmed, id: generateId() },
          ],
        }));
      },

      deleteCustomCategory: (id) => {
        set((s) => ({
          customCategories: s.customCategories.filter((c) => c.id !== id),
        }));
      },

      updateSettings: (updates) => {
        set((s) => {
          const next = { ...s.settings, ...updates };
          if (updates.dateFormat) {
            setDateFormatPreference(next.dateFormat);
          }
          if (updates.notificationsEnabled !== undefined) {
            NotificationService.syncAllBillReminders(
              s.recurring,
              next.notificationsEnabled,
              buildCurrencyByAccount(s.accounts),
            ).catch(() => {});
          }
          return { settings: next };
        });
      },

      addAccount: (account) => {
        const newAccount: Account = {
          ...account,
          id: generateId(),
          createdAt: new Date().toISOString(),
        };
        // Auto calculate balance from units & exchange rates if foreign or gold
        if (
          newAccount.assetType &&
          newAccount.assetType !== "standard" &&
          newAccount.unitBalance !== undefined &&
          newAccount.exchangeRateToBase !== undefined
        ) {
          newAccount.balance =
            newAccount.unitBalance * newAccount.exchangeRateToBase;
        }

        set((s) => ({ accounts: [...s.accounts, newAccount] }));
      },

      updateAccount: (id, updates) => {
        set((s) => ({
          accounts: s.accounts.map((a) => {
            if (a.id !== id) return a;
            const updated = { ...a, ...updates };
            if (
              updated.assetType &&
              updated.assetType !== "standard" &&
              updated.unitBalance !== undefined &&
              updated.exchangeRateToBase !== undefined
            ) {
              updated.balance =
                updated.unitBalance * updated.exchangeRateToBase;
            }
            return updated;
          }),
        }));
      },

      deleteAccount: (id) => {
        set((s) => {
          let accounts = s.accounts.filter((a) => a.id !== id);
          // Transfers touching the deleted account are removed, so restore the other side
          for (const tx of s.transactions) {
            if (
              tx.type === "transfer" &&
              (tx.accountId === id || tx.toAccountId === id)
            ) {
              accounts = reverseTransactionEffect(accounts, tx);
            }
          }
          return {
            accounts,
            transactions: s.transactions.filter(
              (t) => t.accountId !== id && t.toAccountId !== id,
            ),
            recurring: s.recurring.filter((r) => r.accountId !== id),
            ious: s.ious.filter((i) => i.accountId !== id),
            installments: s.installments.filter((inst) => inst.accountId !== id),
            savingsGoals: s.savingsGoals.map((g) =>
              g.accountId === id ? { ...g, accountId: undefined } : g,
            ),
            budgets: s.budgets.map((b) =>
              b.accountId === id ? { ...b, accountId: undefined } : b,
            ),
          };
        });
      },

      reconcileAccountBalance: (accountId, actualBalance, note) => {
        const account = get().accounts.find((a) => a.id === accountId);
        if (!account) return;

        const diff = actualBalance - account.balance;
        if (Math.abs(diff) < 0.001) return; // No difference

        const today = todayISO();
        const isPositive = diff > 0;

        const reconciliationTx: Omit<Transaction, "id" | "createdAt"> = {
          type: isPositive ? "income" : "expense",
          amount: Math.abs(diff),
          category: "Adjustment",
          note: note || "Balance Reconciliation",
          date: today,
          accountId,
          isReconciliation: true,
        };

        // Adding this transaction will update account.balance automatically
        get().addTransaction(reconciliationTx);

        // Also adjust unitBalance if account is foreign currency or gold
        if (
          account.assetType &&
          account.assetType !== "standard" &&
          account.exchangeRateToBase &&
          account.exchangeRateToBase > 0
        ) {
          const newUnits = actualBalance / account.exchangeRateToBase;
          get().updateAccount(accountId, { unitBalance: newUnits });
        }

        useToastStore.getState().addToast({
          type: "success",
          message: `Balance reconciled for ${account.name} (Diff: ${diff > 0 ? "+" : ""}${diff.toFixed(2)} ${getAccountBalanceCurrency(account)})`,
        });
      },

      addTransaction: (tx) => {
        if (!Number.isFinite(tx.amount) || tx.amount < 0) return;

        // Guard against self-transfers or missing destination account
        if (tx.type === "transfer") {
          if (!tx.toAccountId || tx.toAccountId === tx.accountId) {
            useToastStore.getState().addToast({
              type: "warning",
              message: "Transfer source and destination accounts must be different.",
            });
            return;
          }
        }

        const stateBefore = get();
        let computedToAmount = tx.toAmount;
        if (tx.type === "transfer" && tx.toAccountId && computedToAmount === undefined) {
          const fromAcc = stateBefore.accounts.find((a) => a.id === tx.accountId);
          const toAcc = stateBefore.accounts.find((a) => a.id === tx.toAccountId);
          const converted = convertTransferAmount(
            tx.amount,
            fromAcc,
            toAcc,
            stateBefore.exchangeRates,
          );
          if (!Number.isFinite(converted)) {
            useToastStore.getState().addToast({
              type: "error",
              message:
                "Missing exchange rate for cross-currency transfer. Update Exchange Rates or enter the destination amount manually.",
            });
            return;
          }
          if (converted !== tx.amount) {
            computedToAmount = converted;
          }
        }

        const newTx: Transaction = {
          ...tx,
          ...(computedToAmount !== undefined ? { toAmount: computedToAmount } : {}),
          id: generateId(),
          createdAt: new Date().toISOString(),
        };

        const creditAmount = newTx.toAmount ?? newTx.amount;

        set((s) => {
          const accounts = s.accounts.map((acc) => {
            if (newTx.type === "income" && acc.id === newTx.accountId) {
              const newBalance = acc.balance + newTx.amount;
              const unitBalance =
                acc.exchangeRateToBase && acc.exchangeRateToBase > 0
                  ? newBalance / acc.exchangeRateToBase
                  : acc.unitBalance;
              return { ...acc, balance: newBalance, unitBalance };
            }
            if (newTx.type === "expense" && acc.id === newTx.accountId) {
              const newBalance = acc.balance - newTx.amount;
              const unitBalance =
                acc.exchangeRateToBase && acc.exchangeRateToBase > 0
                  ? newBalance / acc.exchangeRateToBase
                  : acc.unitBalance;
              return { ...acc, balance: newBalance, unitBalance };
            }
            if (newTx.type === "transfer") {
              if (acc.id === newTx.accountId) {
                const newBalance = acc.balance - newTx.amount;
                const unitBalance =
                  acc.exchangeRateToBase && acc.exchangeRateToBase > 0
                    ? newBalance / acc.exchangeRateToBase
                    : acc.unitBalance;
                return { ...acc, balance: newBalance, unitBalance };
              }
              if (acc.id === newTx.toAccountId) {
                const newBalance = acc.balance + creditAmount;
                const unitBalance =
                  acc.exchangeRateToBase && acc.exchangeRateToBase > 0
                    ? newBalance / acc.exchangeRateToBase
                    : acc.unitBalance;
                return { ...acc, balance: newBalance, unitBalance };
              }
            }
            return acc;
          });

          return {
            accounts,
            transactions: [newTx, ...s.transactions],
            transactionsSinceLastBackup: s.transactionsSinceLastBackup + 1,
          };
        });

        // Check budget alerts after expense (unless it's an IOU or reconciliation)
        if (tx.type === "expense" && !tx.isIou && !tx.isReconciliation) {
          const { budgets, transactions, accounts, exchangeRates, settings } =
            get();
          checkBudgetAlerts(
            budgets,
            transactions,
            accounts,
            exchangeRates,
            tx.category,
            settings.monthStartsOnDay || 1,
          );
        }
      },

      updateTransaction: (id, updates) => {
        const { transactions, accounts: currentAccounts, exchangeRates } = get();
        const oldTx = transactions.find((t) => t.id === id);
        if (!oldTx) return;
        if (!Number.isFinite(updates.amount) || updates.amount < 0) return;

        if (updates.type === "transfer") {
          if (!updates.toAccountId || updates.toAccountId === updates.accountId) {
            useToastStore.getState().addToast({
              type: "warning",
              message: "Transfer source and destination accounts must be different.",
            });
            return;
          }
        }

        let nextToAmount = updates.toAmount;
        if (
          updates.type === "transfer" &&
          updates.toAccountId &&
          nextToAmount === undefined
        ) {
          const fromAcc = currentAccounts.find((a) => a.id === updates.accountId);
          const toAcc = currentAccounts.find((a) => a.id === updates.toAccountId);
          const converted = convertTransferAmount(
            updates.amount,
            fromAcc,
            toAcc,
            exchangeRates,
          );
          if (!Number.isFinite(converted)) {
            useToastStore.getState().addToast({
              type: "error",
              message:
                "Missing exchange rate for cross-currency transfer. Update Exchange Rates or enter the destination amount manually.",
            });
            return;
          }
          if (converted !== updates.amount) {
            nextToAmount = converted;
          }
        }
        const nextCreditAmount = nextToAmount ?? updates.amount;
        const oldCreditAmount = oldTx.toAmount ?? oldTx.amount;

        set((s) => {
          // Revert old effect
          let accounts = s.accounts.map((acc) => {
            if (oldTx.type === "income" && acc.id === oldTx.accountId) {
              return { ...acc, balance: acc.balance - oldTx.amount };
            }
            if (oldTx.type === "expense" && acc.id === oldTx.accountId) {
              return { ...acc, balance: acc.balance + oldTx.amount };
            }
            if (oldTx.type === "transfer") {
              if (acc.id === oldTx.accountId)
                return { ...acc, balance: acc.balance + oldTx.amount };
              if (acc.id === oldTx.toAccountId)
                return { ...acc, balance: acc.balance - oldCreditAmount };
            }
            return acc;
          });

          // Apply new effect
          accounts = accounts.map((acc) => {
            if (updates.type === "income" && acc.id === updates.accountId) {
              return { ...acc, balance: acc.balance + updates.amount };
            }
            if (updates.type === "expense" && acc.id === updates.accountId) {
              return { ...acc, balance: acc.balance - updates.amount };
            }
            if (updates.type === "transfer") {
              if (acc.id === updates.accountId)
                return { ...acc, balance: acc.balance - updates.amount };
              if (acc.id === updates.toAccountId)
                return { ...acc, balance: acc.balance + nextCreditAmount };
            }
            return acc;
          });

          // Keep unit balances synced if foreign
          accounts = syncUnitBalances(accounts);

          const updatedTransactions = s.transactions.map((t) =>
            t.id === id
              ? {
                  ...t,
                  ...updates,
                  toAmount:
                    updates.type === "transfer" ? nextToAmount : undefined,
                }
              : t,
          );

          return { accounts, transactions: updatedTransactions };
        });
      },

      deleteTransaction: (id) => {
        const { transactions, accounts, exchangeRates } = get();
        const tx = transactions.find((t) => t.id === id);
        if (!tx) return;

        set((s) => ({
          accounts: reverseTransactionEffect(s.accounts, tx),
          transactions: s.transactions.filter((t) => t.id !== id),
          // Deleting a settlement entry re-opens / restores ONLY the deleted settlement's portion
          ious:
            tx.iouId && isSettlementTx(tx)
              ? s.ious.map((i) => {
                  if (i.id !== tx.iouId) return i;
                  const txAcc = accounts.find((a) => a.id === tx.accountId);
                  const iouAcc = accounts.find((a) => a.id === i.accountId);
                  const convertedBack = convertTransferAmount(
                    tx.amount,
                    txAcc,
                    iouAcc,
                    exchangeRates,
                  );
                  const deltaInIouCur = Number.isFinite(convertedBack)
                    ? convertedBack
                    : tx.amount;
                  const restored =
                    i.status === "settled"
                      ? Math.min(i.originalAmount ?? deltaInIouCur, deltaInIouCur)
                      : Math.min(
                          i.originalAmount ?? i.amount + deltaInIouCur,
                          Math.round((i.amount + deltaInIouCur) * 100) / 100,
                        );
                  return {
                    ...i,
                    amount: restored,
                    status: "pending" as const,
                    settledDate: undefined,
                  };
                })
              : s.ious,
        }));
      },

      stopRecurringTransaction: (id) => {
        set((s) => ({
          transactions: s.transactions.map((t) =>
            t.id === id
              ? {
                  ...t,
                  isRecurring: false,
                  recurrenceFrequency: undefined,
                  recurrenceEndDate: undefined,
                }
              : t,
          ),
        }));
        useToastStore.getState().addToast({
          type: "info",
          message: "Auto-recurring schedule stopped",
        });
      },

      // Budgets
      addBudget: (budget) => {
        const newBudget: Budget = {
          ...budget,
          id: generateId(),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ budgets: [...s.budgets, newBudget] }));
      },

      updateBudget: (id, updates) => {
        set((s) => ({
          budgets: s.budgets.map((b) =>
            b.id === id ? { ...b, ...updates } : b,
          ),
        }));
      },

      deleteBudget: (id) => {
        set((s) => ({ budgets: s.budgets.filter((b) => b.id !== id) }));
      },

      // Savings Goals
      addSavingsGoal: (goal) => {
        const newGoal: SavingsGoal = {
          ...goal,
          id: generateId(),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ savingsGoals: [...s.savingsGoals, newGoal] }));
      },

      updateSavingsGoal: (id, updates) => {
        set((s) => ({
          savingsGoals: s.savingsGoals.map((g) =>
            g.id === id ? { ...g, ...updates } : g,
          ),
        }));
      },

      deleteSavingsGoal: (id) => {
        set((s) => ({
          savingsGoals: s.savingsGoals.filter((g) => g.id !== id),
        }));
      },

      contributeSavingsGoal: (id, amount, fromAccountId) => {
        const goal = get().savingsGoals.find((g) => g.id === id);
        if (!goal || !Number.isFinite(amount) || amount <= 0) return;

        if (
          fromAccountId &&
          goal.accountId &&
          fromAccountId !== goal.accountId
        ) {
          const fromAcc = get().accounts.find((a) => a.id === fromAccountId);
          const toAcc = get().accounts.find((a) => a.id === goal.accountId);
          const rates = get().exchangeRates;
          const fromCur = getAccountBalanceCurrency(fromAcc);
          const toCur = getAccountBalanceCurrency(toAcc);

          const transferFromAmount =
            goal.currency === fromCur
              ? amount
              : convertTransferAmount(
                  amount,
                  { currency: goal.currency },
                  { currency: fromCur },
                  rates,
                );
          const transferToAmount =
            goal.currency === toCur
              ? amount
              : convertTransferAmount(
                  amount,
                  { currency: goal.currency },
                  { currency: toCur },
                  rates,
                );

          if (
            !Number.isFinite(transferFromAmount) ||
            !Number.isFinite(transferToAmount)
          ) {
            useToastStore.getState().addToast({
              type: "error",
              message: `Missing exchange rate for ${goal.currency} savings contribution`,
            });
            return;
          }

          set((s) => ({
            savingsGoals: s.savingsGoals.map((g) =>
              g.id === id
                ? { ...g, currentAmount: g.currentAmount + amount }
                : g,
            ),
          }));

          get().addTransaction({
            type: "transfer",
            amount: transferFromAmount,
            toAmount: transferToAmount,
            category: "Transfer",
            note: `Savings goal: ${goal.name}`,
            date: todayISO(),
            accountId: fromAccountId,
            toAccountId: goal.accountId,
          });
          return;
        }

        set((s) => ({
          savingsGoals: s.savingsGoals.map((g) =>
            g.id === id ? { ...g, currentAmount: g.currentAmount + amount } : g,
          ),
        }));
      },

      // Recurring Bills & Subscriptions
      addRecurringBill: (bill) => {
        const newBill: RecurringBill = {
          ...bill,
          id: generateId(),
          status: bill.status || "active",
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ recurring: [...s.recurring, newBill] }));
        const cur = getAccountBalanceCurrency(
          get().accounts.find((a) => a.id === bill.accountId),
        );
        if (get().settings.notificationsEnabled !== false) {
          NotificationService.scheduleBillReminder(newBill, cur).catch(() => {});
        }
        useToastStore.getState().addToast({
          type: "success",
          message: `Recurring bill "${bill.name}" added successfully`,
        });
      },

      updateRecurring: (id, updates) => {
        set((s) => ({
          recurring: s.recurring.map((r) =>
            r.id === id
              ? {
                  ...r,
                  ...updates,
                  // A manually edited due date resets the month-end anchor
                  ...(updates.nextDueDate && updates.anchorDay === undefined
                    ? { anchorDay: undefined }
                    : {}),
                }
              : r,
          ),
        }));
        const updated = get().recurring.find((r) => r.id === id);
        if (updated && get().settings.notificationsEnabled !== false) {
          const cur = getAccountBalanceCurrency(
            get().accounts.find((a) => a.id === updated.accountId),
          );
          NotificationService.scheduleBillReminder(updated, cur).catch(() => {});
        }
        useToastStore.getState().addToast({
          type: "info",
          message: `Recurring commitment updated`,
        });
      },

      toggleRecurringStatus: (id) => {
        const bill = get().recurring.find((r) => r.id === id);
        if (!bill) return;
        const currentStatus = bill.status ?? "active";
        const nextStatus = currentStatus === "active" ? "paused" : "active";
        set((s) => ({
          recurring: s.recurring.map((r) =>
            r.id === id ? { ...r, status: nextStatus } : r,
          ),
        }));
        if (nextStatus === "active" && get().settings.notificationsEnabled !== false) {
          const cur = getAccountBalanceCurrency(
            get().accounts.find((a) => a.id === bill.accountId),
          );
          NotificationService.scheduleBillReminder(
            { ...bill, status: "active" },
            cur,
          ).catch(() => {});
        } else {
          NotificationService.cancelBillReminder(bill.id).catch(() => {});
        }
        useToastStore.getState().addToast({
          type: "info",
          message: `"${bill.name}" is now ${nextStatus === "active" ? "Active" : "Paused"}`,
        });
      },

      deleteRecurringBill: (id) => {
        NotificationService.cancelBillReminder(id).catch(() => {});
        set((s) => ({
          recurring: s.recurring.filter((r) => r.id !== id),
        }));
        useToastStore.getState().addToast({
          type: "info",
          message: "Commitment deleted",
        });
      },

      markBillAsPaid: (id, customDate) => {
        const bill = get().recurring.find((r) => r.id === id);
        if (!bill || bill.status === "paused") return;

        const today = todayISO();
        const date = customDate || today;

        // 1. Log transaction into chosen account
        get().addTransaction({
          type: bill.type,
          amount: bill.amount,
          category: bill.category,
          note: `Recurring: ${bill.name} (Auto-logged)`,
          date,
          accountId: bill.accountId,
        });

        // 2. Advance the due date by at least one cycle, catching up if it was overdue
        const anchorDay =
          bill.anchorDay ?? parseLocalDate(bill.nextDueDate).getDate();
        let nextDate = nextRecurrenceDate(
          bill.nextDueDate,
          bill.frequency,
          anchorDay,
        );
        let skipped = 0;
        while (nextDate <= today && skipped < 120) {
          nextDate = nextRecurrenceDate(nextDate, bill.frequency, anchorDay);
          skipped++;
        }
        set((s) => ({
          recurring: s.recurring.map((r) =>
            r.id === id
              ? { ...r, nextDueDate: nextDate, lastPaidDate: date, anchorDay }
              : r,
          ),
        }));

        const updatedBill = get().recurring.find((r) => r.id === id);
        if (updatedBill && get().settings.notificationsEnabled !== false) {
          const cur = getAccountBalanceCurrency(
            get().accounts.find((a) => a.id === updatedBill.accountId),
          );
          NotificationService.scheduleBillReminder(updatedBill, cur).catch(
            () => {},
          );
        }

        useToastStore.getState().addToast({
          type: "success",
          message:
            `${bill.type === "income" ? "Received" : "Paid"} "${bill.name}". Next due ${nextDate}` +
            (skipped > 0
              ? ` (skipped ${skipped} missed cycle${skipped > 1 ? "s" : ""})`
              : ""),
        });
      },

      // Installments / BNPL Tracker
      addInstallment: (plan) => {
        const paid = Math.max(0, Math.min(plan.paidMonths, plan.totalMonths));
        const newPlan: Installment = {
          ...plan,
          paidMonths: paid,
          status: paid >= plan.totalMonths ? "completed" : "active",
          id: generateId(),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ installments: [newPlan, ...s.installments] }));
        useToastStore.getState().addToast({
          type: "success",
          message: `Installment plan "${plan.name}" added`,
        });
      },

      updateInstallment: (id, updates) => {
        set((s) => ({
          installments: s.installments.map((inst) => {
            if (inst.id !== id) return inst;
            const merged = { ...inst, ...updates };
            const clampedPaid = Math.max(
              0,
              Math.min(merged.paidMonths, merged.totalMonths),
            );
            return {
              ...merged,
              paidMonths: clampedPaid,
              status:
                clampedPaid >= merged.totalMonths ? "completed" : "active",
            };
          }),
        }));
      },

      deleteInstallment: (id) => {
        set((s) => ({
          installments: s.installments.filter((inst) => inst.id !== id),
        }));
        useToastStore.getState().addToast({
          type: "info",
          message: "Installment plan removed",
        });
      },

      payInstallment: (id, customDate) => {
        const inst = get().installments.find((i) => i.id === id);
        if (!inst || inst.status === "completed") return;

        const today = todayISO();
        const date = customDate || today;
        const nextPaid = inst.paidMonths + 1;
        const isDone = nextPaid >= inst.totalMonths;

        get().addTransaction({
          type: "expense",
          amount: inst.monthlyAmount,
          category: inst.category || "Debt & Loan Payments",
          note: `Installment (${nextPaid}/${inst.totalMonths}): ${inst.name}${inst.provider ? ` · ${inst.provider}` : ""}`,
          date,
          accountId: inst.accountId,
        });

        const anchorDay =
          inst.anchorDay ?? parseLocalDate(inst.nextDueDate).getDate();
        const nextDate = nextRecurrenceDate(
          inst.nextDueDate,
          "monthly",
          anchorDay,
        );

        set((s) => ({
          installments: s.installments.map((item) =>
            item.id === id
              ? {
                  ...item,
                  paidMonths: nextPaid,
                  nextDueDate: nextDate,
                  lastPaidDate: date,
                  anchorDay,
                  status: isDone ? "completed" : "active",
                }
              : item,
          ),
        }));

        useToastStore.getState().addToast({
          type: "success",
          message: isDone
            ? `🎉 Final installment paid for "${inst.name}"! Plan completed.`
            : `Paid installment ${nextPaid}/${inst.totalMonths} for "${inst.name}"`,
        });
      },

      // IOUs: Split, Lent & Borrowed
      addIou: (iou, deductFromAccount = true) => {
        const newId = generateId();
        const newIou: Iou = {
          ...iou,
          id: newId,
          status: "pending",
          createdAt: new Date().toISOString(),
        };

        set((s) => ({ ious: [newIou, ...s.ious] }));

        // Deduct from account if lent, or deposit if borrowed
        if (deductFromAccount && iou.accountId) {
          const today = todayISO();
          if (iou.type === "lent") {
            // Deduct from account balance, marked as IOU so excluded from personal spending categories
            get().addTransaction({
              type: "expense",
              amount: iou.amount,
              category: "Lent",
              note: `Lent to ${iou.personName}${iou.note ? ` - ${iou.note}` : ""}`,
              date: today,
              accountId: iou.accountId,
              isIou: true,
              iouId: newId,
            });
          } else if (iou.type === "borrowed") {
            // Add cash to account
            get().addTransaction({
              type: "income",
              amount: iou.amount,
              category: "Other",
              note: `Borrowed from ${iou.personName}${iou.note ? ` - ${iou.note}` : ""}`,
              date: today,
              accountId: iou.accountId,
              isIou: true,
              iouId: newId,
            });
          }
        }

        const cur = getAccountBalanceCurrency(
          get().accounts.find((a) => a.id === iou.accountId),
        );
        useToastStore.getState().addToast({
          type: "success",
          message: `IOU record created for ${iou.personName} (${iou.amount.toLocaleString()} ${cur})`,
        });
      },

      updateIou: (id, updates) => {
        set((s) => ({
          ious: s.ious.map((i) => (i.id === id ? { ...i, ...updates } : i)),
        }));
      },

      deleteIou: (id, reverseTransactions = false) => {
        const linked = get().transactions.filter((t) => t.iouId === id);
        set((s) => ({
          ious: s.ious.filter((i) => i.id !== id),
        }));
        if (reverseTransactions) {
          for (const tx of linked) get().deleteTransaction(tx.id);
        }
      },

      settleIou: (id, targetAccountId, partialAmount) => {
        const { ious, accounts, exchangeRates } = get();
        const iou = ious.find((i) => i.id === id);
        if (!iou || iou.status === "settled") return;

        if (partialAmount !== undefined) {
          if (!Number.isFinite(partialAmount) || partialAmount <= 0) return;
        }

        const settleAccountId = targetAccountId || iou.accountId;
        const iouAcc = accounts.find((a) => a.id === iou.accountId);
        const settleAcc = accounts.find((a) => a.id === settleAccountId);
        const today = todayISO();
        const settleCur = getAccountBalanceCurrency(settleAcc);

        const payAmountInIouCur =
          partialAmount !== undefined
            ? Math.min(partialAmount, iou.amount)
            : iou.amount;

        if (!(payAmountInIouCur > 0)) return;

        // Convert into settlement account currency if settling in a different currency
        const txAmount = convertTransferAmount(
          payAmountInIouCur,
          iouAcc,
          settleAcc,
          exchangeRates,
        );
        if (!Number.isFinite(txAmount) || txAmount <= 0) {
          useToastStore.getState().addToast({
            type: "error",
            message:
              "Missing exchange rate for cross-currency IOU settlement. Update Exchange Rates first.",
          });
          return;
        }

        const remaining = Math.max(
          0,
          Math.round((iou.amount - payAmountInIouCur) * 100) / 100,
        );
        const isFull = remaining < 0.01;

        set((s) => ({
          ious: s.ious.map((i) => {
            if (i.id !== id) return i;
            return {
              ...i,
              originalAmount: i.originalAmount ?? i.amount,
              amount: isFull ? i.originalAmount ?? i.amount : remaining,
              status: isFull ? "settled" : "pending",
              settledDate: isFull ? today : undefined,
            };
          }),
        }));

        // Return money / pay back
        if (iou.type === "lent") {
          get().addTransaction({
            type: "income",
            amount: txAmount,
            category: "Settlement",
            note: isFull
              ? `Settlement from ${iou.personName}`
              : `Partial settlement from ${iou.personName} (${remaining.toLocaleString()} left)`,
            date: today,
            accountId: settleAccountId,
            isIou: true,
            iouId: id,
          });
          useToastStore.getState().addToast({
            type: "success",
            message: isFull
              ? `Settled! Received ${txAmount.toLocaleString()} ${settleCur} back from ${iou.personName}`
              : `Partial payment received (${txAmount.toLocaleString()} ${settleCur}). Remaining: ${remaining.toLocaleString()} ${getAccountBalanceCurrency(iouAcc)}`,
          });
        } else {
          get().addTransaction({
            type: "expense",
            amount: txAmount,
            category: "Settlement",
            note: isFull
              ? `Repaid debt to ${iou.personName}`
              : `Partial repayment to ${iou.personName} (${remaining.toLocaleString()} left)`,
            date: today,
            accountId: settleAccountId,
            isIou: true,
            iouId: id,
          });
          useToastStore.getState().addToast({
            type: "success",
            message: isFull
              ? `Settled! Repaid ${txAmount.toLocaleString()} ${settleCur} to ${iou.personName}`
              : `Partial payment made (${txAmount.toLocaleString()} ${settleCur}). Remaining: ${remaining.toLocaleString()} ${getAccountBalanceCurrency(iouAcc)}`,
          });
        }
      },

      updateExchangeRates: (rates) => {
        const sanitized: Record<string, number> = {};
        for (const [k, v] of Object.entries(rates)) {
          if (typeof v === "number" && Number.isFinite(v) && v > 0) {
            sanitized[k.toUpperCase()] = v;
          }
        }
        if (Object.keys(sanitized).length === 0) return;

        set((s) => {
          const newRates: ExchangeRates = {
            ...s.exchangeRates,
            ...sanitized,
          };
          // Recalculate accounts that have unitBalance and matching currency/gold rate
          const updatedAccounts = s.accounts.map((acc) => {
            if (acc.assetType === "standard" || !acc.assetType) return acc;

            let currentRate = acc.exchangeRateToBase;
            if (acc.assetType === "gold_24k" && sanitized.GOLD_24K) {
              currentRate = sanitized.GOLD_24K;
            } else if (acc.assetType === "gold_21k" && sanitized.GOLD_21K) {
              currentRate = sanitized.GOLD_21K;
            } else if (acc.assetType === "foreign_currency" && acc.currency) {
              const curKey = acc.currency.toUpperCase();
              if (sanitized[curKey]) {
                currentRate = sanitized[curKey];
              }
            }

            if (currentRate && acc.unitBalance !== undefined) {
              return {
                ...acc,
                exchangeRateToBase: currentRate,
                balance: Math.round(acc.unitBalance * currentRate * 100) / 100,
              };
            }
            return acc;
          });

          return {
            exchangeRates: newRates,
            ratesUpdatedAt: new Date().toISOString(),
            accounts: updatedAccounts,
          };
        });

        useToastStore.getState().addToast({
          type: "info",
          message: "Exchange rates & asset valuations updated",
        });
      },

      // Safe-To-Spend Daily Allowance Engine
      setMonthlyBudgetTarget: (target) => {
        set({ monthlyBudgetTarget: target });
      },

      getSafeToSpend: () => {
        const {
          transactions,
          recurring,
          installments,
          accounts,
          exchangeRates,
          monthlyBudgetTarget,
          settings,
        } = get();
        const now = new Date();
        const cycle = getFinancialCycle(now, settings.monthStartsOnDay || 1);
        const accMap = new Map(accounts.map((a) => [a.id, a]));

        // 1. Cycle-to-date variable expenses in base currency (excluding transfers, IOUs & reconciliations)
        const monthToDateExpenses = transactions
          .filter(
            (tx) =>
              tx.type === "expense" &&
              cycle.isDateInCycle(tx.date) &&
              !tx.isIou &&
              !tx.isReconciliation,
          )
          .reduce((sum, tx) => {
            const val = tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates);
            return val !== null ? sum + val : sum;
          }, 0);

        // 2. Cycle-to-date income in base currency
        const monthToDateIncome = transactions
          .filter(
            (tx) =>
              tx.type === "income" &&
              cycle.isDateInCycle(tx.date) &&
              !tx.isIou &&
              !tx.isReconciliation,
          )
          .reduce((sum, tx) => {
            const val = tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates);
            return val !== null ? sum + val : sum;
          }, 0);

        // 3. Fixed Unpaid Bills + Active Installments due within the current cycle
        const upcomingRecurringBills = recurring
          .filter(
            (r) =>
              r.type === "expense" &&
              r.status !== "paused" &&
              cycle.isDateInCycle(r.nextDueDate),
          )
          .reduce((sum, r) => {
            const val = tryAmountInBase(r.amount, accMap.get(r.accountId), exchangeRates);
            return val !== null ? sum + val : sum;
          }, 0);

        const upcomingInstallments = (installments ?? [])
          .filter(
            (inst) =>
              inst.status === "active" &&
              cycle.isDateInCycle(inst.nextDueDate),
          )
          .reduce((sum, inst) => {
            const val = tryAmountInBase(
              inst.monthlyAmount,
              accMap.get(inst.accountId),
              exchangeRates,
            );
            return val !== null ? sum + val : sum;
          }, 0);

        const fixedUpcomingBills = upcomingRecurringBills + upcomingInstallments;

        // Formula: (Monthly Target Budget OR Income - Fixed Upcoming Bills - Cycle Variable Expenses) / Remaining Days
        const monthlyBase =
          monthlyBudgetTarget > 0 ? monthlyBudgetTarget : monthToDateIncome;
        const totalRemaining =
          monthlyBase - fixedUpcomingBills - monthToDateExpenses;
        const dailyAllowance = Math.round(totalRemaining / cycle.remainingDays);

        // Status classification (avoid showing "overpace" when neither target nor income/spend exists yet)
        let status: "safe" | "caution" | "overpace" = "safe";
        const benchmarkDaily =
          monthlyBase > 0 ? monthlyBase / cycle.totalDays : 0;

        if (monthlyBase <= 0 && monthToDateExpenses === 0) {
          status = "safe";
        } else if (totalRemaining <= 0 || dailyAllowance <= 0) {
          status = "overpace";
        } else if (
          benchmarkDaily > 0 &&
          dailyAllowance < benchmarkDaily * 0.75
        ) {
          status = "caution";
        }

        return {
          dailyAllowance: Math.max(0, dailyAllowance),
          totalRemaining,
          remainingDays: cycle.remainingDays,
          daysInMonth: cycle.totalDays,
          currentDay: cycle.currentDayInCycle,
          status,
          monthlyBase,
          fixedUpcomingBills,
          monthToDateExpenses,
          cycleLabel: cycle.cycleLabel,
          cycleStartDate: cycle.startDate,
          cycleEndDate: cycle.endDate,
          monthStartsOnDay: cycle.startDay,
        };
      },

      // Backup Health Tracking
      recordBackup: () => {
        set({
          lastBackupDate: new Date().toISOString(),
          transactionsSinceLastBackup: 0,
        });
      },

      isBackupNeeded: () => {
        const { lastBackupDate, transactionsSinceLastBackup, transactions } =
          get();
        if (transactions.length === 0) return false;
        if (transactionsSinceLastBackup >= 15) return true;
        if (!lastBackupDate) return transactions.length >= 5;

        const daysSinceBackup =
          (Date.now() - new Date(lastBackupDate).getTime()) /
          (1000 * 60 * 60 * 24);
        return daysSinceBackup >= 7 && transactionsSinceLastBackup > 0;
      },

      // Net Worth Breakdown
      getNetWorthBreakdown: () => {
        const {
          accounts,
          budgets,
          transactions,
          ious,
          exchangeRates,
          settings,
        } = get();
        const accMap = new Map(accounts.map((a) => [a.id, a]));
        const unpriced = new Set<string>();

        // 1. Liquid Cash vs Hard Assets (never default missing currency rates to 1:1)
        let liquidCash = 0;
        let hardAssets = 0;

        for (const acc of accounts) {
          const isHardAsset =
            acc.type === "savings" ||
            acc.type === "investment" ||
            acc.assetType === "gold_24k" ||
            acc.assetType === "gold_21k" ||
            acc.assetType === "foreign_currency";

          const baseBalance = tryAccountBalanceInBase(acc, exchangeRates);
          if (baseBalance === null) {
            unpriced.add((acc.currency || "UNKNOWN").toUpperCase());
            continue;
          }
          if (isHardAsset) {
            hardAssets += baseBalance;
          } else {
            liquidCash += baseBalance;
          }
        }

        // 2. Receivables: Pending Lent IOUs converted to base currency
        const receivables = ious
          .filter((i) => i.status === "pending" && i.type === "lent")
          .reduce((sum, i) => {
            const acc = accMap.get(i.accountId);
            const val = tryAmountInBase(i.amount, acc, exchangeRates);
            if (val === null) {
              if (acc?.currency) unpriced.add(acc.currency.toUpperCase());
              return sum;
            }
            return sum + val;
          }, 0);

        // 3. Payables: Pending Borrowed IOUs converted to base currency
        const payables = ious
          .filter((i) => i.status === "pending" && i.type === "borrowed")
          .reduce((sum, i) => {
            const acc = accMap.get(i.accountId);
            const val = tryAmountInBase(i.amount, acc, exchangeRates);
            if (val === null) {
              if (acc?.currency) unpriced.add(acc.currency.toUpperCase());
              return sum;
            }
            return sum + val;
          }, 0);

        // 4. Committed Budgets: deduct ONLY remaining unspent portion in current cycle
        // (money already spent has already reduced account balances!)
        const cycle = getFinancialCycle(new Date(), settings.monthStartsOnDay || 1);
        const spentByCategory: Record<string, number> = {};
        for (const tx of transactions) {
          if (
            tx.type === "expense" &&
            !tx.isIou &&
            !tx.isReconciliation &&
            cycle.isDateInCycle(tx.date)
          ) {
            const val = tryAmountInBase(
              tx.amount,
              accMap.get(tx.accountId),
              exchangeRates,
            );
            if (val !== null) {
              spentByCategory[tx.category] =
                (spentByCategory[tx.category] ?? 0) + val;
            }
          }
        }

        const committedBudgets = budgets
          .filter((b) => b.deductFromNetWorth)
          .reduce((sum, b) => {
            const rate = resolveExchangeRate(b.currency, exchangeRates);
            if (rate === null) {
              unpriced.add((b.currency || "UNKNOWN").toUpperCase());
              return sum;
            }
            const limitBase = b.limit * rate;
            const spent = spentByCategory[b.category] ?? 0;
            const remaining = Math.max(0, limitBase - spent);
            return sum + remaining;
          }, 0);

        const totalNetWorth =
          liquidCash + hardAssets + receivables - payables - committedBudgets;

        return {
          liquidCash,
          hardAssets,
          receivables,
          payables,
          committedBudgets,
          totalNetWorth,
          ...(unpriced.size > 0 ? { unpricedCurrencies: Array.from(unpriced) } : {}),
        };
      },

      getAccountById: (id) => {
        return get().accounts.find((a) => a.id === id);
      },

      getAccount30DayNetFlow: (accountId) => {
        const { transactions } = get();
        const thirtyDaysAgo = addDaysISO(-30);

        let net = 0;
        for (const tx of transactions) {
          if (tx.date < thirtyDaysAgo) continue;
          if (tx.accountId === accountId) {
            if (tx.type === "income") net += tx.amount;
            else if (tx.type === "expense") net -= tx.amount;
            else if (tx.type === "transfer") net -= tx.amount;
          }
          if (tx.type === "transfer" && tx.toAccountId === accountId) {
            net += tx.toAmount ?? tx.amount;
          }
        }
        return net;
      },

      importData: (data) => {
        set({
          accounts: data.accounts,
          transactions: data.transactions,
          budgets: data.budgets ?? [],
          savingsGoals: data.savingsGoals ?? [],
          recurring: data.recurring ?? [],
          ious: data.ious ?? [],
          installments: data.installments ?? [],
          customCategories: data.customCategories ?? [],
          exchangeRates: {
            ...DEFAULT_EXCHANGE_RATES,
            ...(data.exchangeRates ?? {}),
          },
          settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
          monthlyBudgetTarget: data.monthlyBudgetTarget ?? 0,
          lastBackupDate: data.lastBackupDate ?? new Date().toISOString(),
          transactionsSinceLastBackup: 0,
          isDemoData: false,
        });
      },

      clearAll: () => {
        set({
          accounts: [],
          transactions: [],
          budgets: [],
          savingsGoals: [],
          recurring: [],
          ious: [],
          installments: [],
          customCategories: [],
          monthlyBudgetTarget: 0,
          lastBackupDate: null,
          transactionsSinceLastBackup: 0,
          isDemoData: false,
        });
      },

      processRecurringTransactions: () => {
        const today = todayISO();
        const templates = get().transactions.filter(
          (tx) => tx.isRecurring && tx.recurrenceFrequency,
        );

        for (const template of templates) {
          const parsedTemplateDate = parseLocalDate(template.date);
          if (Number.isNaN(parsedTemplateDate.getTime())) continue;
          const anchorDay = parsedTemplateDate.getDate();

          const existingGenerated = get()
            .transactions.filter((t) => t.parentRecurringId === template.id)
            .sort((a, b) => b.date.localeCompare(a.date));
          let lastDate =
            existingGenerated.length > 0
              ? existingGenerated[0].date
              : template.date;

          // Catch up on every missed occurrence, not just the next one
          for (let guard = 0; guard < 400; guard++) {
            const nextDate = nextRecurrenceDate(
              lastDate,
              template.recurrenceFrequency!,
              anchorDay,
            );

            if (nextDate <= lastDate || nextDate > today) break;
            if (
              template.recurrenceEndDate &&
              nextDate > template.recurrenceEndDate
            )
              break;

            const countBefore = get().transactions.length;
            get().addTransaction({
              type: template.type,
              amount: template.amount,
              toAmount: template.toAmount,
              category: template.category,
              note: template.note,
              date: nextDate,
              accountId: template.accountId,
              toAccountId: template.toAccountId,
              parentRecurringId: template.id,
            });
            lastDate = nextDate;
            if (get().transactions.length === countBefore) break;
          }
        }
      },
    }),
    {
      name: "walleteer-wealth-data",
      version: 4,
      storage: createSplitPersistStorage(),
      migrate: migrateWealthState,
    },
  ),
);

// Initialize date format preference on load and sync with store changes
setDateFormatPreference(useStore.getState().settings?.dateFormat || "MMM D, YYYY");
useStore.persist.onFinishHydration((state) => {
  if (state?.settings?.dateFormat) {
    setDateFormatPreference(state.settings.dateFormat);
  }
});
useStore.subscribe((state, prevState) => {
  if (state.settings?.dateFormat !== prevState.settings?.dateFormat) {
    setDateFormatPreference(state.settings.dateFormat);
  }
});
