import { useState, useMemo } from "react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { IncomeExpenseChart } from "../charts/IncomeExpenseChart";
import { BalanceTrendChart } from "../charts/BalanceTrendChart";
import { TransactionDetailModal } from "../transactions/TransactionDetailModal";
import {
  getCategoryColor,
  getCategoryIcon,
} from "../transactions/transactionMeta";
import {
  addDaysISO,
  tryAmountInBase,
  formatCurrency,
  formatDayLabel,
  getAccountBalanceCurrency,
  getFinancialCycle,
  todayISO,
  cn,
} from "../../lib/utils";
import { CATEGORY_COLORS, type Transaction } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";

type PeriodMode = "30d" | "calendar" | "cycle";

const FIXED_CATEGORIES = new Set([
  "Housing & Rent",
  "Utilities",
  "Subscriptions",
  "Insurance",
  "Bills & Fees",
  "Debt & Loan Payments",
]);

export function ReportsPanel() {
  const {
    transactions,
    accounts,
    customCategories,
    exchangeRates,
    settings,
    privacyMode,
    getAccountById,
  } = useStore();
  const { tr, lang, isRtl } = useT();

  const paydayStart = settings.monthStartsOnDay ?? 1;

  const [periodMode, setPeriodMode] = useState<PeriodMode>(() => {
    const now = new Date();
    const curPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const curMonthCount = transactions.filter(
      (tx) =>
        tx.type !== "transfer" &&
        !tx.isIou &&
        !tx.isReconciliation &&
        tx.date.startsWith(curPrefix),
    ).length;
    if (curMonthCount >= 4) return paydayStart > 1 ? "cycle" : "calendar";
    return "30d";
  });

  const [monthOffset, setMonthOffset] = useState(0);
  const [breakdownTab, setBreakdownTab] = useState<"spending" | "income">(
    "spending",
  );
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const { periodLabel, totalDaysInPeriod, isDateInPeriod, isDateInPrevPeriod } =
    useMemo(() => {
      const now = new Date();
      if (periodMode === "30d") {
        const end = todayISO();
        const start = addDaysISO(-29);
        const prevEnd = addDaysISO(-30);
        const prevStart = addDaysISO(-59);
        return {
          periodLabel: tr("Last 30 Days", "آخر 30 يوماً"),
          totalDaysInPeriod: 30,
          isDateInPeriod: (d: string) => d >= start && d <= end,
          isDateInPrevPeriod: (d: string) => d >= prevStart && d <= prevEnd,
        };
      }

      if (periodMode === "cycle" && paydayStart > 1) {
        const refCurrent = new Date(
          now.getFullYear(),
          now.getMonth() - monthOffset,
          Math.min(now.getDate(), 28),
        );
        const cycle = getFinancialCycle(refCurrent, paydayStart);
        const refPrev = new Date(
          now.getFullYear(),
          now.getMonth() - monthOffset - 1,
          Math.min(now.getDate(), 28),
        );
        const prevCycle = getFinancialCycle(refPrev, paydayStart);
        return {
          periodLabel: cycle.cycleLabel,
          totalDaysInPeriod:
            monthOffset === 0 ? cycle.currentDayInCycle : cycle.totalDays,
          isDateInPeriod: cycle.isDateInCycle,
          isDateInPrevPeriod: prevCycle.isDateInCycle,
        };
      }

      const target = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1);
      const prev = new Date(
        now.getFullYear(),
        now.getMonth() - monthOffset - 1,
        1,
      );
      const mKey = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
      const pKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
      const daysInTarget = new Date(
        target.getFullYear(),
        target.getMonth() + 1,
        0,
      ).getDate();

      return {
        periodLabel: target.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
          month: "long",
          year: "numeric",
        }),
        totalDaysInPeriod: monthOffset === 0 ? now.getDate() : daysInTarget,
        isDateInPeriod: (d: string) => d.startsWith(mKey),
        isDateInPrevPeriod: (d: string) => d.startsWith(pKey),
      };
    }, [monthOffset, periodMode, paydayStart, lang, tr]);

  const stats = useMemo(() => {
    const periodTxs = transactions.filter(
      (tx) => !tx.isIou && !tx.isReconciliation && isDateInPeriod(tx.date),
    );
    let income = 0;
    let expenses = 0;
    let fixedExpenses = 0;
    let variableExpenses = 0;
    const catSpend: Record<string, number> = {};
    const incomeSources: Record<string, number> = {};
    const expenseTxs: Array<{ tx: Transaction; baseAmt: number }> = [];

    for (const tx of periodTxs) {
      const acc = accounts.find((a) => a.id === tx.accountId);
      const baseAmt = tryAmountInBase(tx.amount, acc, exchangeRates);
      if (baseAmt === null) continue;
      if (tx.type === "income") {
        income += baseAmt;
        incomeSources[tx.category] =
          (incomeSources[tx.category] ?? 0) + baseAmt;
      } else if (tx.type === "expense") {
        expenses += baseAmt;
        catSpend[tx.category] = (catSpend[tx.category] ?? 0) + baseAmt;
        if (FIXED_CATEGORIES.has(tx.category) || tx.isRecurring) {
          fixedExpenses += baseAmt;
        } else {
          variableExpenses += baseAmt;
        }
        expenseTxs.push({ tx, baseAmt });
      }
    }

    const topCategories = Object.entries(catSpend).sort(([, a], [, b]) => b - a);
    const topIncome = Object.entries(incomeSources).sort(([, a], [, b]) => b - a);
    const biggestExpenses = expenseTxs
      .sort((a, b) => b.baseAmt - a.baseAmt)
      .slice(0, 5);

    const prevTxs = transactions.filter(
      (tx) => !tx.isIou && !tx.isReconciliation && isDateInPrevPeriod(tx.date),
    );
    let prevIncome = 0;
    let prevExpenses = 0;
    for (const tx of prevTxs) {
      const acc = accounts.find((a) => a.id === tx.accountId);
      const baseAmt = tryAmountInBase(tx.amount, acc, exchangeRates);
      if (baseAmt === null) continue;
      if (tx.type === "income") prevIncome += baseAmt;
      else if (tx.type === "expense") prevExpenses += baseAmt;
    }

    const incomeChange =
      prevIncome > 0 ? ((income - prevIncome) / prevIncome) * 100 : 0;

    const topCat = topCategories[0];
    const topCatShare =
      topCat && expenses > 0 ? Math.round((topCat[1] / expenses) * 100) : 0;

    return {
      income,
      expenses,
      fixedExpenses,
      variableExpenses,
      dailyAvgExpense: expenses / Math.max(1, totalDaysInPeriod),
      topCategories: topCategories.slice(0, 7),
      topIncome: topIncome.slice(0, 6),
      biggestExpenses,
      topCategoryName: topCat?.[0] ?? null,
      topCategoryAmt: topCat?.[1] ?? 0,
      topCatShare,
      incomeChange,
      txCount: periodTxs.filter((t) => t.type !== "transfer").length,
    };
  }, [
    transactions,
    accounts,
    exchangeRates,
    isDateInPeriod,
    isDateInPrevPeriod,
    totalDaysInPeriod,
  ]);

  const net = stats.income - stats.expenses;
  const savingsRate =
    stats.income > 0 ? Math.round((net / stats.income) * 100) : 0;
  const defCur = "EGP";
  const fixedShare =
    stats.expenses > 0
      ? Math.round((stats.fixedExpenses / stats.expenses) * 100)
      : 0;
  const blur = privacyMode && "privacy-blur";

  return (
    <div className="space-y-4">
      {/* Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="segmented-bar">
          <button
            type="button"
            onClick={() => {
              setPeriodMode("30d");
              setMonthOffset(0);
            }}
            className={cn(
              "segmented-tab px-3",
              periodMode === "30d" ? "segmented-tab-active" : "segmented-tab-idle",
            )}
          >
            {tr("30 Days", "30 يوم")}
          </button>
          <button
            type="button"
            onClick={() => {
              setPeriodMode("calendar");
              setMonthOffset(0);
            }}
            className={cn(
              "segmented-tab px-3",
              periodMode === "calendar" ? "segmented-tab-active" : "segmented-tab-idle",
            )}
          >
            {tr("Monthly", "شهري")}
          </button>
          {paydayStart > 1 && (
            <button
              type="button"
              onClick={() => {
                setPeriodMode("cycle");
                setMonthOffset(0);
              }}
              className={cn(
                "segmented-tab px-3",
                periodMode === "cycle" ? "segmented-tab-active" : "segmented-tab-idle",
              )}
            >
              {tr("Cycle", "الدورة")}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 ms-auto">
          {periodMode !== "30d" ? (
            <div className="inline-flex items-center gap-1 rounded-xl bg-card border border-border p-1">
              <button
                type="button"
                onClick={() => setMonthOffset((o) => o + 1)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-bg transition-colors"
                aria-label={tr("Previous period", "الفترة السابقة")}
              >
                {isRtl ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
              </button>
              <span className="text-xs sm:text-sm font-semibold text-ink min-w-[116px] text-center">
                {periodLabel}
              </span>
              <button
                type="button"
                onClick={() => setMonthOffset((o) => Math.max(0, o - 1))}
                disabled={monthOffset === 0}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-bg transition-colors disabled:opacity-30"
                aria-label={tr("Next period", "الفترة التالية")}
              >
                {isRtl ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <Calendar size={13} className="text-accent" />
              {tr(`${stats.txCount} entries`, `${stats.txCount} حركة`)}
            </span>
          )}
        </div>
      </div>

      {/* Unified Period Summary Card */}
      <Card>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Net Cash Flow", "صافي التدفق")}
            </p>
            <p
              className={cn(
                "mt-1 text-lg sm:text-xl font-bold tabular-nums ltr-nums leading-tight",
                net >= 0 ? "text-up" : "text-down",
                blur,
              )}
            >
              {net >= 0 ? "+" : "-"}
              {formatCurrency(Math.abs(net), defCur)}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {savingsRate >= 0
                ? tr(`${savingsRate}% saved`, `توفير ${savingsRate}%`)
                : tr("Deficit", "عجز")}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Total Inflow", "إجمالي الدخل")}
            </p>
            <p
              className={cn(
                "mt-1 text-lg sm:text-xl font-bold text-up tabular-nums ltr-nums leading-tight",
                blur,
              )}
            >
              +{formatCurrency(stats.income, defCur)}
            </p>
            <p
              className={cn(
                "text-xs mt-0.5 tabular-nums",
                stats.incomeChange === 0
                  ? "text-muted"
                  : stats.incomeChange > 0
                    ? "text-up"
                    : "text-down",
              )}
            >
              {stats.incomeChange !== 0
                ? `${stats.incomeChange > 0 ? "+" : ""}${stats.incomeChange.toFixed(0)}% ${tr("vs prior", "عن السابق")}`
                : periodLabel}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Total Outflow", "إجمالي المصاريف")}
            </p>
            <p
              className={cn(
                "mt-1 text-lg sm:text-xl font-bold text-down tabular-nums ltr-nums leading-tight",
                blur,
              )}
            >
              -{formatCurrency(stats.expenses, defCur)}
            </p>
            <p className={cn("text-xs text-muted mt-0.5 tabular-nums ltr-nums", blur)}>
              {formatCurrency(Math.round(stats.dailyAvgExpense), defCur)}{" "}
              {tr("/ day", "/ يوم")}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Top Spend", "أعلى فئة")}
            </p>
            <p className="mt-1 text-base sm:text-lg font-bold text-ink truncate leading-tight">
              {stats.topCategoryName
                ? translateCategory(stats.topCategoryName, lang)
                : "—"}
            </p>
            <p className={cn("text-xs text-muted mt-0.5 tabular-nums ltr-nums", blur)}>
              {stats.topCategoryName
                ? `${stats.topCatShare}% · ${formatCurrency(stats.topCategoryAmt, defCur)}`
                : tr("No expenses", "لا توجد مصاريف")}
            </p>
          </div>
        </div>
      </Card>

      {/* Core Charts 1 & 2: Income vs Expenses + Balance Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <IncomeExpenseChart />
        <BalanceTrendChart />
      </div>

      {/* Core Chart 3: Expense Breakdown + Top Drains */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                {tr("Expense Breakdown", "توزيع المصروفات")}
              </h3>
              <p className="text-xs text-muted mt-0.5">{periodLabel}</p>
            </div>
            <div className="segmented-bar">
              {(["spending", "income"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setBreakdownTab(tab)}
                  className={cn(
                    "segmented-tab px-3",
                    breakdownTab === tab
                      ? "segmented-tab-active"
                      : "segmented-tab-idle",
                  )}
                >
                  {tab === "spending"
                    ? tr("Spending", "المصاريف")
                    : tr("Income", "الدخل")}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const isSpending = breakdownTab === "spending";
            const rows = isSpending ? stats.topCategories : stats.topIncome;
            const total = isSpending ? stats.expenses : stats.income;
            if (rows.length === 0) {
              return (
                <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
                  <Activity size={24} className="text-muted mb-2" />
                  <p className="text-muted text-xs">
                    {isSpending
                      ? tr("No expenses recorded in this period.", "لا توجد مصاريف مسجلة في هذه الفترة.")
                      : tr("No income recorded in this period.", "لا يوجد دخل مسجل في هذه الفترة.")}
                  </p>
                </div>
              );
            }
            return (
              <div className="space-y-3.5">
                {rows.map(([cat, amount]) => {
                  const pct = total > 0 ? (amount / total) * 100 : 0;
                  const customColor = customCategories.find(
                    (c) => c.name === cat,
                  )?.color;
                  const color =
                    customColor ??
                    CATEGORY_COLORS[cat] ??
                    (isSpending ? "#60A5FA" : "#34D399");
                  const Icon = getCategoryIcon(
                    cat,
                    isSpending ? "expense" : "income",
                  );
                  return (
                    <div key={cat} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{
                              backgroundColor: `${color}1F`,
                              color,
                            }}
                          >
                            <Icon size={14} />
                          </span>
                          <span className="text-ink font-medium truncate text-sm">
                            {translateCategory(cat, lang)}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "font-semibold text-ink whitespace-nowrap tabular-nums ltr-nums text-sm",
                            blur,
                          )}
                        >
                          {formatCurrency(amount, defCur)}{" "}
                          <span className="text-muted font-normal text-xs">
                            ({pct.toFixed(0)}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-[6px] rounded-full bg-border overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </Card>

        <Card className="lg:col-span-5 flex flex-col gap-4">
          {/* Fixed vs Variable Split */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold text-ink">
                {tr("Fixed vs Variable", "ثابت مقابل متغير")}
              </h3>
              <span className="text-xs text-muted tabular-nums ltr-nums">
                {tr(`${fixedShare}% fixed`, `${fixedShare}% ثابت`)}
              </span>
            </div>
            <div className="h-[6px] w-full rounded-full bg-border overflow-hidden flex">
              <div
                className="h-full bg-accent transition-all duration-300"
                style={{ width: `${fixedShare}%` }}
              />
              <div
                className="h-full bg-down transition-all duration-300"
                style={{
                  width: `${stats.expenses > 0 ? 100 - fixedShare : 0}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs mt-2 text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-accent" />
                {tr("Fixed:", "ثابت:")}{" "}
                <strong className={cn("text-ink tabular-nums ltr-nums", blur)}>
                  {formatCurrency(stats.fixedExpenses, defCur)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-down" />
                {tr("Variable:", "متغير:")}{" "}
                <strong className={cn("text-ink tabular-nums ltr-nums", blur)}>
                  {formatCurrency(stats.variableExpenses, defCur)}
                </strong>
              </span>
            </div>
          </div>

          <div className="border-t border-border pt-3.5 flex-1 flex flex-col">
            <h3 className="text-sm font-semibold text-ink mb-2.5">
              {tr("Largest Expenses", "أكبر المصاريف")}
            </h3>

            {stats.biggestExpenses.length === 0 ? (
              <p className="text-xs text-muted py-6 text-center my-auto">
                {tr("No expenses in this period.", "لا توجد مصاريف في هذه الفترة.")}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {stats.biggestExpenses.map(({ tx }) => {
                  const acc = getAccountById(tx.accountId);
                  const cur = getAccountBalanceCurrency(acc);
                  const catColor = getCategoryColor(tx, customCategories);
                  const Icon = getCategoryIcon(tx.category, tx.type);
                  return (
                    <li key={tx.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="w-full py-2.5 px-1 rounded-xl hover:bg-bg/60 transition-colors flex items-center justify-between gap-2.5 text-start"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{
                              backgroundColor: `${catColor}1F`,
                              color: catColor,
                            }}
                          >
                            <Icon size={13} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink truncate">
                              {tx.note || translateCategory(tx.category, lang)}
                            </p>
                            <p className="text-xs text-muted truncate">
                              {formatDayLabel(tx.date)} ·{" "}
                              {acc?.name ?? tr("Account", "حساب")}
                            </p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "text-sm font-bold text-down whitespace-nowrap tabular-nums ltr-nums",
                            blur,
                          )}
                        >
                          -{formatCurrency(tx.amount, cur)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <TransactionDetailModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </div>
  );
}
