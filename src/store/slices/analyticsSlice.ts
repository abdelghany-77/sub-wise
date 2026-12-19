import type { StateCreator } from "zustand";
import {
  getFinancialCycle,
  addDaysISO,
  tryAccountBalanceInBase,
  tryAmountInBase,
  resolveExchangeRate,
} from "../../lib/utils";
import type { AnalyticsSlice, WealthState } from "../types";

export const createAnalyticsSlice: StateCreator<
  WealthState,
  [["zustand/persist", unknown]],
  [],
  AnalyticsSlice
> = (set, get) => ({
  monthlyBudgetTarget: 0,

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
        const val = tryAmountInBase(
          tx.amount,
          accMap.get(tx.accountId),
          exchangeRates,
        );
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
        const val = tryAmountInBase(
          tx.amount,
          accMap.get(tx.accountId),
          exchangeRates,
        );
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
        const val = tryAmountInBase(
          r.amount,
          accMap.get(r.accountId),
          exchangeRates,
        );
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
      ...(unpriced.size > 0
        ? { unpricedCurrencies: Array.from(unpriced) }
        : {}),
    };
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
});
