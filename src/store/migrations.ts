import { DEFAULT_EXCHANGE_RATES } from "../types";
import { DEFAULT_SETTINGS } from "./defaults";

/** Pure migration function for persisted Walleteer wealth state (exported for unit tests). */
export function migrateWealthState(
  persistedState: unknown,
  version: number,
): unknown {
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
