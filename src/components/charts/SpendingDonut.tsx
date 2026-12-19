import { useMemo } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { SectionTitle } from "../ui/SectionTitle";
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
    <div className="bg-card border border-border rounded-xl p-2.5">
      <p className="text-muted text-xs mb-0.5">{translateCategory(item.name, lang)}</p>
      <p className="text-ink font-bold text-sm ltr-nums tabular-nums">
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
      fill="var(--on-accent)"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={10}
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
  } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      accounts: s.accounts,
      exchangeRates: s.exchangeRates,
      customCategories: s.customCategories,
      privacyMode: s.privacyMode,
      settings: s.settings,
    })),
  );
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
      .slice(0, 6);
  }, [transactions, accounts, exchangeRates, cycle]);

  const total = data.reduce((s, d) => s + d.value, 0);

  if (data.length === 0) {
    return (
      <div className="space-y-3 h-full flex flex-col">
        <SectionTitle>{tr("Category Breakdown", "توزيع المصروفات")}</SectionTitle>
        <Card className="flex-1 min-h-[240px] flex flex-col justify-between">
          <p className="text-xs text-muted ltr-nums">{cycle.cycleLabel}</p>
          <div className="flex-1 flex items-center justify-center text-muted text-xs">
            {tr("No expense data yet for this cycle", "لا توجد مصروفات مسجّلة في هذه الدورة بعد")}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-3 h-full flex flex-col">
      <SectionTitle>
        {tr("Category Breakdown", "توزيع المصروفات")}
      </SectionTitle>
      <Card className="flex-1 min-h-[260px] flex flex-col justify-between gap-3">
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <span className="text-xs text-muted ltr-nums">{cycle.cycleLabel}</span>
          <span
            className={cn(
              "text-sm font-bold text-down ltr-nums tabular-nums",
              privacyMode && "privacy-blur",
            )}
          >
            -{formatCurrency(total)}
          </span>
        </div>

        <div
          dir="ltr"
          className={cn(
            "w-full flex-1 min-h-[156px] relative flex items-center justify-center",
            privacyMode && "privacy-blur pointer-events-none",
          )}
        >
          <ResponsiveContainer width="100%" height={156}>
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={42}
                outerRadius={72}
                paddingAngle={2}
                dataKey="value"
                labelLine={false}
                label={CustomLabel}
                isAnimationActive={false}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={colorLookup[entry.name] ?? "var(--accent)"}
                    stroke="transparent"
                  />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip lang={lang} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-3 border-t border-border">
          {data.slice(0, 4).map((entry) => (
            <div key={entry.name} className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{
                  backgroundColor: colorLookup[entry.name] ?? "var(--accent)",
                }}
              />
              <span className="text-xs text-muted truncate">
                {translateCategory(entry.name, lang)}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
