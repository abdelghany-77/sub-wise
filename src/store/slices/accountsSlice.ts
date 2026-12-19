import type { StateCreator } from "zustand";
import type { Account, Transaction } from "../../types";
import {
  generateId,
  todayISO,
  getAccountBalanceCurrency,
} from "../../lib/utils";
import { DEMO_ACCOUNTS } from "../../data/demo";
import { useToastStore } from "../useToastStore";
import type { AccountsSlice, WealthState } from "../types";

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

export const createAccountsSlice: StateCreator<
  WealthState,
  [["zustand/persist", unknown]],
  [],
  AccountsSlice
> = (set, get) => ({
  accounts: DEMO_ACCOUNTS,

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

  getAccountById: (id) => {
    return get().accounts.find((a) => a.id === id);
  },
});
