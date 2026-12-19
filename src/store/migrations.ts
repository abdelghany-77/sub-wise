import { DEFAULT_EXCHANGE_RATES } from "../types";
import { DEFAULT_DASHBOARD_LAYOUT, DEFAULT_SETTINGS } from "./defaults";
import type { DashboardWidgetPref, NumeralSystem, ThemeMode } from "./types";

/** Pure migration function for persisted Walleteer wealth state (exported for unit tests). */
export function migrateWealthState(persistedState: unknown, version: number): unknown {
  if (!persistedState || typeof persistedState !== "object") {
    return persistedState;
  }
  const state = persistedState as Record<string, unknown>;
  const existingSettings = (state.settings as Record<string, unknown>) ?? {};
  const migrated: Record<string, unknown> = {
    ...state,
    recurring: Array.isArray(state.recurring) ? state.recurring : [],
    ious: Array.isArray(state.ious) ? state.ious : [],
    installments: Array.isArray(state.installments) ? state.installments : [],
    customCategories: Array.isArray(state.customCategories) ? state.customCategories : [],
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
      ...(migrated.settings as Record<string, unknown>),
      dateFormat: "MMM D, YYYY",
      defaultCurrency: "EGP",
    };
  }
  // v4 → v5: add theme, haptics, numerals, dashboardLayout, and mark existing users onboarded
  if (version < 5) {
    const s = migrated.settings as Record<string, unknown>;
    migrated.settings = {
      ...s,
      theme: (existingSettings.theme as ThemeMode | undefined) ?? "dark",
      haptics: (existingSettings.haptics as boolean | undefined) ?? true,
      numerals: (existingSettings.numerals as NumeralSystem | undefined) ?? "latin",
      onboardingCompleted: (existingSettings.onboardingCompleted as boolean | undefined) ?? true,
      dashboardLayout: Array.isArray(existingSettings.dashboardLayout)
        ? (existingSettings.dashboardLayout as DashboardWidgetPref[])
        : DEFAULT_DASHBOARD_LAYOUT,
    };
  }
  return migrated;
}
