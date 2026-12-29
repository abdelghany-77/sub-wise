import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn, formatCurrency } from "../../../lib/utils";
import type { InvestmentHolding, WatchlistItem } from "../../../types/investments";
import type { ChartDatum, ChartRange, TranslateFn } from "./helpers";
import { useThemeColors } from "../../../hooks/useThemeColors";

interface DecisionChartSectionProps {
  chartData: ChartDatum[];
  chartRange: ChartRange;
  onChangeChartRange: (r: ChartRange) => void;
  holding?: InvestmentHolding | null;
  watchlistItem?: WatchlistItem | null;
  sma50: number | null;
  cur: string;
  tr: TranslateFn;
}

export function DecisionChartSection({
  chartData,
  chartRange,
  onChangeChartRange,
  holding,
  watchlistItem,
  sma50,
  cur,
  tr,
}: DecisionChartSectionProps) {
  const themeColors = useThemeColors();
  return (
    <div className="p-3.5 rounded-2xl bg-ink/[0.04] border border-border">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h4 className="text-xs font-semibold text-ink">
            {tr("Price History & Key Levels", "حركة السعر والمستويات الرئيسية")}
          </h4>
          <p className="text-[11px] text-muted">
            {tr("Overlays:", "الخطوط:")}{" "}
            {holding ? tr("Avg Cost", "متوسط التكلفة") : tr("Target Entry", "سعر الشراء المستهدف")}{" "}
            · SMA-50 · {tr("Target 1", "الهدف الأول")}
          </p>
        </div>
        <div
          dir="ltr"
          className="flex items-center gap-1 p-0.5 rounded-lg bg-ink/[0.04] border border-border"
        >
          {(["1M", "3M", "6M", "1Y"] as ChartRange[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onChangeChartRange(r)}
              className={cn(
                "px-2.5 py-1 rounded-md text-[11px] font-semibold font-mono transition-colors",
                chartRange === r ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {chartData.length >= 2 ? (
        <div dir="ltr" className="w-full h-[220px]">
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
              <defs>
                <linearGradient id="invPriceGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={themeColors.accent} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={themeColors.accent} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={themeColors.border}
                strokeOpacity={0.6}
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tick={{ fill: themeColors.muted, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={["auto", "auto"]}
                tick={{ fill: themeColors.muted, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: themeColors.card,
                  border: `1px solid ${themeColors.border}`,
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: themeColors.text,
                }}
                formatter={(val: number) => [formatCurrency(val, cur), "Close"]}
              />
              {holding && holding.avgCost > 0 && (
                <ReferenceLine
                  y={holding.avgCost}
                  stroke={themeColors.sky}
                  strokeDasharray="4 4"
                  label={{
                    value: `Avg ${holding.avgCost}`,
                    position: "insideTopLeft",
                    fill: themeColors.sky,
                    fontSize: 10,
                  }}
                />
              )}
              {!holding && watchlistItem?.targetBuyPrice && (
                <ReferenceLine
                  y={watchlistItem.targetBuyPrice}
                  stroke={themeColors.up}
                  strokeDasharray="4 4"
                  label={{
                    value: `Target ${watchlistItem.targetBuyPrice}`,
                    position: "insideTopLeft",
                    fill: themeColors.up,
                    fontSize: 10,
                  }}
                />
              )}
              {sma50 && (
                <ReferenceLine y={sma50} stroke={themeColors.amber} strokeDasharray="2 3" />
              )}
              <Area
                type="monotone"
                dataKey="close"
                stroke={themeColors.accent}
                strokeWidth={2}
                fill="url(#invPriceGrad)"
                isAnimationActive={false}
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-36 flex items-center justify-center text-xs text-muted text-center px-4">
          {tr(
            "Click Refresh above to load live historical candles for this symbol.",
            "اضغط على تحديث بالأعلى لتحميل البيانات التاريخية المباشرة لهذا السهم.",
          )}
        </div>
      )}
    </div>
  );
}
