import React, { Suspense, lazy } from "react";
import { Card } from "./Card";
import { MoneyValue } from "./MoneyValue";
import { Skeleton } from "./Skeleton";
import { cn } from "../../lib/utils";

const HeroStatChart = lazy(() => import("./HeroStatChart"));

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
          <Suspense fallback={<Skeleton className="w-full h-full rounded-xl" />}>
            <HeroStatChart data={data} chartHeight={chartHeight} />
          </Suspense>
        </div>
      )}

      {footer && (
        <div className="pt-3.5 border-t border-border min-w-0">{footer}</div>
      )}
    </Card>
  );
}
