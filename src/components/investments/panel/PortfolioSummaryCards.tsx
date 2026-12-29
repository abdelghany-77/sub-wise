import { ChevronDown, ChevronUp, Clock, Plus, RefreshCw } from "lucide-react";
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
  showChartToggle?: boolean;
  chartOpen?: boolean;
  onToggleChart?: () => void;
  onSelectRiskProfile: (rk: RiskProfile) => void;
  onChangeCurrency: (c: "EGP" | "USD") => void;
  onRefresh: () => void;
  onAddAsset: () => void;
  embeddedChart?: React.ReactNode;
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
  showChartToggle = false,
  chartOpen = true,
  onToggleChart,
  onSelectRiskProfile,
  onChangeCurrency,
  onRefresh,
  onAddAsset,
  embeddedChart,
}: PortfolioSummaryCardsProps) {
  const passiveSub =
    totals.monthlyPassiveDisplay > 0
      ? tr(
          `${formatCurrency(totals.monthlyPassiveDisplay, dispCur)}/mo passive`,
          `${formatCurrency(totals.monthlyPassiveDisplay, dispCur)}/شهر عائد`,
        )
      : totals.totalRealized !== 0 || totals.totalDividends > 0
        ? tr(
            `Realized ${totals.totalRealized >= 0 ? "+" : ""}${Math.round(totals.totalRealized).toLocaleString()} · Div ${Math.round(totals.totalDividends).toLocaleString()}`,
            `محقق ${totals.totalRealized >= 0 ? "+" : ""}${Math.round(totals.totalRealized).toLocaleString()} · توزيعات ${Math.round(totals.totalDividends).toLocaleString()}`,
          )
        : tr("Unrealized + realized + yield", "غير محقق + محقق + توزيعات");

  return (
    <Card padding="sm" className="!p-4 space-y-3.5">
      {/* Top Bar: Session Status + Live Ticker + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border">
        <div className="flex flex-wrap items-center gap-2 min-w-0 text-xs">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold whitespace-nowrap",
              egxMarketStatus.isOpen
                ? "bg-up/12 border-up/30 text-up"
                : "bg-bg border-border text-muted",
            )}
          >
            <Clock size={12} />
            <span>{isRtl ? egxMarketStatus.labelAr : egxMarketStatus.label}</span>
          </span>
          {goldFx && Number.isFinite(goldFx.usdEgp) && Number.isFinite(goldFx.gold21kEgp) && (
            <span className="hidden xl:inline-flex items-center gap-2 text-[11px] text-muted ltr-nums tabular-nums">
              <span>
                USD/EGP <strong className="text-ink">{goldFx.usdEgp.toFixed(2)}</strong>
              </span>
              <span>·</span>
              <span>
                21K{" "}
                <strong className="text-ink">
                  {Math.round(goldFx.gold21kEgp).toLocaleString()}
                </strong>
              </span>
              {goldFx.egyptMarket?.goldDollarEgp ? (
                <>
                  <span>·</span>
                  <span>
                    {tr("Gold USD", "دولار الذهب")}{" "}
                    <strong className="text-ink">
                      {goldFx.egyptMarket.goldDollarEgp.toFixed(2)}
                    </strong>
                  </span>
                </>
              ) : null}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap ms-auto">
          {/* Risk Switcher */}
          <div
            className="inline-flex p-0.5 rounded-lg bg-surface border border-border"
            role="group"
            aria-label={tr("Risk profile", "مستوى المخاطرة")}
          >
            {(["conservative", "balanced", "aggressive"] as RiskProfile[]).map((rk) => (
              <button
                key={rk}
                type="button"
                onClick={() => onSelectRiskProfile(rk)}
                className={cn(
                  "px-2.5 py-1 min-h-[30px] rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap",
                  profile.riskProfile === rk
                    ? "bg-accent text-on-accent"
                    : "text-muted hover:text-ink",
                )}
              >
                {getRiskLabel(rk, tr)}
              </button>
            ))}
          </div>

          {/* Currency Switch */}
          <div className="inline-flex p-0.5 rounded-lg bg-surface border border-border" dir="ltr">
            {(["EGP", "USD"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangeCurrency(c)}
                className={cn(
                  "px-2 py-1 min-h-[30px] rounded-md text-[11px] font-semibold transition-colors",
                  dispCur === c ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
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
            className="min-h-[32px] px-2.5 text-xs"
          >
            <RefreshCw size={12} className={cn(isRefreshing && "animate-spin")} />
            <span className="hidden xs:inline">
              {isRefreshing ? tr("Syncing", "تحديث...") : tr("Refresh", "تحديث")}
            </span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onAddAsset}
            icon={<Plus size={14} />}
            className="min-h-[32px] px-3 text-xs"
          >
            {tr("Add Asset", "إضافة أصل")}
          </Button>
        </div>
      </div>

      {/* 4-Column Executive Portfolio KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-semibold text-muted">
            {tr("Portfolio Value", "إجمالي المحفظة")}
          </p>
          <MoneyValue
            amount={totals.totalValue}
            currency={dispCur}
            size="lg"
            decimals={0}
            privacyMode={privacyMode}
            className="font-extrabold text-ink"
          />
          <p className="text-[11px] text-muted">
            {tr(
              `${totals.activeCount || holdingsCount} active`,
              `${totals.activeCount || holdingsCount} نشط`,
            )}
            {totals.closedCount > 0 &&
              ` · ${tr(`${totals.closedCount} closed`, `${totals.closedCount} مغلق`)}`}
            {` · ${tr(`${watchlistCount} watch`, `${watchlistCount} مراقبة`)}`}
          </p>
        </div>

        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-semibold text-muted">
            {totals.anyEgxFeesApplied
              ? tr("Unrealized P/L (Net)", "الربح غير المحقق (صافي)")
              : tr("Unrealized P/L", "الربح/الخسارة غير المحققة")}
          </p>
          <MoneyValue
            amount={totals.totalUnrealized}
            currency={dispCur}
            showPlus
            decimals={0}
            size="lg"
            privacyMode={privacyMode}
            className={cn("font-extrabold", totals.totalUnrealized >= 0 ? "text-up" : "text-down")}
          />
          <p className="text-[11px] text-muted flex items-center gap-1.5 flex-wrap">
            <span
              className={cn(
                "font-semibold ltr-nums",
                totals.totalUnrealizedPct >= 0 ? "text-up" : "text-down",
              )}
            >
              {totals.totalUnrealizedPct >= 0 ? "+" : ""}
              {totals.totalUnrealizedPct.toFixed(2)}%
            </span>
            {totals.anyEgxFeesApplied && <span>· {tr("EGX fees incl.", "بعد العمولة")}</span>}
          </p>
        </div>

        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-semibold text-muted">{tr("Today's Move", "تغيّر اليوم")}</p>
          <MoneyValue
            amount={totals.totalTodayChange}
            currency={dispCur}
            showPlus
            decimals={0}
            size="lg"
            privacyMode={privacyMode}
            className={cn("font-extrabold", totals.totalTodayChange >= 0 ? "text-up" : "text-down")}
          />
          <p className="text-[11px] text-muted">
            {lastRefreshAt
              ? tr(
                  `Synced ${new Date(lastRefreshAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
                  `تحديث ${new Date(lastRefreshAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
                )
              : tr("Tap Refresh for live quotes", "اضغط تحديث للأسعار المباشرة")}
          </p>
        </div>

        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-semibold text-muted">
            {tr("Total Return", "العائد الكلي")}
          </p>
          <MoneyValue
            amount={totals.totalReturn}
            currency={dispCur}
            showPlus
            decimals={0}
            size="lg"
            privacyMode={privacyMode}
            className={cn("font-extrabold", totals.totalReturn >= 0 ? "text-up" : "text-down")}
          />
          <p className={cn("text-[11px] text-muted truncate", blur)} title={passiveSub}>
            <span
              className={cn(
                "font-semibold ltr-nums me-1",
                totals.totalReturnPct >= 0 ? "text-up" : "text-down",
              )}
            >
              {totals.totalReturnPct >= 0 ? "+" : ""}
              {totals.totalReturnPct.toFixed(1)}%
            </span>
            · {passiveSub}
          </p>
        </div>
      </div>

      {/* Allocation Bar + Chart Collapse Toggle */}
      {totals.totalValue > 0 && (
        <div className="pt-2.5 border-t border-border space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
              {groupTotals.stocks.count > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-accent" />
                  <span>{tr("Stocks", "أسهم")}</span>
                  <strong className="text-ink ltr-nums">
                    {groupTotals.stocks.pctOfTotal.toFixed(0)}%
                  </strong>
                </span>
              )}
              {groupTotals.gold.count > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-warn" />
                  <span>{tr("Gold", "ذهب")}</span>
                  <strong className="text-ink ltr-nums">
                    {groupTotals.gold.pctOfTotal.toFixed(0)}%
                  </strong>
                  {groupTotals.gold.totalGrams > 0 && (
                    <span className="ltr-nums">({groupTotals.gold.totalGrams}g)</span>
                  )}
                </span>
              )}
              {groupTotals.other.count > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-up" />
                  <span>{tr("CDs & Crypto", "شهادات وكريبتو")}</span>
                  <strong className="text-ink ltr-nums">
                    {groupTotals.other.pctOfTotal.toFixed(0)}%
                  </strong>
                </span>
              )}
            </div>

            {showChartToggle && onToggleChart && (
              <button
                type="button"
                onClick={onToggleChart}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
              >
                <span>
                  {chartOpen
                    ? tr("Hide Chart", "إخفاء الرسم")
                    : tr("Show Performance", "عرض الأداء")}
                </span>
                {chartOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            )}
          </div>

          <div className="h-1.5 rounded-full bg-surface overflow-hidden flex">
            {groupTotals.stocks.pctOfTotal > 0 && (
              <div
                className="h-full bg-accent"
                style={{ width: `${groupTotals.stocks.pctOfTotal}%` }}
              />
            )}
            {groupTotals.gold.pctOfTotal > 0 && (
              <div
                className="h-full bg-warn"
                style={{ width: `${groupTotals.gold.pctOfTotal}%` }}
              />
            )}
            {groupTotals.other.pctOfTotal > 0 && (
              <div className="h-full bg-up" style={{ width: `${groupTotals.other.pctOfTotal}%` }} />
            )}
          </div>
        </div>
      )}

      {/* Optional Embedded Equity Curve */}
      {chartOpen && embeddedChart && (
        <div className="pt-3 border-t border-border">{embeddedChart}</div>
      )}
    </Card>
  );
}
