import type { StateCreator } from "zustand";
import type {
  Account,
  Budget,
  ExchangeRates,
  Transaction,
} from "../../types";
import {
  generateId,
  getFinancialCycle,
  todayISO,
  nextRecurrenceDate,
  parseLocalDate,
  tryAmountInBase,
  resolveExchangeRate,
  convertTransferAmount,
} from "../../lib/utils";
import { DEMO_TRANSACTIONS } from "../../data/demo";
import { useToastStore } from "../useToastStore";
import type { TransactionsSlice, WealthState } from "../types";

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
      const baseAmt = tryAmountInBase(
        tx.amount,
        accMap.get(tx.accountId),
        exchangeRates,
      );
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

export const createTransactionsSlice: StateCreator<
  WealthState,
  [["zustand/persist", unknown]],
  [],
  TransactionsSlice
> = (set, get) => ({
  transactions: DEMO_TRANSACTIONS,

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
    if (
      tx.type === "transfer" &&
      tx.toAccountId &&
      computedToAmount === undefined
    ) {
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
});
