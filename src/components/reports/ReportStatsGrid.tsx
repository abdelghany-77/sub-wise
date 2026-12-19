import { TrendingUp, TrendingDown, Tag } from "lucide-react";
import { Card } from "../ui/Card";
import { formatCurrency, cn } from "../../lib/utils";
import { useT, translateCategory } from "../../lib/i18n";

interface ReportStatsGridProps {
  net: number;
  savingsRate: number;
  income: number;
  incomeChange: number;
  expenses: number;
  dailyAvgExpense: number;
  topCategoryName: string | null;
  topCategoryAmt: number;
  topCatShare: number;
  txCount: number;
  defCur: string;
  privacyMode: boolean;
}

export function ReportStatsGrid({
  net,
  savingsRate,
  income,
  incomeChange,
  expenses,
  dailyAvgExpense,
  topCategoryName,
  topCategoryAmt,
  topCatShare,
  txCount,
  defCur,
  privacyMode,
}: ReportStatsGridProps) {
  const { tr, lang } = useT();
  const blur = privacyMode && "privacy-blur";

  return (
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
          {tr(`${txCount} income & expense entries`, `${txCount} عملية دخل ومصروف`)}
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
          {formatCurrency(income, defCur)}
        </p>
        <p
          className={cn(
            "text-[11px] mt-0.5 break-words leading-snug",
            incomeChange === 0
              ? "text-white/35"
              : incomeChange > 0
                ? "text-emerald-400"
                : "text-rose-400",
          )}
        >
          {incomeChange !== 0 ? (
            <>
              <span className="ltr-nums">
                {incomeChange > 0 ? "+" : ""}
                {incomeChange.toFixed(0)}%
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
          {formatCurrency(expenses, defCur)}
        </p>
        <p className={cn("text-[11px] text-white/40 mt-0.5 break-words leading-snug", blur)}>
          {tr("Avg", "متوسط")}{" "}
          <span className="ltr-nums">{formatCurrency(Math.round(dailyAvgExpense), defCur)}</span>{" "}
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
          {topCategoryName
            ? translateCategory(topCategoryName, lang)
            : tr("None yet", "لا يوجد بعد")}
        </p>
        <p
          className={cn(
            "text-[11px] text-amber-300/80 font-mono mt-0.5 break-words leading-snug",
            blur,
          )}
        >
          {topCategoryName ? (
            <>
              <span className="ltr-nums">{topCatShare}%</span> ·{" "}
              <span className="ltr-nums">{formatCurrency(topCategoryAmt, defCur)}</span>
            </>
          ) : (
            tr("No expenses in period", "لا توجد مصاريف في هذه الفترة")
          )}
        </p>
      </Card>
    </div>
  );
}
