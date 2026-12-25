import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  AlertTriangle,
  Bell,
  Coins,
  Landmark,
  RotateCcw,
  Scale,
  Shield,
  Sliders,
} from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/FormFields";
import { DEFAULT_EGX_FEE_RATE_PCT } from "../../../lib/egxFees";
import { cn, formatCurrency } from "../../../lib/utils";
import type {
  GoldFxSnapshot,
  InvestmentAssetClass,
  InvestorProfile,
} from "../../../types/investments";
import { useThemeColors } from "../../../hooks/useThemeColors";
import {
  getAssetClassLabel,
  getRiskLabel,
  type AllocationRow,
  type EvaluatedHolding,
  type TranslateFn,
} from "./types";

interface AnalyticsTabProps {
  profile: InvestorProfile;
  dispCur: string;
  totalValue: number;
  allocationRows: AllocationRow[];
  evaluatedHoldings: EvaluatedHolding[];
  goldFx: GoldFxSnapshot | null;
  blur: string | false;
  tr: TranslateFn;
  updateProfile: (patch: Partial<InvestorProfile>) => void;
  onRequestReset: () => void;
}

export function AnalyticsTab({
  profile,
  dispCur,
  totalValue,
  allocationRows,
  evaluatedHoldings,
  goldFx,
  blur,
  tr,
  updateProfile,
  onRequestReset,
}: AnalyticsTabProps) {
  const themeColors = useThemeColors();
  const activeHoldings = evaluatedHoldings.filter((e) => !e.isClosed);
  const overweight = activeHoldings.filter((e) => e.weightPct > profile.maxSingleAssetPct);
  const targetSum = allocationRows.reduce((s, r) => s + r.targetPct, 0);

  const normalizeTargets = () => {
    if (targetSum <= 0) return;
    const next = { ...profile.targetAllocation };
    for (const r of allocationRows) {
      next[r.assetClass] = Math.round((r.targetPct / targetSum) * 100);
    }
    const diff = 100 - Object.values(next).reduce((s, v) => s + v, 0);
    if (diff !== 0) {
      const largest = allocationRows.reduce((a, b) => (b.targetPct > a.targetPct ? b : a));
      next[largest.assetClass] = Math.max(0, (next[largest.assetClass] ?? 0) + diff);
    }
    updateProfile({ targetAllocation: next });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Allocation & Rebalancing Card */}
      <Card className="lg:col-span-7 !p-4 sm:!p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <Scale size={15} className="text-accent" />
              {tr("Allocation & Rebalancing", "توزيع الأصول وإعادة التوازن")}
            </h3>
            <p className="text-[11px] text-muted">
              {tr(
                `Actual exposure vs ${profile.riskProfile} target mix (${dispCur})`,
                `التوزيع الفعلي مقارنة بالتوزيع المستهدف (${getRiskLabel(profile.riskProfile, tr)})`,
              )}
            </p>
          </div>
          {targetSum !== 100 && (
            <Button type="button" size="sm" variant="ghost" onClick={normalizeTargets}>
              {tr(`Normalize (${targetSum}% → 100%)`, `موازنة (${targetSum}% ← 100%)`)}
            </Button>
          )}
        </div>

        {totalValue > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-5 h-[190px]" dir="ltr">
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={allocationRows.filter((r) => r.currentVal > 0)}
                    dataKey="currentVal"
                    nameKey="meta.shortLabel"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                    isAnimationActive={false}
                  >
                    {allocationRows
                      .filter((r) => r.currentVal > 0)
                      .map((row) => (
                        <Cell key={row.assetClass} fill={row.meta.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: themeColors.card,
                      border: `1px solid ${themeColors.border}`,
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: themeColors.text,
                    }}
                    formatter={(val: number, _name, item) => [
                      formatCurrency(val, dispCur),
                      (item?.payload as { assetClass?: InvestmentAssetClass })?.assetClass
                        ? getAssetClassLabel(
                            (item.payload as { assetClass: InvestmentAssetClass }).assetClass,
                            tr,
                          )
                        : "",
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="sm:col-span-7 space-y-3">
              {allocationRows.map((row) => {
                const diffPct = row.actualPct - row.targetPct;
                return (
                  <div key={row.assetClass} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-ink font-medium truncate">
                        {getAssetClassLabel(row.assetClass, tr)}
                      </span>
                      <span className="text-[11px] tabular-nums whitespace-nowrap ltr-nums">
                        <strong className="text-ink">{row.actualPct.toFixed(1)}%</strong>{" "}
                        <span className="text-muted">
                          / {tr("target", "المستهدف")} {row.targetPct}%
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-bg border border-border/50 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, row.actualPct)}%`,
                          backgroundColor: row.meta.color,
                        }}
                      />
                    </div>
                    {Math.abs(diffPct) >= 3 && (
                      <p
                        className={cn(
                          "text-[10px] font-medium",
                          blur,
                          diffPct > 0 ? "text-down" : "text-up",
                        )}
                      >
                        {diffPct > 0
                          ? tr(
                              `Overweight +${diffPct.toFixed(1)}% (trim ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`,
                              `وزن زائد +${diffPct.toFixed(1)}% (تقليص ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`,
                            )
                          : tr(
                              `Underweight ${diffPct.toFixed(1)}% (add ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`,
                              `وزن أقل ${diffPct.toFixed(1)}% (إضافة ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`,
                            )}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted py-8 text-center">
            {tr(
              "Add at least one active holding to see your allocation and rebalancing guide.",
              "أضف أصلاً نشطاً واحداً على الأقل لعرض دليل توزيع المحفظة وإعادة التوازن.",
            )}
          </p>
        )}

        {/* Concentration Risk Audit */}
        {activeHoldings.length > 0 && (
          <div className="pt-3 border-t border-border space-y-2">
            <h4 className="text-xs font-bold text-ink flex items-center gap-1.5">
              <Shield size={14} className="text-up" />
              {tr(
                `Single-Asset Concentration Check (Max ${profile.maxSingleAssetPct}%)`,
                `فحص تركّز الأصل الواحد (الحد الأقصى ${profile.maxSingleAssetPct}%)`,
              )}
            </h4>
            {overweight.length === 0 ? (
              <p className="text-xs text-up font-medium">
                {tr(
                  `All active holdings are within your ${profile.maxSingleAssetPct}% concentration cap.`,
                  `جميع الأصول النشطة ضمن الحد الآمن للتركّز (${profile.maxSingleAssetPct}%).`,
                )}
              </p>
            ) : (
              <div className="space-y-1.5">
                {overweight.map((e) => (
                  <div
                    key={e.holding.id}
                    className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30"
                  >
                    <span className="text-amber-800 dark:text-amber-200 flex items-center gap-1.5 font-medium">
                      <AlertTriangle
                        size={13}
                        className="text-amber-600 dark:text-amber-400 flex-shrink-0"
                      />
                      {e.holding.name} ({e.holding.symbol})
                    </span>
                    <span className="font-bold text-amber-700 dark:text-amber-300 tabular-nums ltr-nums">
                      {e.weightPct.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Investor Profile & Calibration */}
      <Card className="lg:col-span-5 !p-4 sm:!p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
            <Sliders size={15} className="text-accent" />
            {tr("Investor Calibration", "معايرة المحفظة والمؤشرات")}
          </h3>
          <p className="text-[11px] text-muted">
            {tr(
              "Tune signal thresholds, EGX fees, Gold spread & inflation",
              "ضبط حسابات الإشارات وعمولة البورصة والتضخم والتنبيهات",
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label={tr("Max Weight / Asset (%)", "أقصى وزن للأصل (%)")}
            type="number"
            min="5"
            max="100"
            value={String(profile.maxSingleAssetPct)}
            onChange={(e) =>
              updateProfile({
                maxSingleAssetPct: Math.max(5, Math.min(100, Number(e.target.value) || 20)),
              })
            }
          />
          <Input
            label={tr("Inflation Rate (% / yr)", "التضخم المرجعي (%)")}
            type="number"
            step="0.5"
            min="0"
            max="100"
            value={String(profile.inflationRatePct)}
            onChange={(e) =>
              updateProfile({
                inflationRatePct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
              })
            }
          />
          <Input
            label={tr("Gold Local Spread (%)", "هامش الذهب المحلي (%)")}
            type="number"
            step="0.5"
            min="-15"
            max="40"
            value={String(profile.goldLocalPremiumPct)}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) updateProfile({ goldLocalPremiumPct: v });
            }}
          />
          <Input
            label={tr("Horizon (Years)", "أفق الاستثمار (سنوات)")}
            type="number"
            min="1"
            max="40"
            value={String(profile.horizonYears)}
            onChange={(e) =>
              updateProfile({
                horizonYears: Math.max(1, Math.min(40, Number(e.target.value) || 5)),
              })
            }
          />
        </div>

        {/* EGX Fees */}
        <div className="p-3 rounded-xl bg-bg border border-border space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-ink">
                {tr("EGX Trading Fees (Thndr / MCDR)", "عمولات البورصة المصرية")}
              </p>
              <p className="text-[11px] text-muted">
                {tr(
                  "Factor buy & sell fees into net P/L",
                  "احتساب العمولات في صافي الربح والتعادل",
                )}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.includeEgxFees !== false}
              onClick={() => updateProfile({ includeEgxFees: !(profile.includeEgxFees !== false) })}
              className={cn(
                "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                profile.includeEgxFees !== false ? "bg-accent" : "bg-border",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-card shadow transition-transform",
                  profile.includeEgxFees !== false && "translate-x-5",
                )}
              />
            </button>
          </div>
          {profile.includeEgxFees !== false && (
            <Input
              label={tr("Fee per Side (% — default 0.30%)", "العمولة لكل عملية (%)")}
              type="number"
              step="0.05"
              min="0"
              max="3"
              value={String(profile.egxFeeRatePct ?? DEFAULT_EGX_FEE_RATE_PCT)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0 && v <= 3) updateProfile({ egxFeeRatePct: v });
              }}
            />
          )}
        </div>

        {/* Smart Alerts */}
        <div className="p-3 rounded-xl bg-bg border border-border space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Bell size={13} className="text-accent flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-ink">
                  {tr("Smart Price & CD Alerts", "تنبيهات الأسعار والشهادات")}
                </p>
                <p className="text-[11px] text-muted">
                  {tr(
                    "Target hits, CD maturity & Gold 21K alerts",
                    "الأهداف والاستحقاق وحدود عيار 21",
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.alertsEnabled !== false}
              onClick={() => updateProfile({ alertsEnabled: !(profile.alertsEnabled !== false) })}
              className={cn(
                "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                profile.alertsEnabled !== false ? "bg-accent" : "bg-border",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-card shadow transition-transform",
                  profile.alertsEnabled !== false && "translate-x-5",
                )}
              />
            </button>
          </div>
          {profile.alertsEnabled !== false && (
            <div className="grid grid-cols-2 gap-2">
              <Input
                label={tr("21K Alert ≤ (EGP)", "عيار 21 أقل من")}
                type="number"
                step="10"
                min="0"
                placeholder="5800"
                value={profile.gold21kAlertBelow ? String(profile.gold21kAlertBelow) : ""}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateProfile({ gold21kAlertBelow: Number.isFinite(v) && v > 0 ? v : undefined });
                }}
              />
              <Input
                label={tr("21K Alert ≥ (EGP)", "عيار 21 أعلى من")}
                type="number"
                step="10"
                min="0"
                placeholder="6200"
                value={profile.gold21kAlertAbove ? String(profile.gold21kAlertAbove) : ""}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateProfile({ gold21kAlertAbove: Number.isFinite(v) && v > 0 ? v : undefined });
                }}
              />
            </div>
          )}
        </div>

        {goldFx && (
          <div className="p-3 rounded-xl bg-bg border border-border space-y-1.5 text-xs">
            <p className="font-semibold text-ink flex items-center gap-1.5">
              <Coins size={13} className="text-amber-600 dark:text-amber-400" />
              {tr("Live FX & Gold Reference", "مرجع الدولار والذهب المباشر")}
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-muted tabular-nums ltr-nums">
              <span>USD/EGP: {goldFx.usdEgp.toFixed(2)}</span>
              <span>Gold Oz: ${goldFx.goldOunceUsd.toFixed(0)}</span>
              <span>
                24K/g:{" "}
                {Math.round(
                  goldFx.gold24kEgp * (1 + profile.goldLocalPremiumPct / 100),
                ).toLocaleString()}{" "}
                EGP
              </span>
              <span>
                21K/g:{" "}
                {Math.round(
                  goldFx.gold21kEgp * (1 + profile.goldLocalPremiumPct / 100),
                ).toLocaleString()}{" "}
                EGP
              </span>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted flex items-center gap-1">
            <Landmark size={12} />{" "}
            {tr("Isolated from daily expenses", "منفصل عن المصروفات اليومية")}
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onRequestReset}
            className="text-down hover:bg-down/15"
          >
            <RotateCcw size={13} />
            {tr("Clear Portfolio", "مسح المحفظة")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
