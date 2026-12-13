import { useMemo } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { formatCurrency, getFinancialCycle, tryAmountInBase, cn } from "../../lib/utils";
import { CATEGORY_COLORS, type AppLanguage } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ name: string; value: number; payload: { fill: string } }>;
  lang: AppLanguage;
}

function CustomTooltip({ active, payload, lang }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-2.5 shadow-xl">
      <p className="text-white/60 text-[11px] mb-0.5">{translateCategory(item.name, lang)}</p>
      <p className="text-white font-bold font-mono text-xs ltr-nums">
        {formatCurrency(item.value)}
      </p>
    </div>
  );
}

const RADIAN = Math.PI / 180;
interface LabelProps {
  cx: number;
  cy: number;
  midAngle: number;
  innerRadius: number;
  outerRadius: number;
  percent: number;
}
function CustomLabel({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  percent,
}: LabelProps) {
  if (percent < 0.08) return null;
  const r = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return (
    <text
      x={x}
      y={y}
      fill="white"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={9}
      fontWeight="700"
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
}

export function SpendingDonut() {
  const {
    transactions,
    accounts,
    exchangeRates,
    customCategories,
    privacyMode,
    settings,
  } = useStore();
  const { tr, lang } = useT();

  const cycle = useMemo(
    () => getFinancialCycle(new Date(), settings.monthStartsOnDay ?? 1),
    [settings.monthStartsOnDay],
  );

  const colorLookup = useMemo(() => {
    const map: Record<string, string> = { ...CATEGORY_COLORS };
    for (const c of customCategories ?? []) {
      map[c.name] = c.color;
    }
    return map;
  }, [customCategories]);

  const data = useMemo(() => {
    const accMap = new Map(accounts.map((a) => [a.id, a]));
    const byCategory = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== "expense" || tx.isIou || tx.isReconciliation) continue;
      if (!cycle.isDateInCycle(tx.date)) continue;
      const baseAmt = tryAmountInBase(
        tx.amount,
        accMap.get(tx.accountId),
        exchangeRates,
      );
      if (baseAmt === null) continue;
      byCategory.set(tx.category, (byCategory.get(tx.category) ?? 0) + baseAmt);
    }
    return Array.from(byCategory.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6); // top 6 categories
  }, [transactions, accounts, exchangeRates, cycle]);

  const total = data.reduce((s, d) => s + d.value, 0);

  if (data.length === 0) {
    return (
      <Card className="h-full min-h-[270px] flex flex-col justify-between p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold text-white">
            {tr("Category Breakdown", "توزيع المصروفات")}
          </h3>
          <p className="text-[11px] text-white/40 ltr-nums">{cycle.cycleLabel}</p>
        </div>
        <div className="flex-1 flex items-center justify-center text-white/30 text-xs">
          {tr("No expense data yet for this cycle", "لا توجد مصروفات مسجّلة في هذه الدورة بعد")}
        </div>
      </Card>
    );
  }

  return (
    <Card className="h-full min-h-[270px] flex flex-col justify-between p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">
            {tr("Category Breakdown", "توزيع المصروفات")}
          </h3>
          <p
            className={cn(
              "text-[11px] text-white/40 tabular-nums flex items-center gap-1 flex-wrap",
              privacyMode && "privacy-blur",
            )}
          >
            <span className="ltr-nums">{cycle.cycleLabel}:</span>
            <span className="font-mono ltr-nums">{formatCurrency(total)}</span>
          </p>
        </div>
      </div>

      <div
        dir="ltr"
        className={cn(
          "w-full flex-1 min-h-0 relative flex items-center justify-center transition-all duration-300 py-1",
          privacyMode && "privacy-blur pointer-events-none",
        )}
      >
        <ResponsiveContainer width="100%" height={160}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={42}
              outerRadius={74}
              paddingAngle={3}
              dataKey="value"
              labelLine={false}
              label={CustomLabel}
              isAnimationActive={false}
            >
              {data.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={colorLookup[entry.name] ?? "#7c3aed"}
                  stroke="transparent"
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip lang={lang} />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Custom Compact Legend Grid */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-2 border-t border-white/[0.04]">
        {data.slice(0, 4).map((entry) => (
          <div key={entry.name} className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{
                backgroundColor: colorLookup[entry.name] ?? "#7c3aed",
              }}
            />
            <span className="text-[10px] text-white/60 truncate">
              {translateCategory(entry.name, lang)}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
