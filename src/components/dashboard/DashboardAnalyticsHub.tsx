import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { AlertTriangle, BarChart3, ChevronRight, PieChart, TrendingUp } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { computeBalanceForecast } from "../../lib/forecast";
import { Card } from "../ui/Card";
import { MoneyValue } from "../ui/MoneyValue";
import { Skeleton } from "../ui/Skeleton";
import type { HeroStatPoint } from "../ui/HeroStat";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";

const HeroStatChart = lazy(() => import("../ui/HeroStatChart"));
const ForecastChart = lazy(() =>
  import("./ForecastChart").then((m) => ({ default: m.ForecastChart })),
);
const SpendingDonut = lazy(() =>
  import("../charts/SpendingDonut").then((m) => ({ default: m.SpendingDonut })),
);

type HubTab = "net_worth" | "forecast" | "spending";

interface DashboardAnalyticsHubProps {
  showNetWorth: boolean;
  showForecast: boolean;
  showSpending: boolean;
  balanceSeries: HeroStatPoint[];
  fixedUpcomingBills: number;
  projectedSpend: number;
  showCombinedBreakdown: boolean;
  stocksEgp: number;
  goldEgp: number;
  accountsNetWorth: number;
  unrealizedEgp: number;
  portfolioPnlPct: number;
  privacyMode: boolean;
  onOpenPortfolio: () => void;
}

export function DashboardAnalyticsHub({
  showNetWorth,
  showForecast,
  showSpending,
  balanceSeries,
  fixedUpcomingBills,
  projectedSpend,
  showCombinedBreakdown,
  stocksEgp,
  goldEgp,
  accountsNetWorth,
  unrealizedEgp,
  portfolioPnlPct,
  privacyMode,
  onOpenPortfolio,
}: DashboardAnalyticsHubProps) {
  const { accounts, transactions, recurring, installments, exchangeRates, getNetWorthBreakdown } =
    useStore(
      useShallow((s) => ({
        accounts: s.accounts,
        transactions: s.transactions,
        recurring: s.recurring,
        installments: s.installments,
        exchangeRates: s.exchangeRates,
        getNetWorthBreakdown: s.getNetWorthBreakdown,
      })),
    );
  const { tr, isRtl } = useT();
  const [horizonDays, setHorizonDays] = useState<30 | 90>(30);
  const [includeVariable, setIncludeVariable] = useState(false);

  const availableTabs = useMemo<HubTab[]>(() => {
    const list: HubTab[] = [];
    if (showNetWorth) list.push("net_worth");
    if (showForecast) list.push("forecast");
    if (showSpending) list.push("spending");
    return list;
  }, [showNetWorth, showForecast, showSpending]);

  const [tab, setTab] = useState<HubTab>(availableTabs[0] ?? "net_worth");

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.includes(tab)) {
      setTab(availableTabs[0]);
    }
  }, [availableTabs, tab]);

  const liquidCash = getNetWorthBreakdown().liquidCash;
  const forecast = useMemo(
    () =>
      showForecast
        ? computeBalanceForecast({
            startingLiquidCash: liquidCash,
            recurring,
            installments,
            transactions,
            accounts,
            exchangeRates,
            horizonDays,
            includeVariableSpend: includeVariable,
          })
        : null,
    [
      showForecast,
      liquidCash,
      recurring,
      installments,
      transactions,
      accounts,
      exchangeRates,
      horizonDays,
      includeVariable,
    ],
  );

  if (availableTabs.length === 0) return null;

  const hasNegAlert = Boolean(forecast?.firstNegativeDate);

  return (
    <Card padding="sm" className="flex flex-col justify-between gap-3 h-full !p-4 min-w-0">
      {/* Header + Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border">
        <div
          role="tablist"
          aria-label={tr("Financial Analytics", "التحليلات المالية")}
          className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-bg border border-border max-w-full overflow-x-auto"
        >
          {showNetWorth && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "net_worth"}
              onClick={() => setTab("net_worth")}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap",
                tab === "net_worth" ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
              )}
            >
              <TrendingUp size={13} />
              <span>{tr("Net Worth", "صافي الثروة")}</span>
            </button>
          )}
          {showForecast && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "forecast"}
              onClick={() => setTab("forecast")}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap relative",
                tab === "forecast" ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
              )}
            >
              <BarChart3 size={13} />
              <span>{tr("Forecast", "التوقّع")}</span>
              {hasNegAlert && (
                <span
                  className="w-2 h-2 rounded-full bg-down flex-shrink-0"
                  title={tr("Negative balance projected", "احتمال عجز في الرصيد")}
                />
              )}
            </button>
          )}
          {showSpending && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "spending"}
              onClick={() => setTab("spending")}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap",
                tab === "spending" ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
              )}
            >
              <PieChart size={13} />
              <span>{tr("Spending", "المصروفات")}</span>
            </button>
          )}
        </div>

        {/* Contextual Controls per Active Tab */}
        {tab === "forecast" && (
          <div className="flex items-center gap-1.5">
            <div className="inline-flex p-0.5 rounded-lg bg-bg border border-border">
              {([30, 90] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setHorizonDays(days)}
                  className={cn(
                    "px-2 py-1 rounded-md text-[11px] font-semibold ltr-nums transition-colors",
                    horizonDays === days ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
                  )}
                >
                  {tr(`${days}d`, `${days}ي`)}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIncludeVariable((v) => !v)}
              className={cn(
                "px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap",
                includeVariable
                  ? "bg-accent/15 text-accent border-accent/40"
                  : "bg-bg text-muted border-border hover:text-ink",
              )}
            >
              {tr("+ Avg", "+ متوسط")}
            </button>
          </div>
        )}

        {tab === "net_worth" && showCombinedBreakdown && (
          <button
            type="button"
            onClick={onOpenPortfolio}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
          >
            <span>{tr("Portfolio", "المحفظة")}</span>
            <ChevronRight size={12} className={cn(isRtl && "rotate-180")} />
          </button>
        )}
      </div>

      {/* Active View Body */}
      <div className="flex-1 flex flex-col justify-between gap-3 min-h-[245px]">
        {tab === "net_worth" && (
          <>
            {balanceSeries.length >= 2 ? (
              <div
                dir="ltr"
                className={cn("w-full min-w-0", privacyMode && "privacy-blur pointer-events-none")}
                style={{ height: 215 }}
              >
                <Suspense fallback={<Skeleton className="w-full h-full rounded-xl" />}>
                  <HeroStatChart data={balanceSeries} chartHeight={215} />
                </Suspense>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-muted min-h-[190px]">
                {tr(
                  "Add transactions on 2+ days to plot your net worth curve.",
                  "أضف معاملات في يومين أو أكثر لعرض منحنى صافي الثروة.",
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2.5 border-t border-border text-[11px] text-muted">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <span>{tr("Bills reserved:", "محجوز للفواتير:")}</span>
                  <MoneyValue
                    amount={fixedUpcomingBills}
                    currency="EGP"
                    decimals={0}
                    size="xs"
                    privacyMode={privacyMode}
                    className="font-semibold text-ink !text-[11px]"
                  />
                </span>
                {projectedSpend > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <span>{tr("Est. spend:", "الصرف المتوقع:")}</span>
                    <MoneyValue
                      amount={Math.round(projectedSpend)}
                      currency="EGP"
                      decimals={0}
                      size="xs"
                      privacyMode={privacyMode}
                      className="font-semibold text-ink !text-[11px]"
                    />
                  </span>
                )}
              </div>

              {showCombinedBreakdown && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    {tr("Cash", "نقدي")}:{" "}
                    <strong className={cn("text-ink ltr-nums", privacyMode && "privacy-blur")}>
                      {Math.round(accountsNetWorth).toLocaleString()}
                    </strong>
                  </span>
                  {stocksEgp > 0 && (
                    <span>
                      {tr("Stocks", "أسهم")}:{" "}
                      <strong className={cn("text-ink ltr-nums", privacyMode && "privacy-blur")}>
                        {Math.round(stocksEgp).toLocaleString()}
                      </strong>
                    </span>
                  )}
                  {goldEgp > 0 && (
                    <span>
                      {tr("Gold", "ذهب")}:{" "}
                      <strong className={cn("text-ink ltr-nums", privacyMode && "privacy-blur")}>
                        {Math.round(goldEgp).toLocaleString()}
                      </strong>
                    </span>
                  )}
                  <span
                    className={cn(
                      "font-semibold ltr-nums",
                      unrealizedEgp >= 0 ? "text-up" : "text-down",
                      privacyMode && "privacy-blur",
                    )}
                  >
                    ({unrealizedEgp >= 0 ? "+" : ""}
                    {portfolioPnlPct.toFixed(1)}%)
                  </span>
                </div>
              )}
            </div>
          </>
        )}

        {tab === "forecast" && forecast && (
          <>
            {forecast.firstNegativeDate && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-down/10 border border-down/30 text-[11px] text-down font-medium">
                <AlertTriangle size={13} className="flex-shrink-0" />
                <span>
                  {tr(
                    `Projected below zero on ${forecast.firstNegativeDate}.`,
                    `الرصيد قد يصبح سالباً يوم ${forecast.firstNegativeDate}.`,
                  )}
                </span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="px-2.5 py-2 rounded-xl bg-bg border border-border">
                <span className="text-[10px] text-muted block">
                  {tr(`In ${horizonDays}d`, `بعد ${horizonDays} يوم`)}
                </span>
                <MoneyValue
                  amount={forecast.endBalance}
                  currency="EGP"
                  decimals={0}
                  size="xs"
                  privacyMode={privacyMode}
                  className={cn("font-bold", forecast.endBalance >= 0 ? "text-ink" : "text-down")}
                />
              </div>
              <div className="px-2.5 py-2 rounded-xl bg-bg border border-border">
                <span className="text-[10px] text-muted block">
                  {tr("Scheduled In", "دخل متوقع")}
                </span>
                <MoneyValue
                  amount={forecast.scheduledInflow}
                  currency="EGP"
                  sign="+"
                  decimals={0}
                  size="xs"
                  privacyMode={privacyMode}
                  className="font-bold text-up"
                />
              </div>
              <div className="px-2.5 py-2 rounded-xl bg-bg border border-border">
                <span className="text-[10px] text-muted block">
                  {tr("Scheduled Out", "التزامات")}
                </span>
                <MoneyValue
                  amount={forecast.scheduledOutflow}
                  currency="EGP"
                  sign="-"
                  decimals={0}
                  size="xs"
                  privacyMode={privacyMode}
                  className="font-bold text-down"
                />
              </div>
            </div>

            <Suspense fallback={<Skeleton className="h-[180px] rounded-xl" />}>
              <ForecastChart points={forecast.points} privacyMode={privacyMode} height={180} />
            </Suspense>
          </>
        )}

        {tab === "spending" && (
          <div className="flex-1 flex items-center">
            <div className="w-full">
              <Suspense fallback={<Skeleton className="h-[200px] rounded-xl" />}>
                <SpendingDonut embedded chartHeight={195} />
              </Suspense>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
