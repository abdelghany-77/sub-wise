import { useState, useMemo, Suspense, lazy } from "react";
import { Flame, ChevronLeft, ChevronRight, Calendar, FileDown } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";
import { TransactionDetailModal } from "../transactions/TransactionDetailModal";
import { ReportStatsGrid } from "./ReportStatsGrid";
import { CategoryBreakdownSection } from "./CategoryBreakdownSection";
import { TagBreakdownCard } from "./TagBreakdownCard";
import { aggregateSpendByTag } from "../../lib/tags";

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
import { getCategoryColor, getCategoryIcon } from "../transactions/transactionMeta";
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
import type { Transaction } from "../../types";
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
  const addToast = useToastStore((s) => s.addToast);
  const { tr, lang, isRtl } = useT();
  const [exportingPdf, setExportingPdf] = useState(false);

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
  const [breakdownTab, setBreakdownTab] = useState<"spending" | "income">("spending");
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const { periodLabel, totalDaysInPeriod, isDateInPeriod, isDateInPrevPeriod } = useMemo(() => {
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
        totalDaysInPeriod: monthOffset === 0 ? cycle.currentDayInCycle : cycle.totalDays,
        isDateInPeriod: cycle.isDateInCycle,
        isDateInPrevPeriod: prevCycle.isDateInCycle,
      };
    }

    const target = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1);
    const prev = new Date(now.getFullYear(), now.getMonth() - monthOffset - 1, 1);
    const mKey = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
    const pKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
    const daysInTarget = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();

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
        incomeSources[tx.category] = (incomeSources[tx.category] ?? 0) + baseAmt;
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
    const biggestExpenses = expenseTxs.sort((a, b) => b.baseAmt - a.baseAmt).slice(0, 5);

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

    const incomeChange = prevIncome > 0 ? ((income - prevIncome) / prevIncome) * 100 : 0;
    const expenseChange = prevExpenses > 0 ? ((expenses - prevExpenses) / prevExpenses) * 100 : 0;

    const topCat = topCategories[0];
    const topCatShare = topCat && expenses > 0 ? Math.round((topCat[1] / expenses) * 100) : 0;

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
      topTags: aggregateSpendByTag(periodTxs, accounts, exchangeRates),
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
  const savingsRate = stats.income > 0 ? Math.round((net / stats.income) * 100) : 0;
  const defCur = "EGP";
  const fixedShare =
    stats.expenses > 0 ? Math.round((stats.fixedExpenses / stats.expenses) * 100) : 0;
  const blur = privacyMode && "privacy-blur";

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const { exportMonthlyReportPdf } = await import("../../lib/pdf/monthlyReportPdf");
      const res = await exportMonthlyReportPdf({
        periodLabel,
        lang,
        currency: defCur,
        income: stats.income,
        expenses: stats.expenses,
        net,
        savingsRate,
        topCategories: stats.topCategories.map(([cat, amt]) => [translateCategory(cat, lang), amt]),
        topTags: stats.topTags,
        accounts: accounts.map((a) => ({
          name: a.name,
          balance: a.balance,
          currency: getAccountBalanceCurrency(a),
        })),
      });
      addToast({
        type: "success",
        message:
          res === "shared"
            ? tr("PDF report ready to share.", "تقرير PDF جاهز للمشاركة.")
            : tr("Monthly PDF report downloaded.", "تم تنزيل التقرير الشهري PDF."),
      });
    } catch {
      addToast({
        type: "error",
        message: tr("Failed to generate PDF report.", "تعذر إنشاء تقرير PDF."),
      });
    } finally {
      setExportingPdf(false);
    }
  };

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
                : "text-muted hover:text-ink hover:bg-ink/[0.06]",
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
                : "text-muted hover:text-ink hover:bg-ink/[0.06]",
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
                  : "text-muted hover:text-ink hover:bg-ink/[0.06]",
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
                className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-ink/[0.08] transition-all"
                aria-label={tr("Previous period", "الفترة السابقة")}
              >
                {isRtl ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
              </button>
              <span className="text-xs sm:text-sm font-semibold text-ink min-w-[126px] text-center font-mono">
                {periodLabel}
              </span>
              <button
                type="button"
                onClick={() => setMonthOffset((o) => Math.max(0, o - 1))}
                disabled={monthOffset === 0}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-ink/[0.08] transition-all disabled:opacity-25"
                aria-label={tr("Next period", "الفترة التالية")}
              >
                {isRtl ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ink/[0.04] border border-border text-xs font-mono text-muted">
              <Calendar size={12} className="text-blue-400" />
              {tr(`Rolling 30d (${stats.txCount} records)`, `آخر 30 يوم (${stats.txCount} حركة)`)}
            </span>
          )}
          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-bg border border-border hover:border-accent/50 text-xs font-semibold text-ink disabled:opacity-50 transition-colors"
            aria-label={tr("Export Monthly PDF Report", "تصدير التقرير الشهري PDF")}
          >
            <FileDown size={13} className="text-accent" />
            <span>{exportingPdf ? tr("...", "...") : "PDF"}</span>
          </button>
        </div>
      </div>

      {/* Executive KPI Strip */}
      <ReportStatsGrid
        net={net}
        savingsRate={savingsRate}
        income={stats.income}
        incomeChange={stats.incomeChange}
        expenses={stats.expenses}
        dailyAvgExpense={stats.dailyAvgExpense}
        topCategoryName={stats.topCategoryName}
        topCategoryAmt={stats.topCategoryAmt}
        topCatShare={stats.topCatShare}
        txCount={stats.txCount}
        defCur={defCur}
        privacyMode={privacyMode}
      />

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
        <CategoryBreakdownSection
          periodLabel={periodLabel}
          breakdownTab={breakdownTab}
          onTabChange={setBreakdownTab}
          topCategories={stats.topCategories}
          topIncome={stats.topIncome}
          totalExpenses={stats.expenses}
          totalIncome={stats.income}
          customCategories={customCategories}
          defCur={defCur}
          privacyMode={privacyMode}
        />

        <Card padding="sm" className="lg:col-span-5 flex flex-col gap-4 p-4 sm:p-5">
          {/* Fixed vs Discretionary Split */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold text-ink">
                {tr("Fixed vs Variable Spend", "المصاريف الثابتة مقابل المتغيرة")}
              </h3>
              <span className="text-[11px] font-mono text-muted ltr-nums">
                {tr(`${fixedShare}% fixed`, `${fixedShare}% ثابت`)}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-ink/[0.04] overflow-hidden flex">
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
            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] mt-2 text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                {tr("Fixed:", "ثابت:")}{" "}
                <strong className={cn("font-mono text-ink/85 ltr-nums", blur)}>
                  {formatCurrency(stats.fixedExpenses, defCur)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                {tr("Variable:", "متغير:")}{" "}
                <strong className={cn("font-mono text-ink/85 ltr-nums", blur)}>
                  {formatCurrency(stats.variableExpenses, defCur)}
                </strong>
              </span>
            </div>
          </div>

          <div className="border-t border-border pt-3.5 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                <Flame size={14} className="text-rose-400" />
                {tr("Largest Expenses", "أكبر المصاريف")}
              </h3>
              <span className="text-[11px] text-muted">
                {tr("Tap for details", "اضغط للتفاصيل")}
              </span>
            </div>

            {stats.biggestExpenses.length === 0 ? (
              <p className="text-xs text-muted/60 py-6 text-center my-auto">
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
                        className="w-full py-2 px-1.5 rounded-lg hover:bg-ink/[0.06] transition-colors flex items-center justify-between gap-2.5 text-start"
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
                            <p className="text-xs font-semibold text-ink truncate">
                              {tx.note || translateCategory(tx.category, lang)}
                            </p>
                            <p className="text-[10px] text-muted truncate">
                              {formatDayLabel(tx.date)} · {acc?.name ?? tr("Account", "حساب")}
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

      <TagBreakdownCard
        rows={stats.topTags}
        totalExpenses={stats.expenses}
        currency={defCur}
        privacyMode={privacyMode}
      />

      <TransactionDetailModal transaction={selectedTx} onClose={() => setSelectedTx(null)} />
    </div>
  );
}
