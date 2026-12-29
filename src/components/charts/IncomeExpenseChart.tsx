import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { formatCurrency, tryAmountInBase, cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import { useThemeColors } from "../../hooks/useThemeColors";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl p-3 shadow-modal">
      <p className="text-muted text-xs mb-1.5">{label}</p>
      {payload.map((p) => (
        <p
          key={p.name}
          className="text-xs font-semibold tabular-nums flex items-center gap-1.5"
          style={{ color: p.color }}
        >
          <span>{p.name}:</span>
          <span className="ltr-nums">
            {p.value < 0 ? "-" : ""}
            {formatCurrency(Math.abs(p.value))}
          </span>
        </p>
      ))}
    </div>
  );
}

export function IncomeExpenseChart() {
  const { transactions, accounts, exchangeRates, privacyMode } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      accounts: s.accounts,
      exchangeRates: s.exchangeRates,
      privacyMode: s.privacyMode,
    })),
  );
  const { tr, lang } = useT();
  const themeColors = useThemeColors();

  const chartData = useMemo(() => {
    const accMap = new Map(accounts.map((a) => [a.id, a]));
    const now = new Date();
    const months: {
      key: string;
      label: string;
      income: number;
      expense: number;
    }[] = [];

    const locale = lang === "ar" ? "ar-EG" : "en-US";
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString(locale, {
        month: "short",
        year: "2-digit",
      });
      months.push({ key, label, income: 0, expense: 0 });
    }

    for (const tx of transactions) {
      if (tx.type === "transfer" || tx.isIou || tx.isReconciliation) continue;
      const txMonth = tx.date.slice(0, 7);
      const entry = months.find((m) => m.key === txMonth);
      if (entry) {
        const baseAmt = tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates);
        if (baseAmt === null) continue;
        if (tx.type === "income") entry.income += baseAmt;
        else entry.expense += baseAmt;
      }
    }

    const firstActiveIdx = months.findIndex((m) => m.income > 0 || m.expense > 0);
    if (firstActiveIdx > 0) {
      const startIdx = Math.min(firstActiveIdx, Math.max(0, months.length - 3));
      return months.slice(startIdx);
    }
    return months;
  }, [transactions, accounts, exchangeRates, lang]);

  if (chartData.every((d) => d.income === 0 && d.expense === 0)) {
    return (
      <Card className="min-h-[320px] flex flex-col justify-between">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            {tr("Income vs Expenses", "الدخل مقابل المصاريف")}
          </h3>
          <p className="text-xs text-muted mt-0.5">
            {tr("Monthly cashflow", "التدفق النقدي الشهري")}
          </p>
        </div>
        <div className="flex-1 flex items-center justify-center text-muted text-xs">
          {tr("No data for the last 6 months", "لا توجد بيانات لآخر 6 أشهر")}
        </div>
      </Card>
    );
  }

  const totalRangeNet = chartData.reduce((s, d) => s + d.income - d.expense, 0);

  return (
    <Card className="flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 mb-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            {tr("Income vs Expenses", "الدخل مقابل المصاريف")}
          </h3>
          <p className="text-xs text-muted mt-0.5">
            {tr(`Last ${chartData.length} months`, `آخر ${chartData.length} أشهر`)}
          </p>
        </div>
        <span
          className={cn(
            "text-xs font-bold tabular-nums ltr-nums",
            totalRangeNet >= 0 ? "text-up" : "text-down",
            privacyMode && "privacy-blur",
          )}
        >
          {totalRangeNet >= 0 ? "+" : "-"}
          {formatCurrency(Math.abs(totalRangeNet))}
        </span>
      </div>
      <div
        dir="ltr"
        className={cn(
          "w-full h-[240px] transition-all duration-300",
          privacyMode && "privacy-blur pointer-events-none",
        )}
      >
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData} margin={{ top: 8, right: 6, bottom: 0, left: -10 }} barGap={6}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={themeColors.border}
              strokeOpacity={0.6}
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: themeColors.muted, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: themeColors.muted, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) =>
                Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : String(v)
              }
              width={40}
            />
            <Tooltip
              content={<CustomTooltip />}
              cursor={{ fill: themeColors.border, opacity: 0.25 }}
            />
            <Legend wrapperStyle={{ fontSize: 11, color: themeColors.muted }} />
            <Bar
              dataKey="income"
              name={tr("Income", "الدخل")}
              fill={themeColors.up}
              radius={[6, 6, 0, 0]}
              maxBarSize={32}
              isAnimationActive={false}
            />
            <Bar
              dataKey="expense"
              name={tr("Expenses", "المصاريف")}
              fill={themeColors.down}
              radius={[6, 6, 0, 0]}
              maxBarSize={32}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
