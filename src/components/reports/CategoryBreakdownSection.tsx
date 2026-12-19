import { Activity } from "lucide-react";
import { Card } from "../ui/Card";
import { getCategoryIcon } from "../transactions/transactionMeta";
import { formatCurrency, cn } from "../../lib/utils";
import {
  CATEGORY_COLORS,
  DEFAULT_MUTED_COLOR,
  DEFAULT_UP_COLOR,
  type CustomCategory,
} from "../../types";
import { useT, translateCategory } from "../../lib/i18n";

interface CategoryBreakdownSectionProps {
  periodLabel: string;
  breakdownTab: "spending" | "income";
  onTabChange: (tab: "spending" | "income") => void;
  topCategories: Array<[string, number]>;
  topIncome: Array<[string, number]>;
  totalExpenses: number;
  totalIncome: number;
  customCategories: CustomCategory[];
  defCur: string;
  privacyMode: boolean;
}

export function CategoryBreakdownSection({
  periodLabel,
  breakdownTab,
  onTabChange,
  topCategories,
  topIncome,
  totalExpenses,
  totalIncome,
  customCategories,
  defCur,
  privacyMode,
}: CategoryBreakdownSectionProps) {
  const { tr, lang } = useT();
  const blur = privacyMode && "privacy-blur";

  const isSpending = breakdownTab === "spending";
  const rows = isSpending ? topCategories : topIncome;
  const total = isSpending ? totalExpenses : totalIncome;

  return (
    <Card padding="sm" className="lg:col-span-7 flex flex-col p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-3.5">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            {tr("Category Breakdown", "توزيع الفئات")}
          </h3>
          <p className="text-[11px] text-muted">{periodLabel}</p>
        </div>
        <div className="flex bg-ink/[0.04] border border-border rounded-xl p-0.5 gap-0.5">
          {(["spending", "income"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => onTabChange(tab)}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-semibold transition-all",
                breakdownTab === tab
                  ? tab === "spending"
                    ? "bg-rose-500/85 text-white shadow-sm"
                    : "bg-emerald-500/85 text-white shadow-sm"
                  : "text-muted hover:text-ink",
              )}
            >
              {tab === "spending" ? tr("Spending", "المصاريف") : tr("Income", "الدخل")}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
          <Activity size={24} className="text-muted/60 mb-2" />
          <p className="text-muted text-xs">
            {isSpending
              ? tr("No expenses recorded in this period.", "لا توجد مصاريف مسجلة في هذه الفترة.")
              : tr("No income recorded in this period.", "لا يوجد دخل مسجل في هذه الفترة.")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map(([cat, amount]) => {
            const pct = total > 0 ? (amount / total) * 100 : 0;
            const customColor = customCategories.find((c) => c.name === cat)?.color;
            const color =
              customColor ??
              CATEGORY_COLORS[cat] ??
              (isSpending ? DEFAULT_MUTED_COLOR : DEFAULT_UP_COLOR);
            const Icon = getCategoryIcon(cat, isSpending ? "expense" : "income");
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
                    <span className="text-ink/85 font-medium truncate">
                      {translateCategory(cat, lang)}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "font-mono font-semibold text-ink/85 whitespace-nowrap tabular-nums ltr-nums",
                      blur,
                    )}
                  >
                    {formatCurrency(amount, defCur)}{" "}
                    <span className="text-muted font-normal">({pct.toFixed(0)}%)</span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-ink/[0.04] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
