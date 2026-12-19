import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../store/useStore";
import {
  getFinancialCycle,
  parseLocalDate,
  todayISO,
  addDaysISO,
  tryAmountInBase,
  resolveExchangeRate,
  type FinancialCycle,
} from "../lib/utils";

import { translateCategory } from "../lib/i18n";
import type { AppLanguage } from "../types";
import type { Page } from "../components/layout/Sidebar";

// ── Insight Types ──────────────────────────────────────────────────

export type InsightSeverity = "bad" | "warn" | "good" | "info";

export interface Insight {
  id: string;
  severity: InsightSeverity;
  title: string;
  body: string;
  icon: string; // lucide icon name
  targetPage?: Page;
}

interface CycleStats {
  cycle: FinancialCycle;
  prevCycle: FinancialCycle;
  income: number;
  expenses: number;
  prevIncome: number;
  prevExpenses: number;
  savingsRate: number;
  avgDailySpend: number;
  projectedSpend: number;
  topCategory: string;
  topCategoryAmount: number;
  prevTopCategoryAmount: number;
  biggestExpense: { amount: number; note: string; category: string } | null;
  thisWeekSpend: number;
  lastWeekSpend: number;
  weekChangePercent: number;
  netWorthChange30d: number;
  overdueBills: number;
  upcomingBills7d: number;
  overdueIous: number;
  nearestGoal: { name: string; percent: number; daysLeft: number } | null;
  backupNeeded: boolean;
}

// ── Helpers ────────────────────────────────────────────────────────

const SEVERITY_ORDER: Record<InsightSeverity, number> = {
  bad: 0,
  warn: 1,
  good: 2,
  info: 3,
};

function getWeekStart(
  date: Date,
  weekStartsOn: "sunday" | "monday" | "saturday",
): Date {
  const dayMap = { sunday: 0, monday: 1, saturday: 6 };
  const target = dayMap[weekStartsOn];
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = (d.getDay() - target + 7) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

// ── Main Hook ──────────────────────────────────────────────────────

export function useDashboardInsights() {
  const {
    transactions,
    accounts,
    budgets,
    recurring,
    installments,
    savingsGoals,
    ious,
    settings,
    isBackupNeeded,
    monthlyBudgetTarget,
    exchangeRates,
  } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      accounts: s.accounts,
      budgets: s.budgets,
      recurring: s.recurring,
      installments: s.installments,
      savingsGoals: s.savingsGoals,
      ious: s.ious,
      settings: s.settings,
      isBackupNeeded: s.isBackupNeeded,
      monthlyBudgetTarget: s.monthlyBudgetTarget,
      exchangeRates: s.exchangeRates,
    })),
  );

  return useMemo(() => {
    const today = new Date();
    const todayStr = todayISO();
    const startDay = settings.monthStartsOnDay ?? 1;

    // ── Financial Cycles ─────────────────────────────────────────

    const cycle = getFinancialCycle(today, startDay);

    // Previous cycle: get cycle for the day before current cycle start
    const prevRefDate = new Date(
      parseLocalDate(cycle.startDate).getTime() - 864e5,
    );
    const prevCycle = getFinancialCycle(prevRefDate, startDay);

    // ── Currency conversion helper ───────────────────────────────
    const accMap = new Map(accounts.map((a) => [a.id, a]));
    const toBase = (amount: number, accountId: string) =>
      tryAmountInBase(amount, accMap.get(accountId), exchangeRates) ?? 0;

    // ── Filter transactions (excluding IOUs & balance reconciliations) ──

    const cycleExpenses = transactions.filter(
      (tx) =>
        tx.type === "expense" &&
        cycle.isDateInCycle(tx.date) &&
        !tx.isIou &&
        !tx.isReconciliation,
    );

    const cycleIncome = transactions.filter(
      (tx) =>
        tx.type === "income" &&
        cycle.isDateInCycle(tx.date) &&
        !tx.isIou &&
        !tx.isReconciliation,
    );

    const prevCycleExpenses = transactions.filter(
      (tx) =>
        tx.type === "expense" &&
        prevCycle.isDateInCycle(tx.date) &&
        !tx.isIou &&
        !tx.isReconciliation,
    );

    const prevCycleIncome = transactions.filter(
      (tx) =>
        tx.type === "income" &&
        prevCycle.isDateInCycle(tx.date) &&
        !tx.isIou &&
        !tx.isReconciliation,
    );

    // ── Basic Metrics ────────────────────────────────────────────

    const income = cycleIncome.reduce(
      (s, tx) => s + toBase(tx.amount, tx.accountId),
      0,
    );
    const expenses = cycleExpenses.reduce(
      (s, tx) => s + toBase(tx.amount, tx.accountId),
      0,
    );
    const prevIncome = prevCycleIncome.reduce(
      (s, tx) => s + toBase(tx.amount, tx.accountId),
      0,
    );
    const prevExpenses = prevCycleExpenses.reduce(
      (s, tx) => s + toBase(tx.amount, tx.accountId),
      0,
    );

    const savingsRate =
      income > 0 ? Math.round(((income - expenses) / income) * 100) : 0;

    const daysElapsed = Math.max(1, cycle.currentDayInCycle);
    const avgDailySpend = expenses / daysElapsed;
    const projectedSpend = avgDailySpend * cycle.totalDays;

    // ── Category analysis ────────────────────────────────────────

    const catSpend: Record<string, number> = {};
    for (const tx of cycleExpenses) {
      if (!tx.isReconciliation) {
        catSpend[tx.category] =
          (catSpend[tx.category] ?? 0) + toBase(tx.amount, tx.accountId);
      }
    }
    const sortedCats = Object.entries(catSpend).sort((a, b) => b[1] - a[1]);
    const topCategory = sortedCats[0]?.[0] ?? "";
    const topCategoryAmount = sortedCats[0]?.[1] ?? 0;

    const prevCatSpend: Record<string, number> = {};
    for (const tx of prevCycleExpenses) {
      if (!tx.isReconciliation) {
        prevCatSpend[tx.category] =
          (prevCatSpend[tx.category] ?? 0) + toBase(tx.amount, tx.accountId);
      }
    }
    const prevTopCategoryAmount = prevCatSpend[topCategory] ?? 0;

    // ── Biggest single expense ───────────────────────────────────

    const biggestExp = cycleExpenses
      .filter((tx) => !tx.isReconciliation)
      .map((tx) => ({
        ...tx,
        baseAmount: toBase(tx.amount, tx.accountId),
      }))
      .sort((a, b) => b.baseAmount - a.baseAmount)[0];

    const biggestExpense = biggestExp
      ? {
          amount: biggestExp.baseAmount,
          note: biggestExp.note || biggestExp.category,
          category: biggestExp.category,
        }
      : null;

    // ── Weekly comparison ────────────────────────────────────────

    const weekStart = getWeekStart(today, settings.weekStartsOn ?? "saturday");
    const lastWeekStart = new Date(weekStart.getTime() - 7 * 864e5);

    const dayOfWeek = Math.max(
      1,
      Math.round((today.getTime() - weekStart.getTime()) / 864e5) + 1,
    );

    // This week spend (up to current day)
    const weekStartStr = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, "0")}-${String(weekStart.getDate()).padStart(2, "0")}`;
    const thisWeekSpend = transactions
      .filter(
        (tx) =>
          tx.type === "expense" &&
          !tx.isIou &&
          !tx.isReconciliation &&
          tx.date >= weekStartStr &&
          tx.date <= todayStr,
      )
      .reduce((s, tx) => s + toBase(tx.amount, tx.accountId), 0);

    // Last week spend (same number of elapsed days)
    const lastWeekStartStr = `${lastWeekStart.getFullYear()}-${String(lastWeekStart.getMonth() + 1).padStart(2, "0")}-${String(lastWeekStart.getDate()).padStart(2, "0")}`;
    const lastWeekCutoff = new Date(
      lastWeekStart.getTime() + (dayOfWeek - 1) * 864e5,
    );
    const lastWeekCutoffStr = `${lastWeekCutoff.getFullYear()}-${String(lastWeekCutoff.getMonth() + 1).padStart(2, "0")}-${String(lastWeekCutoff.getDate()).padStart(2, "0")}`;

    const lastWeekSpend = transactions
      .filter(
        (tx) =>
          tx.type === "expense" &&
          !tx.isIou &&
          !tx.isReconciliation &&
          tx.date >= lastWeekStartStr &&
          tx.date <= lastWeekCutoffStr,
      )
      .reduce((s, tx) => s + toBase(tx.amount, tx.accountId), 0);

    const weekChangePercent =
      lastWeekSpend > 0
        ? Math.round(((thisWeekSpend - lastWeekSpend) / lastWeekSpend) * 100)
        : thisWeekSpend > 0
          ? 100
          : 0;

    // ── 30-day net worth change ──────────────────────────────────

    const thirtyDaysAgo = addDaysISO(-30);
    let nw30Income = 0;
    let nw30Expenses = 0;
    for (const tx of transactions) {
      if (
        tx.date < thirtyDaysAgo ||
        tx.isIou ||
        tx.isReconciliation ||
        tx.type === "transfer"
      )
        continue;
      if (tx.type === "income")
        nw30Income += toBase(tx.amount, tx.accountId);
      if (tx.type === "expense")
        nw30Expenses += toBase(tx.amount, tx.accountId);
    }
    const netWorthChange30d = nw30Income - nw30Expenses;

    // ── Bills & Installments ─────────────────────────────────────

    const in7DaysStr = addDaysISO(7);
    const overdueBills =
      recurring.filter(
        (r) =>
          r.type === "expense" &&
          r.status !== "paused" &&
          r.nextDueDate < todayStr,
      ).length +
      (installments ?? []).filter(
        (i) => i.status === "active" && i.nextDueDate < todayStr,
      ).length;

    const upcomingBills7d =
      recurring.filter(
        (r) =>
          r.type === "expense" &&
          r.status !== "paused" &&
          r.nextDueDate >= todayStr &&
          r.nextDueDate <= in7DaysStr,
      ).length +
      (installments ?? []).filter(
        (i) =>
          i.status === "active" &&
          i.nextDueDate >= todayStr &&
          i.nextDueDate <= in7DaysStr,
      ).length;

    // ── IOUs ─────────────────────────────────────────────────────

    const overdueIous = ious.filter(
      (i) =>
        i.status === "pending" &&
        i.type === "lent" &&
        i.dueDate &&
        i.dueDate < todayStr,
    ).length;

    // ── Goals ────────────────────────────────────────────────────

    const activeGoals = savingsGoals
      .filter((g) => g.currentAmount < g.targetAmount && g.deadline)
      .map((g) => {
        const pct = Math.round((g.currentAmount / g.targetAmount) * 100);
        const deadlineDate = parseLocalDate(g.deadline!);
        const daysLeft = Math.max(
          0,
          Math.round((deadlineDate.getTime() - today.getTime()) / 864e5),
        );
        return { name: g.name, percent: pct, daysLeft };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const nearestGoal = activeGoals[0] ?? null;

    // ── Backup ───────────────────────────────────────────────────

    const backupNeeded = isBackupNeeded();

    // ── Build Insights ───────────────────────────────────────────

    const lang: AppLanguage = settings.language === "ar" ? "ar" : "en";
    const isAr = lang === "ar";
    const insights: Insight[] = [];

    // 1. Projected overspend (skip early-cycle noise before payday unless a budget target is set)
    if (
      (monthlyBudgetTarget > 0 && projectedSpend > monthlyBudgetTarget * 1.1) ||
      (income > 0 &&
        cycle.currentDayInCycle >= 7 &&
        projectedSpend > income * 1.1)
    ) {
      const base = monthlyBudgetTarget > 0 ? monthlyBudgetTarget : income;
      const overPct = Math.round(((projectedSpend - base) / base) * 100);
      insights.push({
        id: "projected-overspend",
        severity: "warn",
        title: isAr ? "توقع تجاوز الصرف" : "Projected Overspend",
        body: isAr
          ? `بمعدلك الحالي ستنفق نحو ${overPct}% أكثر من ${monthlyBudgetTarget > 0 ? "سقف ميزانيتك" : "دخلك"} في هذه الدورة.`
          : `At your current pace you'll spend ~${overPct}% more than ${monthlyBudgetTarget > 0 ? "your target" : "your income"} this cycle.`,
        icon: "TrendingUp",
        targetPage: "reports",
      });
    }

    // 2. Top category vs previous cycle
    if (topCategory && prevTopCategoryAmount > 0) {
      if (topCategoryAmount > prevTopCategoryAmount * 1.2) {
        const changePct = Math.round(
          ((topCategoryAmount - prevTopCategoryAmount) / prevTopCategoryAmount) * 100,
        );
        const catName = translateCategory(topCategory, lang);
        insights.push({
          id: "category-spike",
          severity: "warn",
          title: isAr ? `ارتفاع ${catName} بنسبة ${changePct}%` : `${catName} Up ${changePct}%`,
          body: isAr
            ? `أعلى فئة إنفاق زادت بنسبة ${changePct}% مقارنة بالدورة السابقة.`
            : `Your top category is ${changePct}% higher than last cycle.`,
          icon: "ArrowUpRight",
          targetPage: "reports",
        });
      }
    }

    // 3. Week-over-week change
    if (lastWeekSpend > 0 && Math.abs(weekChangePercent) >= 15) {
      insights.push({
        id: "week-compare",
        severity: weekChangePercent > 0 ? "warn" : "good",
        title:
          weekChangePercent > 0
            ? isAr
              ? `ارتفاع الإنفاق الأسبوعي ${weekChangePercent}%`
              : `Week Spending Up ${weekChangePercent}%`
            : isAr
              ? `انخفاض الإنفاق الأسبوعي ${Math.abs(weekChangePercent)}%`
              : `Week Spending Down ${Math.abs(weekChangePercent)}%`,
        body:
          weekChangePercent > 0
            ? isAr
              ? "إنفاقك هذا الأسبوع أعلى من نفس الفترة الأسبوع الماضي."
              : "You're spending more this week than last week at this point."
            : isAr
              ? "ممتاز — تنفق أقل من الأسبوع الماضي حتى الآن."
              : "Great job — spending less than last week so far.",
        icon: weekChangePercent > 0 ? "TrendingUp" : "TrendingDown",
        targetPage: "transactions",
      });
    }

    // 4. Budget thresholds
    for (const b of budgets) {
      const rate = resolveExchangeRate(b.currency, exchangeRates);
      if (rate === null) continue;
      const limitInBase = b.limit * rate;
      const spent = catSpend[b.category] ?? 0;
      const pct = limitInBase > 0 ? (spent / limitInBase) * 100 : 0;
      const catName = translateCategory(b.category, lang);
      if (pct >= 100) {
        insights.push({
          id: `budget-over-${b.id}`,
          severity: "bad",
          title: isAr ? `تجاوز ميزانية ${catName}` : `${catName} Over Budget`,
          body: isAr
            ? `أنفقت ${Math.round(pct)}% من ميزانية ${catName}.`
            : `Spent ${Math.round(pct)}% of your ${catName} budget.`,
          icon: "AlertCircle",
          targetPage: "budgets",
        });
      } else if (pct >= 80) {
        insights.push({
          id: `budget-warn-${b.id}`,
          severity: "warn",
          title: isAr ? `${catName} عند ${Math.round(pct)}%` : `${catName} at ${Math.round(pct)}%`,
          body: isAr
            ? `اقتربت من الحد الأقصى لميزانية ${catName}.`
            : `Getting close to your ${catName} budget limit.`,
          icon: "AlertTriangle",
          targetPage: "budgets",
        });
      }
    }

    // 5. Overdue bills & installments
    if (overdueBills > 0) {
      insights.push({
        id: "overdue-bills",
        severity: "bad",
        title: isAr
          ? `${overdueBills} التزامات متأخرة`
          : `${overdueBills} Overdue Commitment${overdueBills > 1 ? "s" : ""}`,
        body: isAr
          ? "لديك فواتير أو أقساط تجاوزت تاريخ استحقاقها."
          : "You have bills or installments past their due date.",
        icon: "CalendarClock",
        targetPage: "commitments",
      });
    }

    // 6. Upcoming bills & installments
    if (upcomingBills7d > 0) {
      insights.push({
        id: "upcoming-bills",
        severity: "info",
        title: isAr
          ? `${upcomingBills7d} مدفوعات مستحقة قريباً`
          : `${upcomingBills7d} Payment${upcomingBills7d > 1 ? "s" : ""} Due Soon`,
        body: isAr
          ? "فواتير أو أقساط مستحقة خلال الـ 7 أيام القادمة."
          : "Bills or installments due within the next 7 days.",
        icon: "CalendarCheck",
        targetPage: "commitments",
      });
    }

    // 7. Overdue IOUs
    if (overdueIous > 0) {
      insights.push({
        id: "overdue-ious",
        severity: "warn",
        title: isAr
          ? `${overdueIous} سلف متأخرة السداد`
          : `${overdueIous} Overdue IOU${overdueIous > 1 ? "s" : ""}`,
        body: isAr
          ? "أموال أقرضتها وتجاوزت موعد استردادها المتوقع."
          : "Money lent that's past the expected return date.",
        icon: "UserCheck",
        targetPage: "ious",
      });
    }

    // 8. Goal near deadline
    if (nearestGoal && nearestGoal.daysLeft <= 30 && nearestGoal.percent < 90) {
      insights.push({
        id: "goal-deadline",
        severity: nearestGoal.daysLeft <= 7 ? "bad" : "warn",
        title: isAr
          ? `"${nearestGoal.name}" باقي ${nearestGoal.daysLeft} يوم`
          : `"${nearestGoal.name}" ${nearestGoal.daysLeft}d Left`,
        body: isAr
          ? `تم تحقيق ${nearestGoal.percent}% من الهدف وتبقى ${nearestGoal.daysLeft} يوم.`
          : `Goal is ${nearestGoal.percent}% funded with ${nearestGoal.daysLeft} days remaining.`,
        icon: "Target",
        targetPage: "goals",
      });
    }

    // 9. Backup reminder (only if transactions > 0) and cap alerts cleanly at 3 high-signal items
    insights.sort(
      (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
    );
    const capped = insights.slice(0, 3);

    const stats: CycleStats = {
      cycle,
      prevCycle,
      income,
      expenses,
      prevIncome,
      prevExpenses,
      savingsRate,
      avgDailySpend,
      projectedSpend,
      topCategory,
      topCategoryAmount,
      prevTopCategoryAmount,
      biggestExpense,
      thisWeekSpend,
      lastWeekSpend,
      weekChangePercent,
      netWorthChange30d,
      overdueBills,
      upcomingBills7d,
      overdueIous,
      nearestGoal,
      backupNeeded,
    };

    return { insights: capped, allInsights: insights, stats };
  }, [
    transactions,
    accounts,
    budgets,
    recurring,
    installments,
    savingsGoals,
    ious,
    settings,
    isBackupNeeded,
    monthlyBudgetTarget,
    exchangeRates,
  ]);
}

