import { getLocalizedVerdictLabel, VERDICT_META } from "../../../lib/taVerdictMeta";
import { cn, formatCurrency } from "../../../lib/utils";
import type { AssetDecisionAnalysis, InvestmentHolding } from "../../../types/investments";
import type { EgxNetMetrics } from "../../../lib/egxFees";
import { getProfileLabel, getTrendLabel, getVolatilityLabel, type TranslateFn } from "./helpers";

interface DecisionVerdictSectionProps {
  analysis: AssetDecisionAnalysis;
  riskProfile: string;
  maxSingleAssetPct: number;
  holding?: InvestmentHolding | null;
  cur: string;
  egxNet: EgxNetMetrics | null;
  portfolioWeightPct: number;
  costBasisNative: number;
  currentValNative: number;
  unrealizedPnlNative: number;
  unrealizedPnlPct: number;
  blur: string | false;
  isRtl?: boolean;
  tr: TranslateFn;
}

export function DecisionVerdictSection({
  analysis,
  riskProfile,
  maxSingleAssetPct,
  holding,
  cur,
  egxNet,
  portfolioWeightPct,
  costBasisNative,
  currentValNative,
  unrealizedPnlNative,
  unrealizedPnlPct,
  blur,
  isRtl = false,
  tr,
}: DecisionVerdictSectionProps) {
  return (
    <>
      {/* 1. DECISION VERDICT CARD */}
      <div className="p-4 rounded-2xl bg-bg border border-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-bold border",
                VERDICT_META[analysis.verdict].badgeClass,
              )}
            >
              {getLocalizedVerdictLabel(analysis.verdict, Boolean(holding), isRtl)}
            </span>
            <span className="text-xs text-muted font-mono tabular-nums ltr-nums">
              {tr("Score", "التقييم")} {analysis.score >= 0 ? "+" : ""}
              {analysis.score}/100 · {tr("Confidence", "الثقة")} {analysis.confidence}%
            </span>
          </div>
          <div className="text-xs text-muted">
            {tr("Trend:", "الاتجاه:")}{" "}
            <span className="text-ink font-medium">
              {getTrendLabel(analysis.metrics.trendDirection, tr)}
            </span>{" "}
            · {tr("Volatility:", "التقلب:")}{" "}
            <span className="text-ink font-medium">
              {getVolatilityLabel(analysis.metrics.volatilityTier, tr)}
            </span>{" "}
            · {tr("Profile:", "النمط:")}{" "}
            <span className="text-blue-300 font-medium">{getProfileLabel(riskProfile, tr)}</span>
          </div>
        </div>

        <p className="text-sm font-medium text-ink">{analysis.actionSummary}</p>
        <p className="text-xs text-muted leading-relaxed">
          <strong className="text-ink/85">{tr("Action Plan:", "خطة التنفيذ:")}</strong>{" "}
          {analysis.suggestedPlan}
        </p>

        {/* Actionable Price Ladder */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
          <div className="p-2.5 rounded-xl bg-up/10 border border-up/25 min-w-0">
            <span className="text-[10px] text-up block">
              {tr("Buy / DCA Zone", "منطقة الشراء / التجميع")}
            </span>
            <span className="text-xs sm:text-sm font-bold text-up tabular-nums ltr-nums break-words">
              {analysis.buyZone[0]} – {analysis.buyZone[1]}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 min-w-0">
            <span className="text-[10px] text-amber-700 dark:text-amber-300 block">
              {tr("Take-Profit Targets", "أهداف جني الأرباح")}
            </span>
            <span className="text-xs sm:text-sm font-bold text-amber-700 dark:text-amber-300 tabular-nums ltr-nums break-words">
              T1 {analysis.target1} · T2 {analysis.target2}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-down/10 border border-down/25 min-w-0">
            <span className="text-[10px] text-down block">
              {tr("Protective Stop-Loss", "وقف الخسارة الوقائي")}
            </span>
            <span className="text-xs sm:text-sm font-bold text-down tabular-nums ltr-nums break-words">
              {formatCurrency(analysis.stopLoss, cur)}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-ink/[0.04] border border-border min-w-0">
            <span className="text-[10px] text-muted block">
              {tr("Risk / Reward (to T1)", "العائد للمخاطرة (حتى T1)")}
            </span>
            <span
              className={cn(
                "text-xs sm:text-sm font-bold font-mono tabular-nums ltr-nums",
                analysis.riskRewardRatio >= 2
                  ? "text-emerald-400"
                  : analysis.riskRewardRatio >= 1.2
                    ? "text-sky-300"
                    : "text-rose-400",
              )}
            >
              1 : {analysis.riskRewardRatio.toFixed(2)}{" "}
              <span className="text-[10px] font-sans font-normal text-muted">
                {analysis.riskRewardRatio >= 2
                  ? tr("(Favorable)", "(ممتاز)")
                  : analysis.riskRewardRatio >= 1.2
                    ? tr("(Balanced)", "(متوازن)")
                    : tr("(Tight)", "(ضيق)")}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* 2. OWNED POSITION SUMMARY (if owned) */}
      {holding && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-xl bg-ink/[0.04] border border-border min-w-0">
            <p className="text-[11px] text-muted">{tr("Owned Quantity", "الكمية المملوكة")}</p>
            <p
              className={cn(
                "text-sm font-bold font-mono text-ink mt-0.5 tabular-nums ltr-nums break-words",
                blur,
              )}
            >
              {holding.quantity.toLocaleString()}
            </p>
            <p className="text-[10px] text-muted font-mono ltr-nums">
              {tr("Weight", "الوزن")} {portfolioWeightPct.toFixed(1)}% ({tr("cap", "الحد")}{" "}
              {maxSingleAssetPct}%)
            </p>
          </div>
          <div className="p-3 rounded-xl bg-ink/[0.04] border border-border min-w-0">
            <p className="text-[11px] text-muted">
              {egxNet?.feesApplied
                ? tr("Avg Cost / Break-Even", "متوسط التكلفة / التعادل")
                : tr("Weighted Avg Cost", "متوسط سعر الشراء")}
            </p>
            <p
              className={cn(
                "text-sm font-bold font-mono text-ink mt-0.5 tabular-nums ltr-nums break-words",
                blur,
              )}
            >
              {formatCurrency(holding.avgCost, cur)}
            </p>
            <p className={cn("text-[10px] text-muted font-mono ltr-nums break-words", blur)}>
              {egxNet?.feesApplied
                ? tr(
                    `Break-even ${formatCurrency(egxNet.effectiveBreakEvenPerShare, cur)} (incl. fees)`,
                    `التعادل ${formatCurrency(egxNet.effectiveBreakEvenPerShare, cur)} (شامل العمولة)`,
                  )
                : `${tr("Cost", "التكلفة")} ${formatCurrency(costBasisNative, cur)}`}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-ink/[0.04] border border-border min-w-0">
            <p className="text-[11px] text-muted">{tr("Market Value", "القيمة السوقية")}</p>
            <p
              className={cn(
                "text-sm font-bold font-mono text-ink mt-0.5 tabular-nums ltr-nums break-words",
                blur,
              )}
            >
              {formatCurrency(currentValNative, cur)}
            </p>
            <p className={cn("text-[10px] text-muted font-mono ltr-nums break-words", blur)}>
              {tr("Realized", "محقق")} {holding.realizedPnl >= 0 ? "+" : ""}
              {formatCurrency(holding.realizedPnl, cur)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-ink/[0.04] border border-border min-w-0">
            <p className="text-[11px] text-muted">
              {egxNet?.feesApplied
                ? tr("Net P/L (After EGX Fees)", "صافي الربح (بعد العمولات)")
                : tr("Unrealized P/L", "الربح / الخسارة غير المحققة")}
            </p>
            <p
              className={cn(
                "text-sm font-bold font-mono mt-0.5 tabular-nums ltr-nums break-words",
                unrealizedPnlNative >= 0 ? "text-emerald-400" : "text-rose-400",
                blur,
              )}
            >
              {unrealizedPnlNative >= 0 ? "+" : "-"}
              {formatCurrency(Math.abs(unrealizedPnlNative), cur)}
            </p>
            <p
              className={cn(
                "text-[10px] font-mono tabular-nums ltr-nums break-words",
                unrealizedPnlPct >= 0 ? "text-emerald-400/80" : "text-rose-400/80",
              )}
            >
              {unrealizedPnlPct >= 0 ? "+" : ""}
              {unrealizedPnlPct.toFixed(2)}%
              {egxNet?.feesApplied
                ? ` · ${tr("Fees", "عمولة")} ~${formatCurrency(egxNet.totalFees, cur)}`
                : ""}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
