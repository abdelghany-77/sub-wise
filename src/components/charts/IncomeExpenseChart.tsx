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
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { formatCurrency, tryAmountInBase, cn } from "../../lib/utils";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-3 shadow-xl">
      <p className="text-white/50 text-xs mb-2">{label}</p>
      {payload.map((p) => (
        <p
          key={p.name}
          className="text-sm font-mono font-medium tabular-nums"
          style={{ color: p.color }}
        >
          {p.name}: {p.value < 0 ? "-" : ""}
          {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  );
}

export function IncomeExpenseChart() {
  const { transactions, accounts, exchangeRates, privacyMode } = useStore();

  const chartData = useMemo(() => {
    const accMap = new Map(accounts.map((a) => [a.id, a]));
    const now = new Date();
    const months: {
      key: string;
      label: string;
      income: number;
      expense: number;
    }[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", {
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
        const baseAmt = tryAmountInBase(
          tx.amount,
          accMap.get(tx.accountId),
          exchangeRates,
        );
        if (baseAmt === null) continue;
        if (tx.type === "income") entry.income += baseAmt;
        else entry.expense += baseAmt;
      }
    }

    // Trim empty leading months if history only started recently (keep at least 3 months for visual balance)
    const firstActiveIdx = months.findIndex((m) => m.income > 0 || m.expense > 0);
    if (firstActiveIdx > 0) {
      const startIdx = Math.min(firstActiveIdx, Math.max(0, months.length - 3));
      return months.slice(startIdx);
    }
    return months;
  }, [transactions, accounts, exchangeRates]);

  if (chartData.every((d) => d.income === 0 && d.expense === 0)) {
    return (
      <Card padding="sm" className="min-h-[320px] flex flex-col justify-between p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold text-white">Income vs Expenses</h3>
          <p className="text-[11px] text-white/40">Monthly cashflow comparison</p>
        </div>
        <div className="flex-1 flex items-center justify-center text-white/30 text-xs">
          No data for the last 6 months
        </div>
      </Card>
    );
  }

  const totalRangeNet = chartData.reduce((s, d) => s + d.income - d.expense, 0);

  return (
    <Card padding="sm" className="flex flex-col justify-between p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-white">Income vs Expenses</h3>
          <p className="text-[11px] text-white/40">
            {chartData.length}-month cashflow comparison
          </p>
        </div>
        <span
          className={cn(
            "px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border",
            totalRangeNet >= 0
              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/25"
              : "bg-rose-500/15 text-rose-300 border-rose-500/25",
            privacyMode && "privacy-blur",
          )}
        >
          Net {totalRangeNet >= 0 ? "+" : "-"}
          {formatCurrency(totalRangeNet)}
        </span>
      </div>
      <div
        className={cn(
          "w-full h-[240px] transition-all duration-300",
          privacyMode && "privacy-blur pointer-events-none",
        )}
      >
        <ResponsiveContainer width="100%" height={240}>
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 6, bottom: 0, left: -10 }}
            barGap={6}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.05)"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "rgba(255,255,255,0.35)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) =>
                Math.abs(v) >= 1000
                  ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`
                  : String(v)
              }
              width={40}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
            <Legend
              wrapperStyle={{ fontSize: 11, color: "rgba(255,255,255,0.55)" }}
            />
            <Bar
              dataKey="income"
              name="Income"
              fill="#34d399"
              radius={[5, 5, 0, 0]}
              maxBarSize={34}
              isAnimationActive={false}
            />
            <Bar
              dataKey="expense"
              name="Expenses"
              fill="#fb7185"
              radius={[5, 5, 0, 0]}
              maxBarSize={34}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
