import { AlertTriangle, CheckCircle2, Landmark } from "lucide-react";
import { cn, formatCurrency, formatDate } from "../../../lib/utils";
import type { FixedIncomeAnalysis, FixedIncomeDetails } from "../../../types/investments";
import type { TranslateFn } from "./helpers";

interface FixedIncomeDecisionSectionProps {
  cdAnalysis: FixedIncomeAnalysis;
  fixedIncome: FixedIncomeDetails;
  cur: string;
  blur: string | false;
  tr: TranslateFn;
}

export function FixedIncomeDecisionSection({
  cdAnalysis,
  fixedIncome,
  cur,
  blur,
  tr,
}: FixedIncomeDecisionSectionProps) {
  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-emerald-500/[0.07] border border-emerald-500/25 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
            <Landmark size={15} />
            {cdAnalysis.verdictLabel}
          </span>
          <span className="text-xs font-mono text-white/60 ltr-nums">
            {fixedIncome.institution} · {fixedIncome.annualYieldPct}% {tr("/ yr", "سنوياً")}
          </span>
        </div>
        <p className="text-xs text-white/80 leading-relaxed">{cdAnalysis.actionSummary}</p>
        <div className="pt-2">
          <div className="flex justify-between gap-2 flex-wrap text-[11px] text-white/50 mb-1">
            <span>
              {tr("Maturity Progress", "تقدم الاستحقاق")}{" "}
              <span className="ltr-nums">({cdAnalysis.progressPct}%)</span>
            </span>
            <span className="font-mono ltr-nums">
              {tr(
                `${cdAnalysis.daysRemaining}d left · Matures ${formatDate(cdAnalysis.maturityDate)}`,
                `متبقي ${cdAnalysis.daysRemaining} يوم · الاستحقاق ${formatDate(cdAnalysis.maturityDate)}`,
              )}
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full"
              style={{ width: `${cdAnalysis.progressPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
          <p className="text-[11px] text-white/45">{tr("Principal", "أصل المبلغ")}</p>
          <p
            className={cn(
              "text-sm font-bold font-mono text-white mt-0.5 tabular-nums ltr-nums break-words",
              blur,
            )}
          >
            {formatCurrency(cdAnalysis.principal, cur)}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
          <p className="text-[11px] text-white/45">
            {tr("Est. Monthly Income", "العائد الشهري المتوقع")}
          </p>
          <p
            className={cn(
              "text-sm font-bold font-mono text-emerald-400 mt-0.5 tabular-nums ltr-nums break-words",
              blur,
            )}
          >
            +{formatCurrency(cdAnalysis.monthlyIncome, cur)}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
          <p className="text-[11px] text-white/45">
            {tr("Accrued to Date", "العائد المتراكم حتى اليوم")}
          </p>
          <p
            className={cn(
              "text-sm font-bold font-mono text-sky-300 mt-0.5 tabular-nums ltr-nums break-words",
              blur,
            )}
          >
            {formatCurrency(cdAnalysis.accruedInterestToDate, cur)}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
          <p className="text-[11px] text-white/45">
            {tr("Real Yield vs Inflation", "العائد الحقيقي مقابل التضخم")}
          </p>
          <p
            className={cn(
              "text-sm font-bold font-mono mt-0.5 tabular-nums ltr-nums",
              cdAnalysis.realYieldPct >= 0 ? "text-emerald-400" : "text-amber-300",
            )}
          >
            {cdAnalysis.realYieldPct >= 0 ? "+" : ""}
            {cdAnalysis.realYieldPct}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
          <h4 className="text-xs font-semibold text-emerald-300 mb-2 flex items-center gap-1.5">
            <CheckCircle2 size={14} /> {tr("Strengths", "نقاط القوة")}
          </h4>
          <ul className="space-y-1.5 text-xs text-white/75">
            {cdAnalysis.highlights.map((h, i) => (
              <li key={i}>• {h}</li>
            ))}
          </ul>
        </div>
        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
          <h4 className="text-xs font-semibold text-amber-300 mb-2 flex items-center gap-1.5">
            <AlertTriangle size={14} /> {tr("Watchouts", "نقاط تستدعي الانتباه")}
          </h4>
          <ul className="space-y-1.5 text-xs text-white/75">
            {cdAnalysis.cautions.map((c, i) => (
              <li key={i}>• {c}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
