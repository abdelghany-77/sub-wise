import { Clock, Plus, RefreshCw } from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { MoneyValue } from "../../ui/MoneyValue";
import { cn, formatCurrency } from "../../../lib/utils";
import type { EgxMarketStatus } from "../../../lib/marketHours";
import type { GoldFxSnapshot, InvestorProfile, RiskProfile } from "../../../types/investments";
import { getRiskLabel, type GroupTotals, type PortfolioTotals, type TranslateFn } from "./types";

interface PortfolioSummaryCardsProps {
  profile: InvestorProfile;
  dispCur: string;
  egxMarketStatus: EgxMarketStatus;
  goldFx: GoldFxSnapshot | null;
  isRefreshing: boolean;
  lastRefreshAt: string | null;
  holdingsCount: number;
  watchlistCount: number;
  totals: PortfolioTotals;
  groupTotals: GroupTotals;
  privacyMode: boolean;
  blur: string | false;
  isRtl: boolean;
  tr: TranslateFn;
  onSelectRiskProfile: (rk: RiskProfile) => void;
  onChangeCurrency: (c: "EGP" | "USD") => void;
  onRefresh: () => void;
  onAddAsset: () => void;
}

export function PortfolioSummaryCards({
  profile,
  dispCur,
  egxMarketStatus,
  goldFx,
  isRefreshing,
  lastRefreshAt,
  holdingsCount,
  watchlistCount,
  totals,
  groupTotals,
  privacyMode,
  blur,
  isRtl,
  tr,
  onSelectRiskProfile,
  onChangeCurrency,
  onRefresh,
  onAddAsset,
}: PortfolioSummaryCardsProps) {
  return (
    <>
      {/* Clean Top Control Bar + EGX Market Session Status */}
      <div className="glass-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          {/* Live EGX Session Indicator (Quiet unboxed metadata) */}
          <div className="flex items-center gap-2 text-xs min-w-0 flex-wrap">
            <Clock
              size={13}
              className={
                egxMarketStatus.isOpen
                  ? "text-emerald-400 flex-shrink-0"
                  : "text-white/40 flex-shrink-0"
              }
            />
            <span
              className={cn(
                "font-semibold whitespace-nowrap",
                egxMarketStatus.isOpen ? "text-emerald-400" : "text-white/75",
              )}
            >
              {isRtl ? egxMarketStatus.labelAr : egxMarketStatus.label}
            </span>
            <span className="text-white/25" aria-hidden="true">
              ·
            </span>
            <span className="text-[11px] text-white/45">
              {isRtl ? egxMarketStatus.detailAr : egxMarketStatus.detail}
            </span>
          </div>

          {goldFx && Number.isFinite(goldFx.usdEgp) && Number.isFinite(goldFx.gold21kEgp) && (
            <span className="hidden xl:inline text-[11px] font-mono text-white/45 tabular-nums ltr-nums">
              · 21K {Math.round(goldFx.gold21kEgp).toLocaleString()} EGP · USD{" "}
              {goldFx.usdEgp.toFixed(2)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap ms-auto">
          {/* Compact Risk Switcher */}
          <div
            className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08]"
            role="group"
            aria-label={tr("Risk profile", "مستوى المخاطرة")}
          >
            {(["conservative", "balanced", "aggressive"] as RiskProfile[]).map((rk) => (
              <button
                key={rk}
                type="button"
                onClick={() => onSelectRiskProfile(rk)}
                className={cn(
                  "px-2.5 py-1 min-h-[32px] rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap",
                  profile.riskProfile === rk
                    ? "bg-blue-600 text-white"
                    : "text-white/50 hover:text-white",
                )}
              >
                {getRiskLabel(rk, tr)}
              </button>
            ))}
          </div>

          {/* Currency Switch */}
          <div
            className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08]"
            dir="ltr"
          >
            {(["EGP", "USD"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangeCurrency(c)}
                className={cn(
                  "px-2.5 py-1 min-h-[32px] rounded-md text-[11px] font-mono font-semibold transition-colors",
                  dispCur === c ? "bg-white/[0.14] text-white" : "text-white/50 hover:text-white",
                )}
              >
                {c}
              </button>
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="min-h-[36px]"
          >
            <RefreshCw size={13} className={cn(isRefreshing && "animate-spin")} />
            <span className="hidden xs:inline">
              {isRefreshing ? tr("Syncing...", "جاري التحديث...") : tr("Refresh", "تحديث")}
            </span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onAddAsset}
            icon={<Plus size={15} />}
            className="min-h-[36px]"
          >
            {tr("Add Asset", "إضافة أصل")}
          </Button>
        </div>
      </div>

      {/* Combined Executive KPI Strip (Stocks + Gold + Other unified at top) */}
      <div className="grid grid-cols-1 xs:grid-cols-2 xl:grid-cols-4 gap-3">
        <Card padding="sm" className="!p-4 min-w-0 space-y-2">
          <p className="text-xs font-medium text-white/50">
            {tr("Combined Portfolio", "إجمالي المحفظة")}
          </p>
          <div className="min-w-0">
            <MoneyValue
              amount={totals.totalValue}
              currency={dispCur}
              size="xl"
              privacyMode={privacyMode}
              className="font-extrabold text-white"
            />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-white/45 flex-wrap">
            <span>{tr(`${holdingsCount} assets`, `${holdingsCount} أصل`)}</span>
            <span aria-hidden="true">·</span>
            <span>{tr(`${watchlistCount} watched`, `${watchlistCount} للمراقبة`)}</span>
          </div>
          {/* Clean proportional Stocks vs Gold split bar */}
          {totals.totalValue > 0 && (
            <div className="pt-1 space-y-1.5">
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden flex">
                {groupTotals.stocks.pctOfTotal > 0 && (
                  <div
                    className="h-full bg-blue-500"
                    style={{ width: `${groupTotals.stocks.pctOfTotal}%` }}
                    title={`${tr("Stocks", "الأسهم")} ${groupTotals.stocks.pctOfTotal.toFixed(0)}%`}
                  />
                )}
                {groupTotals.gold.pctOfTotal > 0 && (
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${groupTotals.gold.pctOfTotal}%` }}
                    title={`${tr("Gold", "الذهب")} ${groupTotals.gold.pctOfTotal.toFixed(0)}%`}
                  />
                )}
                {groupTotals.other.pctOfTotal > 0 && (
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${groupTotals.other.pctOfTotal}%` }}
                    title={`${tr("CDs & Crypto", "الشهادات والكريبتو")} ${groupTotals.other.pctOfTotal.toFixed(0)}%`}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-white/45">
                {groupTotals.stocks.count > 0 && (
                  <span className="text-blue-300/85">
                    {tr("Stocks", "أسهم")}{" "}
                    <span className="font-mono ltr-nums">
                      {groupTotals.stocks.pctOfTotal.toFixed(0)}%
                    </span>
                  </span>
                )}
                {groupTotals.gold.count > 0 && (
                  <span className="text-amber-300/85">
                    {tr("Gold", "ذهب")}{" "}
                    <span className="font-mono ltr-nums">
                      {groupTotals.gold.pctOfTotal.toFixed(0)}%
                    </span>
                  </span>
                )}
                {groupTotals.other.count > 0 && (
                  <span className="text-emerald-300/85">
                    {tr("Other", "أخرى")}{" "}
                    <span className="font-mono ltr-nums">
                      {groupTotals.other.pctOfTotal.toFixed(0)}%
                    </span>
                  </span>
                )}
              </div>
            </div>
          )}
        </Card>

        <Card padding="sm" className="!p-4 min-w-0 space-y-2">
          <p className="text-xs font-medium text-white/50">
            {totals.anyEgxFeesApplied
              ? tr("Net Unrealized P/L", "صافي الربح/الخسارة")
              : tr("Unrealized P/L", "الربح/الخسارة")}
          </p>
          <div className="min-w-0">
            <MoneyValue
              amount={totals.totalUnrealized}
              currency={dispCur}
              showPlus
              size="xl"
              privacyMode={privacyMode}
              className={cn(
                "font-extrabold",
                totals.totalUnrealized >= 0 ? "text-emerald-400" : "text-rose-400",
              )}
            />
          </div>
          <p className="text-[11px] text-white/45 flex items-center gap-1.5 flex-wrap">
            <span
              className={cn(
                "font-mono font-semibold ltr-nums",
                totals.totalUnrealizedPct >= 0 ? "text-emerald-400/90" : "text-rose-400/90",
              )}
            >
              {totals.totalUnrealizedPct >= 0 ? "+" : ""}
              {totals.totalUnrealizedPct.toFixed(2)}%
            </span>
            {totals.anyEgxFeesApplied && (
              <span className="text-white/45">· {tr("incl. EGX fees", "بعد عمولة البورصة")}</span>
            )}
          </p>
        </Card>

        <Card padding="sm" className="!p-4 min-w-0 space-y-2">
          <p className="text-xs font-medium text-white/50">{tr("Today's Move", "تغيّر اليوم")}</p>
          <div className="min-w-0">
            <MoneyValue
              amount={totals.totalTodayChange}
              currency={dispCur}
              showPlus
              size="xl"
              privacyMode={privacyMode}
              className={cn(
                "font-extrabold",
                totals.totalTodayChange >= 0 ? "text-emerald-400" : "text-rose-400",
              )}
            />
          </div>
          <p className="text-[11px] text-white/45">
            {lastRefreshAt
              ? tr(
                  `Updated ${new Date(lastRefreshAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
                  `آخر تحديث ${new Date(lastRefreshAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
                )
              : tr("Tap Refresh for live quotes", "اضغط تحديث لجلب الأسعار")}
          </p>
        </Card>

        <Card padding="sm" className="!p-4 min-w-0 space-y-2">
          <p className="text-xs font-medium text-white/50">
            {groupTotals.gold.count > 0 && totals.monthlyPassiveDisplay <= 0
              ? tr("Gold Holdings", "محفظة الذهب")
              : tr("Est. Monthly Yield", "العائد الشهري المتوقع")}
          </p>
          {groupTotals.gold.count > 0 && totals.monthlyPassiveDisplay <= 0 ? (
            <>
              <div className="min-w-0">
                <MoneyValue
                  amount={groupTotals.gold.value}
                  currency={dispCur}
                  size="xl"
                  privacyMode={privacyMode}
                  className="font-extrabold text-amber-300"
                />
              </div>
              <p className={cn("text-[11px] text-white/45", blur)}>
                {groupTotals.gold.totalGrams > 0
                  ? tr(
                      `${groupTotals.gold.totalGrams.toLocaleString()}g total`,
                      `إجمالي ${groupTotals.gold.totalGrams.toLocaleString()} جرام`,
                    )
                  : tr(
                      `${groupTotals.gold.count} gold assets`,
                      `${groupTotals.gold.count} أصل ذهب`,
                    )}
              </p>
            </>
          ) : (
            <>
              <div className="min-w-0">
                <MoneyValue
                  amount={totals.monthlyPassiveDisplay}
                  currency={dispCur}
                  size="xl"
                  privacyMode={privacyMode}
                  className="font-extrabold text-sky-300"
                />
              </div>
              <p className={cn("text-[11px] text-white/45", blur)}>
                {totals.totalDividends > 0
                  ? tr(
                      `Dividends: ${formatCurrency(totals.totalDividends, dispCur)}`,
                      `التوزيعات: ${formatCurrency(totals.totalDividends, dispCur)}`,
                    )
                  : tr("From bank CDs & fixed income", "من الشهادات والدخل الثابت")}
              </p>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
