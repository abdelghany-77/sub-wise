import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Card } from "../ui/Card";
import { cn, formatCurrency } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import { useThemeColors } from "../../hooks/useThemeColors";
import {
  buildPortfolioEquitySeries,
  type EquityRange,
  type PortfolioHistoryHoldingInput,
} from "../../lib/portfolioHistory";
import type { CandlePoint } from "../../types/investments";

interface PortfolioEquityChartProps {
  holdings: PortfolioHistoryHoldingInput[];
  displayCurrency: "EGP" | "USD";
  convertToDisplayCurrency: (amount: number, fromCurrency: string) => number;
  goldCandles24k?: CandlePoint[];
  egx30Candles?: CandlePoint[];
  onRequestEgx30?: () => void;
  privacyMode?: boolean;
}

const RANGES: EquityRange[] = ["1M", "3M", "6M", "1Y"];

export function PortfolioEquityChart({
  holdings,
  displayCurrency,
  convertToDisplayCurrency,
  goldCandles24k = [],
  egx30Candles = [],
  onRequestEgx30,
  privacyMode = false,
}: PortfolioEquityChartProps) {
  const { tr } = useT();
  const themeColors = useThemeColors();
  const [range, setRange] = useState<EquityRange>("3M");
  const [mode, setMode] = useState<"value" | "compare">("value");
  const [showGold, setShowGold] = useState(true);
  const [showEgx30, setShowEgx30] = useState(true);

  const series = useMemo(
    () =>
      buildPortfolioEquitySeries({
        holdings,
        convertToDisplayCurrency,
        range,
        goldCandles24k,
        egx30Candles,
      }),
    [holdings, convertToDisplayCurrency, range, goldCandles24k, egx30Candles],
  );

  if (series.length < 2) return null;

  const first = series[0];
  const last = series[series.length - 1];
  const deltaVal = last.portfolioValue - first.portfolioValue;
  const deltaPct = last.portfolioPct;
  const isPositive = deltaPct >= 0;
  const strokeColor = isPositive ? themeColors.up : themeColors.down;
  const hasGoldBenchmark = series.some((p) => p.goldPct !== null);
  const hasEgxBenchmark = series.some((p) => p.egx30Pct !== null);

  const handleCompareClick = () => {
    setMode("compare");
    if (egx30Candles.length === 0 && onRequestEgx30) {
      onRequestEgx30();
    }
  };

  return (
    <Card className="p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-ink">
              {tr("Portfolio Performance", "أداء المحفظة الإجمالي")}
            </h3>
            <span
              className={cn(
                "inline-flex items-center gap-1 text-xs font-mono font-bold tabular-nums ltr-nums",
                isPositive ? "text-emerald-400" : "text-rose-400",
              )}
            >
              {isPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
              {isPositive ? "+" : ""}
              {deltaPct.toFixed(2)}%
            </span>
            <span
              className={cn(
                "text-xs font-mono text-muted tabular-nums ltr-nums",
                privacyMode && "privacy-blur",
              )}
            >
              ({isPositive ? "+" : "-"}
              {formatCurrency(Math.abs(deltaVal), displayCurrency)} · {range})
            </span>
          </div>
          <p className="text-[11px] text-muted mt-0.5">
            {mode === "value"
              ? tr(
                  "Combined historical value of your Stocks, Gold & portfolio assets",
                  "القيمة التاريخية المجمّعة للأسهم والذهب وباقي أصول المحفظة",
                )
              : tr(
                  "Normalized % return vs Egypt Gold 24K & EGX30",
                  "مقارنة نسبة العائد مقابل ذهب عيار 24 ومؤشر البورصة EGX30",
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode toggle: Value vs Benchmark % */}
          <div className="inline-flex p-0.5 rounded-lg bg-ink/[0.04] border border-border">
            <button
              type="button"
              onClick={() => setMode("value")}
              className={cn(
                "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap",
                mode === "value" ? "bg-ink/[0.08] text-ink" : "text-muted hover:text-ink",
              )}
            >
              {tr("Value", "القيمة")}
            </button>
            <button
              type="button"
              onClick={handleCompareClick}
              className={cn(
                "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap",
                mode === "compare" ? "bg-ink/[0.08] text-ink" : "text-muted hover:text-ink",
              )}
            >
              {tr("vs Gold / EGX30", "مقابل الذهب / EGX30")}
            </button>
          </div>

          {/* Time Range Selector */}
          <div
            className="inline-flex p-0.5 rounded-lg bg-ink/[0.04] border border-border"
            dir="ltr"
          >
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={cn(
                  "px-2 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors whitespace-nowrap",
                  range === r ? "bg-blue-600 text-white" : "text-muted hover:text-ink",
                )}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Benchmark legend toggles in Compare mode */}
      {mode === "compare" && (
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-ink/85 font-medium">
            <span className="w-2.5 h-0.5 rounded-full bg-blue-400 inline-block" />
            <span>{tr("Your Portfolio", "محفظتك")}</span>
            <span className="font-mono ltr-nums">
              ({deltaPct >= 0 ? "+" : ""}
              {deltaPct.toFixed(1)}%)
            </span>
          </span>
          {hasGoldBenchmark && (
            <button
              type="button"
              onClick={() => setShowGold((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 transition-opacity",
                showGold ? "text-amber-300" : "text-muted/60 line-through",
              )}
            >
              <span className="w-2.5 h-0.5 rounded-full bg-amber-400 inline-block" />
              <span>{tr("Gold 24K", "ذهب 24")}</span>
              <span className="font-mono ltr-nums">
                (
                {last.goldPct !== null
                  ? `${last.goldPct >= 0 ? "+" : ""}${last.goldPct.toFixed(1)}%`
                  : "--"}
                )
              </span>
            </button>
          )}
          {hasEgxBenchmark && (
            <button
              type="button"
              onClick={() => setShowEgx30((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 transition-opacity",
                showEgx30 ? "text-emerald-300" : "text-muted/60 line-through",
              )}
            >
              <span className="w-2.5 h-0.5 rounded-full bg-emerald-400 inline-block" />
              <span>EGX30</span>
              <span className="font-mono ltr-nums">
                (
                {last.egx30Pct !== null
                  ? `${last.egx30Pct >= 0 ? "+" : ""}${last.egx30Pct.toFixed(1)}%`
                  : "--"}
                )
              </span>
            </button>
          )}
        </div>
      )}

      <div className="h-[205px] w-full" dir="ltr">
        <ResponsiveContainer width="100%" height={205}>
          {mode === "value" ? (
            <AreaChart data={series} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="portfolioEqFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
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
                tickLine={false}
                axisLine={false}
                minTickGap={34}
                tickFormatter={(d: string) => d.slice(5)}
              />
              <YAxis
                tick={{ fill: themeColors.muted, fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={58}
                domain={["auto", "auto"]}
                tickFormatter={(v: number) =>
                  privacyMode
                    ? "•••"
                    : v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}M`
                      : v >= 1_000
                        ? `${(v / 1_000).toFixed(0)}k`
                        : String(Math.round(v))
                }
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: themeColors.card,
                  border: `1px solid ${themeColors.border}`,
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: themeColors.text,
                }}
                labelStyle={{ color: themeColors.muted, marginBottom: "4px" }}
                formatter={(val: number) => [
                  privacyMode ? "••••••" : formatCurrency(val, displayCurrency),
                  tr("Portfolio", "المحفظة"),
                ]}
              />
              <Area
                type="monotone"
                dataKey="portfolioValue"
                stroke={strokeColor}
                strokeWidth={2}
                fill="url(#portfolioEqFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          ) : (
            <LineChart data={series} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={themeColors.border}
                strokeOpacity={0.6}
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tick={{ fill: themeColors.muted, fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                minTickGap={34}
                tickFormatter={(d: string) => d.slice(5)}
              />
              <YAxis
                tick={{ fill: themeColors.muted, fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={46}
                domain={["auto", "auto"]}
                tickFormatter={(v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(0)}%`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: themeColors.card,
                  border: `1px solid ${themeColors.border}`,
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: themeColors.text,
                }}
                labelStyle={{ color: themeColors.muted, marginBottom: "4px" }}
                formatter={(val: number, name: string) => [
                  `${val >= 0 ? "+" : ""}${Number(val).toFixed(2)}%`,
                  name === "portfolioPct"
                    ? tr("Your Portfolio", "محفظتك")
                    : name === "goldPct"
                      ? tr("Gold 24K", "ذهب 24")
                      : "EGX30",
                ]}
              />
              <Line
                type="monotone"
                dataKey="portfolioPct"
                stroke={themeColors.accent}
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={false}
              />
              {showGold && hasGoldBenchmark && (
                <Line
                  type="monotone"
                  dataKey="goldPct"
                  stroke={themeColors.amber}
                  strokeWidth={1.75}
                  dot={false}
                  strokeDasharray="4 2"
                  isAnimationActive={false}
                />
              )}
              {showEgx30 && hasEgxBenchmark && (
                <Line
                  type="monotone"
                  dataKey="egx30Pct"
                  stroke={themeColors.up}
                  strokeWidth={1.75}
                  dot={false}
                  strokeDasharray="2 2"
                  isAnimationActive={false}
                />
              )}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
