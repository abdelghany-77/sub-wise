import { create } from "zustand";
import { persist } from "zustand/middleware";
import { setDateFormatPreference, setNumeralPreference } from "../lib/utils";
import { createSplitPersistStorage } from "../lib/storage/splitStorage";
import { encryptedCodec } from "../lib/crypto/encryptedCodec";
import { migrateWealthState } from "./migrations";
import type { AppSettings, WealthState } from "./types";
import { createAccountsSlice } from "./slices/accountsSlice";
import { createTransactionsSlice } from "./slices/transactionsSlice";
import { createCategoriesSlice } from "./slices/categoriesSlice";
import { createRecurringSlice } from "./slices/recurringSlice";
import { createBudgetsGoalsSlice } from "./slices/budgetsGoalsSlice";
import { createCommitmentsSlice } from "./slices/commitmentsSlice";
import { createAnalyticsSlice } from "./slices/analyticsSlice";
import { createSettingsDataSlice } from "./slices/settingsDataSlice";

export { migrateWealthState };
export type { AppSettings, WealthState };

export const useStore = create<WealthState>()(
  persist(
    (...a) => ({
      ...createAccountsSlice(...a),
      ...createTransactionsSlice(...a),
      ...createCategoriesSlice(...a),
      ...createRecurringSlice(...a),
      ...createBudgetsGoalsSlice(...a),
      ...createCommitmentsSlice(...a),
      ...createAnalyticsSlice(...a),
      ...createSettingsDataSlice(...a),
    }),
    {
      name: "walleteer-wealth-data",
      version: 5,
      storage: createSplitPersistStorage({ codec: encryptedCodec }),
      skipHydration: true,
      migrate: migrateWealthState,
    },
  ),
);

// Initialize date format & numeral preferences on load and sync with store changes
setDateFormatPreference(useStore.getState().settings?.dateFormat || "MMM D, YYYY");
setNumeralPreference(useStore.getState().settings?.numerals || "latin");
useStore.persist.onFinishHydration((state) => {
  if (state?.settings?.dateFormat) {
    setDateFormatPreference(state.settings.dateFormat);
  }
  setNumeralPreference(state?.settings?.numerals || "latin");
});
useStore.subscribe((state, prevState) => {
  if (state.settings?.dateFormat !== prevState.settings?.dateFormat) {
    setDateFormatPreference(state.settings.dateFormat);
  }
  if (state.settings?.numerals !== prevState.settings?.numerals) {
    setNumeralPreference(state.settings.numerals || "latin");
  }
});
