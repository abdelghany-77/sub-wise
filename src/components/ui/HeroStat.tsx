import React from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card } from "./Card";
import { MoneyValue } from "./MoneyValue";
import { cn, formatCurrency } from "../../lib/utils";

export interface HeroStatPoint {
  label: string;
  value: number;
}

interface HeroStatProps {
  label: string;
  amount: number;
  currency?: string;
  changeAmount?: number;
  changeLabel?: string;
  data?: HeroStatPoint[];
  chartHeight?: number;
  privacyMode?: boolean;
  rightSlot?: React.ReactNode;
  subRow?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const val = payload[0].value;
  return (
    <div className="bg-card border border-border rounded-xl px-3 py-2">
      <p className="text-xs text-muted ltr-nums">{label}</p>
      <p className="text-sm font-bold text-ink ltr-nums tabular-nums mt-0.5">
        {val < 0 ? "-" : ""}
        {formatCurrency(Math.abs(val))}
      </p>
    </div>
  );
}

export function HeroStat({
  label,
  amount,
  currency = "EGP",
  changeAmount,
  changeLabel,
  data,
  chartHeight = 156,
  privacyMode = false,
  rightSlot,
  subRow,
  footer,
  className,
}: HeroStatProps) {
  const hasChange = typeof changeAmount === "number" && Number.isFinite(changeAmount);
  const isPositive = (changeAmount ?? 0) >= 0;
  const hasChart = Array.isArray(data) && data.length >= 2;

  return (
    <Card className={cn("flex flex-col justify-between gap-4", className)}>
      <div className="space-y-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[13px] font-medium text-muted">{label}</span>
          {rightSlot}
        </div>

        <div className="flex items-baseline justify-between gap-3 flex-wrap min-w-0">
          <MoneyValue
            amount={amount}
            currency={currency}
            size="hero"
            privacyMode={privacyMode}
            className="font-bold text-ink"
          />

          {hasChange && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums whitespace-nowrap",
                isPositive ? "text-up" : "text-down",
              )}
            >
              <MoneyValue
                amount={changeAmount!}
                currency={currency}
                sign={isPositive ? "+" : "-"}
                size="sm"
                privacyMode={privacyMode}
                className="font-semibold"
              />
              {changeLabel && (
                <span className="text-xs text-muted font-normal">
                  {changeLabel}
                </span>
              )}
            </span>
          )}
        </div>

        {subRow && <div className="min-w-0">{subRow}</div>}
      </div>

      {hasChart && (
        <div
          dir="ltr"
          className={cn(
            "w-full min-w-0",
            privacyMode && "privacy-blur pointer-events-none",
          )}
          style={{ height: chartHeight }}
        >
          <ResponsiveContainer width="100%" height={chartHeight}>
            <AreaChart
              data={data}
              margin={{ top: 6, right: 4, bottom: 0, left: -14 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={["auto", "auto"]}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={44}
                tickFormatter={(v: number) =>
                  Math.abs(v) >= 1000
                    ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`
                    : String(v)
                }
              />
              <Tooltip content={<ChartTooltip />} />
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--accent)"
                strokeWidth={2}
                fill="var(--accent)"
                fillOpacity={0.14}
                isAnimationActive={false}
                dot={false}
                activeDot={{
                  r: 4,
                  fill: "var(--accent)",
                  stroke: "var(--bg)",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {footer && (
        <div className="pt-3.5 border-t border-border min-w-0">{footer}</div>
      )}
    </Card>
  );
}
