import { Eye, Plus } from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { cn } from "../../../lib/utils";
import {
  RISK_PROFILE_PRESETS,
  type InvestorProfile,
  type RiskProfile,
} from "../../../types/investments";
import { getRiskLabel, type TranslateFn } from "./types";

interface OnboardingEmptyStateProps {
  profile: InvestorProfile;
  applyRiskProfilePreset: (rk: RiskProfile) => void;
  updateProfile: (patch: Partial<InvestorProfile>) => void;
  onOpenAdd: (mode: "holding" | "watchlist") => void;
  tr: TranslateFn;
}

export function OnboardingEmptyState({
  profile,
  applyRiskProfilePreset,
  updateProfile,
  onOpenAdd,
  tr,
}: OnboardingEmptyStateProps) {
  return (
    <div className="max-w-3xl mx-auto space-y-4 py-2">
      <Card className="p-5 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-blue-400">
            {tr("Standalone Personal Investment Profile", "ملف استثمار شخصي مستقل")}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {tr("Track only the stocks & assets you choose", "تابع الأسهم والذهب التي تختارها فقط")}
          </h2>
          <p className="text-sm text-white/60 leading-relaxed">
            {tr(
              "Completely isolated from your daily expenses and budgets. Add your Egyptian stocks (EGX), global stocks, Gold, bank certificates, or crypto to unlock live quotes, 5-factor technical signals, Buy/Sell zones, and What-If DCA planning.",
              "منفصل تماماً عن مصروفاتك اليومية وميزانياتك. أضف أسهم البورصة المصرية أو العالمية أو الذهب أو الشهادات البنكية لمتابعة الأسعار المباشرة وإشارات الشراء والبيع.",
            )}
          </p>
        </div>

        {/* Step 1: Investor Risk Profile Selection */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-white/75">
            {tr(
              "1. Choose your investor risk profile (calibrates Buy/Sell zones & stop-losses)",
              "1. اختر مستوى المخاطرة (يضبط مناطق الشراء والبيع ووقف الخسارة)",
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(Object.keys(RISK_PROFILE_PRESETS) as RiskProfile[]).map((rk) => {
              const preset = RISK_PROFILE_PRESETS[rk];
              const active = profile.riskProfile === rk;
              return (
                <button
                  key={rk}
                  type="button"
                  onClick={() => applyRiskProfilePreset(rk)}
                  className={cn(
                    "p-3.5 rounded-xl border text-start transition-all min-h-[82px]",
                    active
                      ? "bg-blue-500/15 border-blue-500/45 text-white"
                      : "bg-white/[0.025] border-white/[0.08] text-white/70 hover:bg-white/[0.05]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white">
                      {getRiskLabel(rk, tr)}
                    </span>
                    <span className="text-[11px] font-mono text-blue-300 ltr-nums">
                      {tr(`Cap ${preset.maxSingleAssetPct}%`, `حد ${preset.maxSingleAssetPct}%`)}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/50 mt-1 leading-snug">
                    {rk === "conservative"
                      ? tr(preset.subtitle, "تركيز أعلى على الذهب والشهادات ومخاطرة أقل")
                      : rk === "aggressive"
                        ? tr(preset.subtitle, "نمو أعلى في الأسهم مع تقلبات أكبر")
                        : tr(preset.subtitle, "توازن بين الأسهم والذهب والشهادات")}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Display Currency */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/[0.07]">
          <div className="flex items-center gap-2 text-xs text-white/60">
            <span>{tr("Portfolio display currency:", "عملة عرض المحفظة:")}</span>
            <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08]" dir="ltr">
              {(["EGP", "USD"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => updateProfile({ displayCurrency: c })}
                  className={cn(
                    "px-3 py-1 rounded-md text-xs font-mono font-semibold transition-colors",
                    profile.displayCurrency === c
                      ? "bg-blue-600 text-white"
                      : "text-white/55 hover:text-white",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              onClick={() => onOpenAdd("holding")}
              icon={<Plus size={16} />}
              className="min-h-[44px] flex-1 sm:flex-none"
            >
              {tr("Add First Holding", "إضافة أول أصل")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenAdd("watchlist")}
              icon={<Eye size={15} />}
              className="min-h-[44px] flex-1 sm:flex-none"
            >
              {tr("Add to Watchlist", "إضافة للمراقبة")}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
