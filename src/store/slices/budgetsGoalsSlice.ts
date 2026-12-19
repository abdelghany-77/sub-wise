import type { StateCreator } from "zustand";
import type { Budget, SavingsGoal } from "../../types";
import {
  generateId,
  todayISO,
  convertTransferAmount,
  getAccountBalanceCurrency,
} from "../../lib/utils";
import { useToastStore } from "../useToastStore";
import type { BudgetsGoalsSlice, WealthState } from "../types";

export const createBudgetsGoalsSlice: StateCreator<
  WealthState,
  [["zustand/persist", unknown]],
  [],
  BudgetsGoalsSlice
> = (set, get) => ({
  budgets: [],
  savingsGoals: [],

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
});
