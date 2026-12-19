import { useState, useMemo, Suspense, lazy } from "react";
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Flame,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Tag,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";
import { TransactionDetailModal } from "../transactions/TransactionDetailModal";

const IncomeExpenseChart = lazy(() =>
  import("../charts/IncomeExpenseChart").then((m) => ({
    default: m.IncomeExpenseChart,
  })),
);
const BalanceTrendChart = lazy(() =>
  import("../charts/BalanceTrendChart").then((m) => ({
    default: m.BalanceTrendChart,
  })),
);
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
  } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      accounts: s.accounts,
      customCategories: s.customCategories,
      exchangeRates: s.exchangeRates,
      settings: s.settings,
      privacyMode: s.privacyMode,
      getAccountById: s.getAccountById,
    })),
  );
  const { tr, lang, isRtl } = useT();

  const paydayStart = settings.monthStartsOnDay ?? 1;

  // Pick Last 30 Days automatically if current month only has sparse early-month data (< 3 non-transfer txs)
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
    const expenseChange =
      prevExpenses > 0 ? ((expenses - prevExpenses) / prevExpenses) * 100 : 0;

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
      expenseChange,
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
      {/* Unified Period Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 glass-card px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setPeriodMode("30d");
              setMonthOffset(0);
            }}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all",
              periodMode === "30d"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-white/55 hover:text-white hover:bg-white/[0.06]",
            )}
          >
            {tr("Last 30 Days", "آخر 30 يوماً")}
          </button>
          <button
            type="button"
            onClick={() => {
              setPeriodMode("calendar");
              setMonthOffset(0);
            }}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all",
              periodMode === "calendar"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-white/55 hover:text-white hover:bg-white/[0.06]",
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
                "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all",
                periodMode === "cycle"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-white/55 hover:text-white hover:bg-white/[0.06]",
              )}
            >
              {tr("Payday Cycle", "دورة الراتب")}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 ms-auto">
          {periodMode !== "30d" ? (
            <>
              <button
                type="button"
                onClick={() => setMonthOffset((o) => o + 1)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-white/55 hover:text-white hover:bg-white/10 transition-all"
                aria-label={tr("Previous period", "الفترة السابقة")}
              >
                {isRtl ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
              </button>
              <span className="text-xs sm:text-sm font-semibold text-white min-w-[126px] text-center font-mono">
                {periodLabel}
              </span>
              <button
                type="button"
                onClick={() => setMonthOffset((o) => Math.max(0, o - 1))}
                disabled={monthOffset === 0}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-white/55 hover:text-white hover:bg-white/10 transition-all disabled:opacity-25"
                aria-label={tr("Next period", "الفترة التالية")}
              >
                {isRtl ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.07] text-xs font-mono text-white/70">
              <Calendar size={12} className="text-blue-400" />
              {tr(
                `Rolling 30d (${stats.txCount} records)`,
                `آخر 30 يوم (${stats.txCount} حركة)`,
              )}
            </span>
          )}
        </div>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
        <Card padding="sm" className="!p-3 sm:!p-3.5 min-w-0 border-blue-500/20">
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <span className="text-[11px] font-medium text-white/50">
              {tr("Net Cash Flow", "صافي التدفق النقدي")}
            </span>
            <span
              className={cn(
                "px-2 py-0.5 rounded-full text-[10px] font-bold font-mono border",
                savingsRate >= 0
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/25"
                  : "bg-rose-500/15 text-rose-300 border-rose-500/25",
              )}
            >
              {savingsRate >= 0
                ? tr(`${savingsRate}% saved`, `توفير ${savingsRate}%`)
                : tr("Deficit", "عجز")}
            </span>
          </div>
          <p
            className={cn(
              "mt-1.5 text-sm sm:text-xl font-black font-mono tabular-nums ltr-nums break-words leading-snug",
              net >= 0 ? "text-emerald-400" : "text-rose-400",
              blur,
            )}
          >
            {net >= 0 ? "+" : "-"}
            {formatCurrency(net, defCur)}
          </p>
          <p className="text-[11px] text-white/35 mt-0.5 truncate">
            {tr(
              `${stats.txCount} income & expense entries`,
              `${stats.txCount} عملية دخل ومصروف`,
            )}
          </p>
        </Card>

        <Card padding="sm" className="!p-3 sm:!p-3.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-white/50">
              {tr("Total Inflow", "إجمالي الدخل")}
            </span>
            <TrendingUp size={15} className="text-emerald-400 flex-shrink-0" />
          </div>
          <p
            className={cn(
              "mt-1.5 text-sm sm:text-xl font-black text-white font-mono tabular-nums ltr-nums break-words leading-snug",
              blur,
            )}
          >
            {formatCurrency(stats.income, defCur)}
          </p>
          <p
            className={cn(
              "text-[11px] mt-0.5 break-words leading-snug",
              stats.incomeChange === 0
                ? "text-white/35"
                : stats.incomeChange > 0
                  ? "text-emerald-400"
                  : "text-rose-400",
            )}
          >
            {stats.incomeChange !== 0 ? (
              <>
                <span className="ltr-nums">
                  {stats.incomeChange > 0 ? "+" : ""}
                  {stats.incomeChange.toFixed(0)}%
                </span>{" "}
                {tr("vs prior period", "مقارنة بالفترة السابقة")}
              </>
            ) : (
              tr("No prior period baseline", "لا توجد فترة سابقة للمقارنة")
            )}
          </p>
        </Card>

        <Card padding="sm" className="!p-3 sm:!p-3.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-white/50">
              {tr("Total Outflow", "إجمالي المصاريف")}
            </span>
            <TrendingDown size={15} className="text-rose-400 flex-shrink-0" />
          </div>
          <p
            className={cn(
              "mt-1.5 text-sm sm:text-xl font-black text-white font-mono tabular-nums ltr-nums break-words leading-snug",
              blur,
            )}
          >
            {formatCurrency(stats.expenses, defCur)}
          </p>
          <p className={cn("text-[11px] text-white/40 mt-0.5 break-words leading-snug", blur)}>
            {tr("Avg", "متوسط")}{" "}
            <span className="ltr-nums">
              {formatCurrency(Math.round(stats.dailyAvgExpense), defCur)}
            </span>{" "}
            {tr("/ day", "/ يوم")}
          </p>
        </Card>

        <Card padding="sm" className="!p-3 sm:!p-3.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-white/50">
              {tr("Top Spend Area", "أعلى فئة إنفاق")}
            </span>
            <Tag size={14} className="text-amber-400 flex-shrink-0" />
          </div>
          <p className="mt-1.5 text-sm sm:text-base font-bold text-white truncate">
            {stats.topCategoryName
              ? translateCategory(stats.topCategoryName, lang)
              : tr("None yet", "لا يوجد بعد")}
          </p>
          <p className={cn("text-[11px] text-amber-300/80 font-mono mt-0.5 break-words leading-snug", blur)}>
            {stats.topCategoryName ? (
              <>
                <span className="ltr-nums">{stats.topCatShare}%</span> ·{" "}
                <span className="ltr-nums">
                  {formatCurrency(stats.topCategoryAmt, defCur)}
                </span>
              </>
            ) : (
              tr("No expenses in period", "لا توجد مصاريف في هذه الفترة")
            )}
          </p>
        </Card>
      </div>

      {/* Dual Symmetric Charts Row (Explicit 240px heights to prevent layout loops) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <Suspense fallback={<Skeleton className="h-[300px] rounded-card" />}>
          <IncomeExpenseChart />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-[300px] rounded-card" />}>
          <BalanceTrendChart />
        </Suspense>
      </div>

      {/* Deep Breakdown + Fixed/Variable Mix & Top Drains */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="sm" className="lg:col-span-7 flex flex-col p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 mb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-white">
                {tr("Category Breakdown", "توزيع الفئات")}
              </h3>
              <p className="text-[11px] text-white/40">{periodLabel}</p>
            </div>
            <div className="flex bg-white/[0.04] border border-white/[0.06] rounded-xl p-0.5 gap-0.5">
              {(["spending", "income"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setBreakdownTab(tab)}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold transition-all",
                    breakdownTab === tab
                      ? tab === "spending"
                        ? "bg-rose-500/85 text-white shadow-sm"
                        : "bg-emerald-500/85 text-white shadow-sm"
                      : "text-white/50 hover:text-white",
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
                  <Activity size={24} className="text-white/20 mb-2" />
                  <p className="text-white/40 text-xs">
                    {isSpending
                      ? tr("No expenses recorded in this period.", "لا توجد مصاريف مسجلة في هذه الفترة.")
                      : tr("No income recorded in this period.", "لا يوجد دخل مسجل في هذه الفترة.")}
                  </p>
                </div>
              );
            }
            return (
              <div className="space-y-3">
                {rows.map(([cat, amount]) => {
                  const pct = total > 0 ? (amount / total) * 100 : 0;
                  const customColor = customCategories.find(
                    (c) => c.name === cat,
                  )?.color;
                  const color =
                    customColor ??
                    CATEGORY_COLORS[cat] ??
                    (isSpending ? "#94a3b8" : "#34d399");
                  const Icon = getCategoryIcon(
                    cat,
                    isSpending ? "expense" : "income",
                  );
                  return (
                    <div key={cat} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{
                              backgroundColor: `${color}20`,
                              color,
                            }}
                          >
                            <Icon size={13} />
                          </span>
                          <span className="text-white/85 font-medium truncate">
                            {translateCategory(cat, lang)}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "font-mono font-semibold text-white/80 whitespace-nowrap tabular-nums ltr-nums",
                            blur,
                          )}
                        >
                          {formatCurrency(amount, defCur)}{" "}
                          <span className="text-white/40 font-normal">
                            ({pct.toFixed(0)}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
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

        <Card padding="sm" className="lg:col-span-5 flex flex-col gap-4 p-4 sm:p-5">
          {/* Fixed vs Discretionary Split */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold text-white">
                {tr("Fixed vs Variable Spend", "المصاريف الثابتة مقابل المتغيرة")}
              </h3>
              <span className="text-[11px] font-mono text-white/45 ltr-nums">
                {tr(`${fixedShare}% fixed`, `${fixedShare}% ثابت`)}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/[0.06] overflow-hidden flex">
              <div
                className="h-full bg-blue-500 transition-all duration-500"
                style={{ width: `${fixedShare}%` }}
                title={tr("Fixed & Essential Bills", "المصاريف والفواتير الثابتة")}
              />
              <div
                className="h-full bg-amber-400/85 transition-all duration-500"
                style={{
                  width: `${stats.expenses > 0 ? 100 - fixedShare : 0}%`,
                }}
                title={tr("Discretionary & Variable Spend", "المصاريف المتغيرة")}
              />
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] mt-2 text-white/55">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                {tr("Fixed:", "ثابت:")}{" "}
                <strong className={cn("font-mono text-white/85 ltr-nums", blur)}>
                  {formatCurrency(stats.fixedExpenses, defCur)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                {tr("Variable:", "متغير:")}{" "}
                <strong className={cn("font-mono text-white/85 ltr-nums", blur)}>
                  {formatCurrency(stats.variableExpenses, defCur)}
                </strong>
              </span>
            </div>
          </div>

          <div className="border-t border-white/[0.06] pt-3.5 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <Flame size={14} className="text-rose-400" />
                {tr("Largest Expenses", "أكبر المصاريف")}
              </h3>
              <span className="text-[11px] text-white/40">
                {tr("Tap for details", "اضغط للتفاصيل")}
              </span>
            </div>

            {stats.biggestExpenses.length === 0 ? (
              <p className="text-xs text-white/35 py-6 text-center my-auto">
                {tr("No expenses in this period.", "لا توجد مصاريف في هذه الفترة.")}
              </p>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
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
                        className="w-full py-2 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors flex items-center justify-between gap-2.5 text-start"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{
                              backgroundColor: `${catColor}20`,
                              color: catColor,
                            }}
                          >
                            <Icon size={13} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {tx.note || translateCategory(tx.category, lang)}
                            </p>
                            <p className="text-[10px] text-white/40 truncate">
                              {formatDayLabel(tx.date)} ·{" "}
                              {acc?.name ?? tr("Account", "حساب")}
                            </p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "text-xs font-bold font-mono text-rose-400 whitespace-nowrap tabular-nums ltr-nums",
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
