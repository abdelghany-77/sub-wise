import type { StateCreator } from "zustand";
import type { Account, ExchangeRates } from "../../types";
import { DEFAULT_EXCHANGE_RATES } from "../../types";
import { getAccountBalanceCurrency, setDateFormatPreference } from "../../lib/utils";
import { useToastStore } from "../useToastStore";
import { NotificationService } from "../../lib/NotificationService";
import { rawKvDelMany, rawKvKeysByPrefix } from "../../lib/storage/splitStorage";
import { DEFAULT_SETTINGS, INITIAL_IOUS, INITIAL_RECURRING } from "../defaults";
import { DEMO_ACCOUNTS, DEMO_TRANSACTIONS } from "../../data/demo";
import type { SettingsDataSlice, WealthState } from "../types";

function buildCurrencyByAccount(accounts: Account[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const a of accounts) {
    map[a.id] = getAccountBalanceCurrency(a);
  }
  return map;
}

export const createSettingsDataSlice: StateCreator<
  WealthState,
  [["zustand/persist", unknown]],
  [],
  SettingsDataSlice
> = (set, get) => ({
  exchangeRates: DEFAULT_EXCHANGE_RATES,
  ratesUpdatedAt: null,
  lastBackupDate: null,
  transactionsSinceLastBackup: 0,
  privacyMode: false,
  isDemoData: false,
  settings: DEFAULT_SETTINGS,

  togglePrivacyMode: () => set((s) => ({ privacyMode: !s.privacyMode })),

  dismissDemoMode: () => set({ isDemoData: false }),

  loadDemoData: () => {
    set((s) => ({
      accounts: DEMO_ACCOUNTS,
      transactions: DEMO_TRANSACTIONS,
      recurring: INITIAL_RECURRING,
      ious: INITIAL_IOUS,
      isDemoData: true,
      settings: {
        ...s.settings,
        onboardingCompleted: true,
      },
    }));
  },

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
    void rawKvKeysByPrefix("receipt::")
      .then((ks) => rawKvDelMany(ks))
      .catch(() => {});
    useToastStore.getState().addToast({
      type: "success",
      message: "Sample data cleared! Add your first account to begin.",
    });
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

  // Backup Health Tracking
  recordBackup: () => {
    set({
      lastBackupDate: new Date().toISOString(),
      transactionsSinceLastBackup: 0,
    });
  },

  isBackupNeeded: () => {
    const { lastBackupDate, transactionsSinceLastBackup, transactions } = get();
    if (transactions.length === 0) return false;
    if (transactionsSinceLastBackup >= 15) return true;
    if (!lastBackupDate) return transactions.length >= 5;

    const daysSinceBackup =
      (Date.now() - new Date(lastBackupDate).getTime()) / (1000 * 60 * 60 * 24);
    return daysSinceBackup >= 7 && transactionsSinceLastBackup > 0;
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
    void rawKvKeysByPrefix("receipt::")
      .then((ks) => rawKvDelMany(ks))
      .catch(() => {});
  },
});
