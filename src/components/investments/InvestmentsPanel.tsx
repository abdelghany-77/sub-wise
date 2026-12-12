import { useEffect, useMemo, useState } from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  Plus,
  RefreshCw,
  Eye,
  Shield,
  Sliders,
  AlertTriangle,
  ChevronRight,
  Search,
  Landmark,
  Coins,
  Scale,
  RotateCcw,
} from "lucide-react";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/FormFields";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { AddInvestmentModal } from "./AddInvestmentModal";
import { AssetDecisionModal } from "./AssetDecisionModal";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import {
  analyzeFixedIncome,
  analyzeMarketAsset,
  VERDICT_META,
} from "../../lib/technicalAnalysis";
import { cn, formatCurrency } from "../../lib/utils";
import {
  ASSET_CLASS_META,
  RISK_PROFILE_PRESETS,
  type AssetDecisionAnalysis,
  type FixedIncomeAnalysis,
  type InvestmentAssetClass,
  type InvestmentHolding,
  type RiskProfile,
  type WatchlistItem,
} from "../../types/investments";

type SubTab = "holdings" | "watchlist" | "analytics";

interface EvaluatedHolding {
  holding: InvestmentHolding;
  livePrice: number;
  changePercent: number;
  isLive: boolean;
  valueNative: number;
  costNative: number;
  pnlNative: number;
  pnlPct: number;
  valueDisplay: number;
  costDisplay: number;
  todayChangeDisplay: number;
  weightPct: number;
  marketAnalysis: AssetDecisionAnalysis | null;
  cdAnalysis: FixedIncomeAnalysis | null;
}

interface EvaluatedWatchlist {
  item: WatchlistItem;
  livePrice: number;
  changePercent: number;
  isLive: boolean;
  analysis: AssetDecisionAnalysis;
  hitTargetEntry: boolean;
}

export function InvestmentsPanel() {
  const {
    profile,
    holdings,
    watchlist,
    goldFx,
    isRefreshing,
    lastRefreshAt,
    updateProfile,
    applyRiskProfilePreset,
    refreshAllMarketData,
    getLiveAssetPriceAndCandles,
    convertToDisplayCurrency,
    resetPortfolio,
  } = useInvestmentsStore();
  const privacyMode = useStore((s) => s.privacyMode);
  const addToast = useToastStore((s) => s.addToast);

  const [tab, setTab] = useState<SubTab>("holdings");
  const [classFilter, setClassFilter] = useState<InvestmentAssetClass | "all">("all");
  const [searchText, setSearchText] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addModalMode, setAddModalMode] = useState<"holding" | "watchlist">("holding");
  const [selectedHoldingId, setSelectedHoldingId] = useState<string | null>(null);
  const [selectedWatchId, setSelectedWatchId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const blur = privacyMode && "privacy-blur";
  const dispCur = profile.displayCurrency;

  // Auto-refresh ONLY the user's own added holdings & watchlist on mount (if stale > 3m) & every 5m
  useEffect(() => {
    if (holdings.length === 0 && watchlist.length === 0) return;
    const isStale =
      !lastRefreshAt || Date.now() - new Date(lastRefreshAt).getTime() > 3 * 60 * 1000;
    if (isStale) {
      void refreshAllMarketData(false);
    }
    const timer = setInterval(() => {
      void refreshAllMarketData(false);
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdings.length, watchlist.length]);

  const handleManualRefresh = async () => {
    const res = await refreshAllMarketData(true);
    if (res.updated > 0 && res.failed === 0) {
      addToast({ type: "success", message: "Live prices & technical signals updated." });
    } else if (res.updated > 0 && res.failed > 0) {
      addToast({
        type: "warning",
        message: `Updated ${res.updated} feeds; ${res.failed} could not refresh right now.`,
      });
    } else if (res.failed > 0) {
      addToast({
        type: "warning",
        message: "Live market feed temporarily unavailable — using cached/saved prices.",
      });
    }
  };

  // Evaluate all user holdings
  const { evaluatedHoldings, totals } = useMemo(() => {
    const prelim = holdings.map((h) => {
      const live = getLiveAssetPriceAndCandles({
        assetClass: h.assetClass,
        symbol: h.symbol,
        currency: h.currency,
        goldSubtype: h.goldSubtype,
        goldProductId: h.goldProductId,
        manualPrice: h.manualPrice,
        avgCost: h.avgCost,
        fixedIncome: h.fixedIncome,
      });
      const isFixed = h.assetClass === "fixed_income";
      const valueNative = isFixed
        ? h.fixedIncome?.principal ?? h.avgCost
        : h.quantity * live.price;
      const costNative = isFixed
        ? h.fixedIncome?.principal ?? h.avgCost
        : h.quantity * h.avgCost;
      const pnlNative = valueNative - costNative;
      const pnlPct = costNative > 0 ? (pnlNative / costNative) * 100 : 0;
      const valueDisplay = convertToDisplayCurrency(valueNative, h.currency);
      const costDisplay = convertToDisplayCurrency(costNative, h.currency);
      const prevValueNative =
        !isFixed && live.changePercent !== 0
          ? valueNative / (1 + live.changePercent / 100)
          : valueNative;
      const todayChangeDisplay = convertToDisplayCurrency(
        valueNative - prevValueNative,
        h.currency,
      );

      return {
        holding: h,
        live,
        valueNative,
        costNative,
        pnlNative,
        pnlPct,
        valueDisplay,
        costDisplay,
        todayChangeDisplay,
      };
    });

    const totalValue = prelim.reduce((s, x) => s + x.valueDisplay, 0);
    const totalCost = prelim.reduce((s, x) => s + x.costDisplay, 0);
    const totalUnrealized = totalValue - totalCost;
    const totalUnrealizedPct = totalCost > 0 ? (totalUnrealized / totalCost) * 100 : 0;
    const totalTodayChange = prelim.reduce((s, x) => s + x.todayChangeDisplay, 0);
    const totalRealized = holdings.reduce(
      (s, h) => s + convertToDisplayCurrency(h.realizedPnl, h.currency),
      0,
    );
    const totalDividends = holdings.reduce(
      (s, h) => s + convertToDisplayCurrency(h.dividendsReceived, h.currency),
      0,
    );

    let monthlyPassiveDisplay = 0;

    const evaluated: EvaluatedHolding[] = prelim.map((p) => {
      const weightPct = totalValue > 0 ? (p.valueDisplay / totalValue) * 100 : 0;
      let marketAnalysis: AssetDecisionAnalysis | null = null;
      let cdAnalysis: FixedIncomeAnalysis | null = null;

      if (p.holding.assetClass === "fixed_income" && p.holding.fixedIncome) {
        cdAnalysis = analyzeFixedIncome(
          p.holding.fixedIncome,
          profile.inflationRatePct,
        );
        monthlyPassiveDisplay += convertToDisplayCurrency(
          cdAnalysis.monthlyIncome,
          p.holding.currency,
        );
      } else {
        marketAnalysis = analyzeMarketAsset({
          candles: p.live.candles,
          currentPrice: p.live.price,
          fiftyTwoWeekHigh: p.live.fiftyTwoWeekHigh,
          fiftyTwoWeekLow: p.live.fiftyTwoWeekLow,
          riskProfile: profile.riskProfile,
          isOwned: true,
          avgCost: p.holding.avgCost,
          portfolioWeightPct: weightPct,
          maxSingleAssetPct: profile.maxSingleAssetPct,
          targetExitPrice: p.holding.targetExitPrice,
        });
      }

      return {
        holding: p.holding,
        livePrice: p.live.price,
        changePercent: p.live.changePercent,
        isLive: p.live.isLive,
        valueNative: p.valueNative,
        costNative: p.costNative,
        pnlNative: p.pnlNative,
        pnlPct: p.pnlPct,
        valueDisplay: p.valueDisplay,
        costDisplay: p.costDisplay,
        todayChangeDisplay: p.todayChangeDisplay,
        weightPct,
        marketAnalysis,
        cdAnalysis,
      };
    });

    return {
      evaluatedHoldings: evaluated,
      totals: {
        totalValue,
        totalCost,
        totalUnrealized,
        totalUnrealizedPct,
        totalTodayChange,
        totalRealized,
        totalDividends,
        monthlyPassiveDisplay,
      },
    };
  }, [
    holdings,
    goldFx,
    profile,
    getLiveAssetPriceAndCandles,
    convertToDisplayCurrency,
  ]);

  // Evaluate user's watchlist items
  const evaluatedWatchlist: EvaluatedWatchlist[] = useMemo(() => {
    return watchlist.map((item) => {
      const live = getLiveAssetPriceAndCandles({
        assetClass: item.assetClass,
        symbol: item.symbol,
        currency: item.currency,
        goldSubtype: item.goldSubtype,
        goldProductId: item.goldProductId,
      });
      const analysis = analyzeMarketAsset({
        candles: live.candles,
        currentPrice: live.price,
        fiftyTwoWeekHigh: live.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: live.fiftyTwoWeekLow,
        riskProfile: profile.riskProfile,
        isOwned: false,
        targetBuyPrice: item.targetBuyPrice,
      });
      const hitTargetEntry = Boolean(
        item.targetBuyPrice && live.price > 0 && live.price <= item.targetBuyPrice,
      );
      return {
        item,
        livePrice: live.price,
        changePercent: live.changePercent,
        isLive: live.isLive,
        analysis,
        hitTargetEntry,
      };
    });
  }, [watchlist, goldFx, profile.riskProfile, getLiveAssetPriceAndCandles]);

  // Actionable Radar — surfaces ONLY urgent triggers on the user's own added stocks/assets
  const radarAlerts = useMemo(() => {
    const alerts: Array<{
      id: string;
      kind: "holding" | "watchlist";
      targetId: string;
      symbol: string;
      name: string;
      badge: string;
      badgeClass: string;
      reason: string;
    }> = [];

    for (const eh of evaluatedHoldings) {
      if (eh.marketAnalysis) {
        const v = eh.marketAnalysis.verdict;
        if (v === "strong_buy" || v === "take_profit" || v === "sell") {
          alerts.push({
            id: `h-${eh.holding.id}`,
            kind: "holding",
            targetId: eh.holding.id,
            symbol: eh.holding.symbol,
            name: eh.holding.name,
            badge: eh.marketAnalysis.verdictLabel,
            badgeClass: VERDICT_META[v].badgeClass,
            reason: eh.marketAnalysis.actionSummary,
          });
        } else if (eh.weightPct > profile.maxSingleAssetPct) {
          alerts.push({
            id: `cap-${eh.holding.id}`,
            kind: "holding",
            targetId: eh.holding.id,
            symbol: eh.holding.symbol,
            name: eh.holding.name,
            badge: "Overweight",
            badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
            reason: `Represents ${eh.weightPct.toFixed(1)}% of portfolio (above ${profile.maxSingleAssetPct}% cap).`,
          });
        }
      } else if (eh.cdAnalysis && (eh.cdAnalysis.isMatured || eh.cdAnalysis.isMaturingSoon)) {
        alerts.push({
          id: `cd-${eh.holding.id}`,
          kind: "holding",
          targetId: eh.holding.id,
          symbol: eh.holding.symbol,
          name: eh.holding.name,
          badge: eh.cdAnalysis.isMatured ? "Matured" : `${eh.cdAnalysis.daysRemaining}d to Maturity`,
          badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
          reason: eh.cdAnalysis.actionSummary,
        });
      }
    }

    for (const ew of evaluatedWatchlist) {
      if (
        ew.hitTargetEntry ||
        ew.analysis.verdict === "strong_buy" ||
        ew.analysis.verdict === "accumulate"
      ) {
        alerts.push({
          id: `w-${ew.item.id}`,
          kind: "watchlist",
          targetId: ew.item.id,
          symbol: ew.item.symbol,
          name: ew.item.name,
          badge: ew.hitTargetEntry ? "Target Entry Hit" : ew.analysis.verdictLabel,
          badgeClass: VERDICT_META[ew.analysis.verdict].badgeClass,
          reason: ew.analysis.actionSummary,
        });
      }
    }

    return alerts.slice(0, 6);
  }, [evaluatedHoldings, evaluatedWatchlist, profile.maxSingleAssetPct]);

  // Only show asset class filter pills for classes the user actually holds
  const presentAssetClasses = useMemo(() => {
    const set = new Set<InvestmentAssetClass>();
    holdings.forEach((h) => set.add(h.assetClass));
    return Array.from(set);
  }, [holdings]);

  const filteredHoldings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return evaluatedHoldings.filter((eh) => {
      if (classFilter !== "all" && eh.holding.assetClass !== classFilter) {
        return false;
      }
      if (
        q &&
        !eh.holding.symbol.toLowerCase().includes(q) &&
        !eh.holding.name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [evaluatedHoldings, classFilter, searchText]);

  // Allocation & Rebalancing breakdown
  const allocationRows = useMemo(() => {
    const classes: InvestmentAssetClass[] = [
      "egx_stock",
      "global_stock",
      "gold",
      "fixed_income",
      "crypto",
    ];
    return classes.map((cls) => {
      const currentVal = evaluatedHoldings
        .filter((e) => e.holding.assetClass === cls)
        .reduce((s, e) => s + e.valueDisplay, 0);
      const actualPct =
        totals.totalValue > 0 ? (currentVal / totals.totalValue) * 100 : 0;
      const targetPct = profile.targetAllocation[cls] ?? 0;
      const targetVal = (totals.totalValue * targetPct) / 100;
      const deltaVal = targetVal - currentVal;
      return {
        assetClass: cls,
        meta: ASSET_CLASS_META[cls],
        currentVal,
        actualPct,
        targetPct,
        deltaVal,
      };
    });
  }, [evaluatedHoldings, totals.totalValue, profile.targetAllocation]);

  const selectedHolding = selectedHoldingId
    ? holdings.find((h) => h.id === selectedHoldingId) ?? null
    : null;
  const selectedWatchlist = selectedWatchId
    ? watchlist.find((w) => w.id === selectedWatchId) ?? null
    : null;

  const isEmpty = holdings.length === 0 && watchlist.length === 0;

  return (
    <div className="space-y-4">
      {/* CLEAN ZERO-CLUTTER ONBOARDING WHEN EMPTY */}
      {isEmpty ? (
        <div className="max-w-3xl mx-auto space-y-4 py-2">
          <Card className="p-5 sm:p-7 space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-blue-400">
                Standalone Personal Investment Profile
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Track only the stocks &amp; assets you choose
              </h2>
              <p className="text-sm text-white/60 leading-relaxed">
                Completely isolated from your daily expenses and budgets. Add your Egyptian
                stocks (EGX), global stocks, Gold, bank certificates, or crypto to unlock live
                quotes, 5-factor technical signals, Buy/Sell zones, and What-If DCA planning.
              </p>
            </div>

            {/* Step 1: Investor Risk Profile Selection */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-white/75">
                1. Choose your investor risk profile (calibrates Buy/Sell zones &amp; stop-losses)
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
                        "p-3.5 rounded-xl border text-left transition-all min-h-[82px]",
                        active
                          ? "bg-blue-500/15 border-blue-500/45 text-white"
                          : "bg-white/[0.025] border-white/[0.08] text-white/70 hover:bg-white/[0.05]",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">
                          {preset.label}
                        </span>
                        <span className="text-[11px] font-mono text-blue-300">
                          Cap {preset.maxSingleAssetPct}%
                        </span>
                      </div>
                      <p className="text-[11px] text-white/50 mt-1 leading-snug">
                        {preset.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Display Currency */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/[0.07]">
              <div className="flex items-center gap-2 text-xs text-white/60">
                <span>Portfolio display currency:</span>
                <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08]">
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
                  onClick={() => {
                    setAddModalMode("holding");
                    setAddModalOpen(true);
                  }}
                  icon={<Plus size={16} />}
                  className="min-h-[44px] flex-1 sm:flex-none"
                >
                  Add First Holding
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setAddModalMode("watchlist");
                    setAddModalOpen(true);
                  }}
                  icon={<Eye size={15} />}
                  className="min-h-[44px] flex-1 sm:flex-none"
                >
                  Add to Watchlist
                </Button>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        /* POPULATED PORTFOLIO WORKSPACE (STRICTLY USER'S OWN ASSETS) */
        <>
          {/* Compact Top Control Bar */}
          <div className="glass-card px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {/* Instant Risk Profile Switcher */}
              <div
                className="inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]"
                role="group"
                aria-label="Risk profile"
              >
                {(["conservative", "balanced", "aggressive"] as RiskProfile[]).map(
                  (rk) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => {
                        applyRiskProfilePreset(rk);
                        addToast({
                          type: "info",
                          message: `Signals recalibrated for ${RISK_PROFILE_PRESETS[rk].label} risk profile.`,
                        });
                      }}
                      className={cn(
                        "px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-semibold capitalize transition-colors whitespace-nowrap",
                        profile.riskProfile === rk
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-white/55 hover:text-white",
                      )}
                    >
                      {rk}
                    </button>
                  ),
                )}
              </div>

              {/* Currency Switch */}
              <div className="inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                {(["EGP", "USD"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateProfile({ displayCurrency: c })}
                    className={cn(
                      "px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-mono font-semibold transition-colors",
                      dispCur === c
                        ? "bg-white/[0.14] text-white"
                        : "text-white/50 hover:text-white",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>

              {goldFx &&
                Number.isFinite(goldFx.usdEgp) &&
                Number.isFinite(goldFx.gold24kEgp) && (
                  <span className="hidden xl:inline text-[11px] font-mono text-white/45">
                    USD/EGP {goldFx.usdEgp.toFixed(2)} · 21K{" "}
                    {Math.round(goldFx.gold21kEgp).toLocaleString()} · 24K{" "}
                    {Math.round(goldFx.gold24kEgp).toLocaleString()}
                  </span>
                )}
            </div>

            <div className="flex items-center gap-2 ms-auto">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="min-h-[38px]"
              >
                <RefreshCw size={13} className={cn(isRefreshing && "animate-spin")} />
                <span className="hidden xs:inline">
                  {isRefreshing ? "Syncing..." : "Refresh Live"}
                </span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setAddModalMode(tab === "watchlist" ? "watchlist" : "holding");
                  setAddModalOpen(true);
                }}
                icon={<Plus size={15} />}
                className="min-h-[38px]"
              >
                Add Asset
              </Button>
            </div>
          </div>

          {/* Executive KPI Strip */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
            <Card padding="sm" className="!p-3.5 min-w-0">
              <p className="text-[11px] text-white/50">Total Portfolio Value</p>
              <p className={cn("text-lg sm:text-2xl font-extrabold font-mono text-white tabular-nums truncate mt-1", blur)}>
                {formatCurrency(totals.totalValue, dispCur)}
              </p>
              <p className="text-[11px] text-white/40 mt-0.5 truncate">
                {holdings.length} owned · {watchlist.length} watched
              </p>
            </Card>

            <Card padding="sm" className="!p-3.5 min-w-0">
              <p className="text-[11px] text-white/50">Unrealized P/L</p>
              <p
                className={cn(
                  "text-lg sm:text-2xl font-extrabold font-mono tabular-nums truncate mt-1",
                  totals.totalUnrealized >= 0 ? "text-emerald-400" : "text-rose-400",
                  blur,
                )}
              >
                {totals.totalUnrealized >= 0 ? "+" : "-"}
                {formatCurrency(Math.abs(totals.totalUnrealized), dispCur)}
              </p>
              <p className="text-[11px] text-white/45 font-mono tabular-nums mt-0.5 truncate">
                <span
                  className={
                    totals.totalUnrealizedPct >= 0
                      ? "text-emerald-400/90"
                      : "text-rose-400/90"
                  }
                >
                  {totals.totalUnrealizedPct >= 0 ? "+" : ""}
                  {totals.totalUnrealizedPct.toFixed(2)}%
                </span>
                {totals.totalRealized !== 0 && (
                  <span className={cn("text-white/40", blur)}>
                    {" "}
                    · Realized {totals.totalRealized >= 0 ? "+" : ""}
                    {formatCurrency(totals.totalRealized, dispCur)}
                  </span>
                )}
              </p>
            </Card>

            <Card padding="sm" className="!p-3.5 min-w-0">
              <p className="text-[11px] text-white/50">Today&apos;s Market Move</p>
              <p
                className={cn(
                  "text-lg sm:text-2xl font-extrabold font-mono tabular-nums truncate mt-1",
                  totals.totalTodayChange >= 0 ? "text-emerald-400" : "text-rose-400",
                  blur,
                )}
              >
                {totals.totalTodayChange >= 0 ? "+" : "-"}
                {formatCurrency(Math.abs(totals.totalTodayChange), dispCur)}
              </p>
              <p className="text-[11px] text-white/40 mt-0.5 truncate">
                {lastRefreshAt
                  ? `Synced ${new Date(lastRefreshAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                  : "Tap Refresh Live"}
              </p>
            </Card>

            <Card padding="sm" className="!p-3.5 min-w-0">
              <p className="text-[11px] text-white/50">Est. Monthly Yield</p>
              <p className={cn("text-lg sm:text-2xl font-extrabold font-mono text-sky-300 tabular-nums truncate mt-1", blur)}>
                {formatCurrency(totals.monthlyPassiveDisplay, dispCur)}
              </p>
              <p className={cn("text-[11px] text-white/40 mt-0.5 truncate", blur)}>
                {totals.totalDividends > 0
                  ? `Dividends logged: ${formatCurrency(totals.totalDividends, dispCur)}`
                  : "From bank CDs & fixed income"}
              </p>
            </Card>
          </div>

          {/* Your Action Radar (STRICTLY triggers on the user's own added assets) */}
          {radarAlerts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white/70">
                  Active Decision Signals on Your Assets
                </h3>
                <span className="text-[11px] text-white/40">
                  Tap any card for full technical breakdown
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {radarAlerts.map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => {
                      if (alert.kind === "holding") {
                        setSelectedHoldingId(alert.targetId);
                      } else {
                        setSelectedWatchId(alert.targetId);
                      }
                    }}
                    className="glass-card-hover p-3 text-left flex items-start justify-between gap-2.5 min-h-[68px]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-white font-mono">
                          {alert.symbol}
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[10px] font-bold border",
                            alert.badgeClass,
                          )}
                        >
                          {alert.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/60 line-clamp-2 leading-snug">
                        {alert.reason}
                      </p>
                    </div>
                    <ChevronRight size={15} className="text-white/30 flex-shrink-0 mt-1" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Main Sub-Tab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.07] pb-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07] overflow-x-auto max-w-full">
              {(
                [
                  { id: "holdings", label: `My Holdings (${holdings.length})` },
                  { id: "watchlist", label: `Watchlist (${watchlist.length})` },
                  { id: "analytics", label: "Analytics & Profile" },
                ] as Array<{ id: SubTab; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors",
                    tab === t.id
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-white/55 hover:text-white",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "holdings" && holdings.length > 0 && (
              <div className="relative w-full sm:w-56">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Filter my holdings..."
                  className="input-base pl-8 py-1.5 min-h-[38px] text-xs"
                />
              </div>
            )}
          </div>

          {/* TAB 1: MY HOLDINGS */}
          {tab === "holdings" && (
            <div className="space-y-3">
              {/* Filter bar showing ONLY asset classes present in the user's portfolio */}
              {presentAssetClasses.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setClassFilter("all")}
                    className={cn(
                      "px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium whitespace-nowrap border transition-colors",
                      classFilter === "all"
                        ? "bg-white/[0.12] border-white/25 text-white font-semibold"
                        : "bg-white/[0.02] border-white/[0.07] text-white/55 hover:text-white",
                    )}
                  >
                    All ({holdings.length})
                  </button>
                  {presentAssetClasses.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setClassFilter(cls)}
                      className={cn(
                        "px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium whitespace-nowrap border transition-colors",
                        classFilter === cls
                          ? "bg-white/[0.12] border-white/25 text-white font-semibold"
                          : "bg-white/[0.02] border-white/[0.07] text-white/55 hover:text-white",
                      )}
                    >
                      {ASSET_CLASS_META[cls].shortLabel} (
                      {holdings.filter((h) => h.assetClass === cls).length})
                    </button>
                  ))}
                </div>
              )}

              {filteredHoldings.length === 0 ? (
                <Card className="p-8 text-center space-y-3">
                  <p className="text-sm text-white/60">
                    {holdings.length === 0
                      ? "You haven't added any owned holdings yet."
                      : "No holdings match your current filter."}
                  </p>
                  {holdings.length === 0 && (
                    <Button
                      type="button"
                      size="sm"
                      icon={<Plus size={15} />}
                      onClick={() => {
                        setAddModalMode("holding");
                        setAddModalOpen(true);
                      }}
                    >
                      Add Your First Holding
                    </Button>
                  )}
                </Card>
              ) : (
                <Card padding="sm" className="!p-0 overflow-hidden divide-y divide-white/[0.06]">
                  {/* Desktop Table Header */}
                  <div className="hidden lg:grid lg:grid-cols-12 gap-3 px-4 py-2.5 text-[11px] font-medium text-white/45 bg-white/[0.02]">
                    <div className="col-span-3">Asset</div>
                    <div className="col-span-2 text-right">Live Price</div>
                    <div className="col-span-2 text-right">Holdings / Avg</div>
                    <div className="col-span-2 text-right">Value &amp; P/L</div>
                    <div className="col-span-3 text-right">Decision Signal &amp; Buy Zone</div>
                  </div>

                  {filteredHoldings.map((eh) => {
                    const { holding } = eh;
                    const clsMeta = ASSET_CLASS_META[holding.assetClass];
                    const isFixed = holding.assetClass === "fixed_income";

                    return (
                      <button
                        key={holding.id}
                        type="button"
                        onClick={() => setSelectedHoldingId(holding.id)}
                        className="w-full text-left px-3.5 sm:px-4 py-3 hover:bg-white/[0.035] transition-colors grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:gap-3 items-center min-h-[68px]"
                      >
                        {/* Asset Identity */}
                        <div className="lg:col-span-3 flex items-center justify-between lg:justify-start gap-2.5 min-w-0">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white truncate">
                                {holding.name}
                              </span>
                            </div>
                            <p className="text-[11px] text-white/45 truncate mt-0.5">
                              <span className="font-mono text-white/65">
                                {holding.symbol}
                              </span>{" "}
                              · {clsMeta.shortLabel} · {eh.weightPct.toFixed(1)}% weight
                            </p>
                          </div>

                          {/* Mobile Verdict Badge */}
                          <div className="lg:hidden flex-shrink-0">
                            {eh.marketAnalysis ? (
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap",
                                  VERDICT_META[eh.marketAnalysis.verdict].badgeClass,
                                )}
                              >
                                {eh.marketAnalysis.verdictLabel}
                              </span>
                            ) : eh.cdAnalysis ? (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/25 whitespace-nowrap">
                                {holding.fixedIncome?.annualYieldPct}% APY
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* Live Price */}
                        <div className="lg:col-span-2 flex items-center justify-between lg:block lg:text-right text-xs">
                          <span className="lg:hidden text-white/45">
                            {isFixed ? "Yield / Maturity" : "Live Price"}
                          </span>
                          {isFixed && eh.cdAnalysis ? (
                            <div className="text-right">
                              <p className="font-mono font-bold text-emerald-400 tabular-nums">
                                {holding.fixedIncome?.annualYieldPct}% / yr
                              </p>
                              <p className="text-[11px] text-white/45 font-mono">
                                {eh.cdAnalysis.daysRemaining}d left
                              </p>
                            </div>
                          ) : (
                            <div className="text-right">
                              <p className={cn("font-mono font-bold text-white tabular-nums", blur)}>
                                {formatCurrency(eh.livePrice, holding.currency)}
                              </p>
                              <p
                                className={cn(
                                  "text-[11px] font-mono tabular-nums",
                                  eh.changePercent >= 0
                                    ? "text-emerald-400"
                                    : "text-rose-400",
                                )}
                              >
                                {eh.changePercent >= 0 ? "+" : ""}
                                {eh.changePercent.toFixed(2)}%
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Holdings Qty & Avg Cost */}
                        <div className="lg:col-span-2 hidden sm:flex lg:block items-center justify-between lg:text-right text-xs">
                          <span className="lg:hidden text-white/45">Position</span>
                          <div className="text-right">
                            <p className={cn("font-mono text-white/85 tabular-nums", blur)}>
                              {isFixed
                                ? holding.fixedIncome?.institution
                                : holding.assetClass === "gold" &&
                                    holding.goldSubtype !== "gold_fund"
                                  ? `${holding.quantity.toLocaleString()}g`
                                  : `${holding.quantity.toLocaleString()} units`}
                            </p>
                            <p className={cn("text-[11px] text-white/45 font-mono tabular-nums", blur)}>
                              {isFixed && eh.cdAnalysis
                                ? `~${formatCurrency(eh.cdAnalysis.monthlyIncome, holding.currency)}/mo`
                                : `Avg ${formatCurrency(holding.avgCost, holding.currency)}`}
                            </p>
                          </div>
                        </div>

                        {/* Current Value & P/L */}
                        <div className="lg:col-span-2 flex items-center justify-between lg:block lg:text-right text-xs">
                          <span className="lg:hidden text-white/45">Value &amp; P/L</span>
                          <div className="text-right">
                            <p className={cn("font-mono font-bold text-white tabular-nums", blur)}>
                              {formatCurrency(eh.valueNative, holding.currency)}
                            </p>
                            {isFixed && eh.cdAnalysis ? (
                              <p className={cn("text-[11px] text-emerald-400 font-mono tabular-nums", blur)}>
                                +{formatCurrency(eh.cdAnalysis.accruedInterestToDate, holding.currency)} accrued
                              </p>
                            ) : (
                              <p
                                className={cn(
                                  "text-[11px] font-mono font-semibold tabular-nums",
                                  eh.pnlNative >= 0 ? "text-emerald-400" : "text-rose-400",
                                  blur,
                                )}
                              >
                                {eh.pnlNative >= 0 ? "+" : "-"}
                                {formatCurrency(Math.abs(eh.pnlNative), holding.currency)} (
                                {eh.pnlPct >= 0 ? "+" : ""}
                                {eh.pnlPct.toFixed(1)}%)
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Decision Signal & Buy Zone */}
                        <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-2">
                          {eh.marketAnalysis ? (
                            <div className="lg:text-right min-w-0">
                              <span
                                className={cn(
                                  "hidden lg:inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold border",
                                  VERDICT_META[eh.marketAnalysis.verdict].badgeClass,
                                )}
                              >
                                {eh.marketAnalysis.verdictLabel}
                              </span>
                              <p className="text-[11px] text-white/50 font-mono tabular-nums mt-0.5 truncate">
                                Buy {eh.marketAnalysis.buyZone[0]}–{eh.marketAnalysis.buyZone[1]} · T1{" "}
                                {eh.marketAnalysis.target1}
                              </p>
                            </div>
                          ) : eh.cdAnalysis ? (
                            <div className="lg:text-right min-w-0">
                              <span className="hidden lg:inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/25">
                                {eh.cdAnalysis.verdictLabel}
                              </span>
                              <p className="text-[11px] text-white/45 mt-0.5 truncate">
                                Real yield {eh.cdAnalysis.realYieldPct >= 0 ? "+" : ""}
                                {eh.cdAnalysis.realYieldPct}%
                              </p>
                            </div>
                          ) : null}
                          <ChevronRight size={16} className="text-white/30 flex-shrink-0" />
                        </div>
                      </button>
                    );
                  })}
                </Card>
              )}
            </div>
          )}

          {/* TAB 2: MY WATCHLIST */}
          {tab === "watchlist" && (
            <div className="space-y-3">
              {evaluatedWatchlist.length === 0 ? (
                <Card className="p-8 text-center space-y-3">
                  <p className="text-sm text-white/60">
                    Your watchlist is empty. Add specific stocks or gold assets you&apos;re
                    interested in to get live Buy Zone alerts before buying.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    icon={<Plus size={15} />}
                    onClick={() => {
                      setAddModalMode("watchlist");
                      setAddModalOpen(true);
                    }}
                  >
                    Add Stock to Watchlist
                  </Button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {evaluatedWatchlist.map((ew) => {
                    const { item, analysis } = ew;
                    const clsMeta = ASSET_CLASS_META[item.assetClass];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedWatchId(item.id)}
                        className="glass-card-hover p-4 text-left space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-white/45">
                              <span className="font-mono text-white/65">{item.symbol}</span> ·{" "}
                              {clsMeta.shortLabel}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-md text-[11px] font-bold border whitespace-nowrap",
                              VERDICT_META[analysis.verdict].badgeClass,
                            )}
                          >
                            {analysis.verdictLabel}
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="text-lg font-extrabold font-mono text-white tabular-nums">
                              {formatCurrency(ew.livePrice, item.currency)}
                            </span>
                            <span
                              className={cn(
                                "text-xs font-mono font-semibold tabular-nums",
                                ew.changePercent >= 0
                                  ? "text-emerald-400"
                                  : "text-rose-400",
                              )}
                            >
                              {ew.changePercent >= 0 ? "+" : ""}
                              {ew.changePercent.toFixed(2)}%
                            </span>
                          </div>
                          <span className="text-xs font-mono text-white/55 tabular-nums">
                            R:R 1:{analysis.riskRewardRatio.toFixed(1)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-white/[0.06]">
                          <div>
                            <span className="text-white/45 block">Suggested Buy Zone</span>
                            <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                              {analysis.buyZone[0]} – {analysis.buyZone[1]}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-white/45 block">
                              {item.targetBuyPrice ? "Your Target Entry" : "Target 1 / Stop"}
                            </span>
                            <span className="font-mono font-semibold text-white/80 tabular-nums">
                              {item.targetBuyPrice
                                ? formatCurrency(item.targetBuyPrice, item.currency)
                                : `${analysis.target1} / ${analysis.stopLoss}`}
                            </span>
                          </div>
                        </div>

                        <p className="text-[11px] text-white/55 line-clamp-2 leading-snug">
                          {analysis.actionSummary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ANALYTICS, REBALANCING & RISK PROFILE */}
          {tab === "analytics" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Allocation & Rebalancing Card */}
              <Card className="lg:col-span-7 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                      <Scale size={15} className="text-blue-400" />
                      Allocation &amp; Rebalancing Guide
                    </h3>
                    <p className="text-[11px] text-white/45">
                      Actual exposure vs your {profile.riskProfile} target mix ({dispCur})
                    </p>
                  </div>
                </div>

                {totals.totalValue > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-5 h-[190px]">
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
                              backgroundColor: "#0B101B",
                              border: "1px solid rgba(255,255,255,0.12)",
                              borderRadius: "10px",
                              fontSize: "12px",
                            }}
                            formatter={(val: number, _name, item) => [
                              formatCurrency(val, dispCur),
                              (item?.payload as { meta?: { label?: string } })?.meta?.label || "",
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
                              <span className="text-white/85 font-medium truncate">
                                {row.meta.shortLabel}
                              </span>
                              <span className="font-mono text-[11px] tabular-nums whitespace-nowrap">
                                <strong className="text-white">
                                  {row.actualPct.toFixed(1)}%
                                </strong>{" "}
                                <span className="text-white/40">
                                  / target {row.targetPct}%
                                </span>
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden relative">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, row.actualPct)}%`,
                                  backgroundColor: row.meta.color,
                                }}
                              />
                            </div>
                            {Math.abs(diffPct) >= 3 && (
                              <p className={cn("text-[10px] font-mono", blur, diffPct > 0 ? "text-amber-300/80" : "text-emerald-400/80")}>
                                {diffPct > 0
                                  ? `Overweight by ${diffPct.toFixed(1)}% (trim ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`
                                  : `Underweight by ${Math.abs(diffPct).toFixed(1)}% (add ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-white/45 py-8 text-center">
                    Add at least one owned holding to see your allocation and rebalancing guide.
                  </p>
                )}

                {/* Concentration Risk Audit */}
                {evaluatedHoldings.length > 0 && (
                  <div className="pt-3 border-t border-white/[0.07] space-y-2">
                    <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Shield size={14} className="text-emerald-400" />
                      Single-Asset Concentration Check (Max {profile.maxSingleAssetPct}%)
                    </h4>
                    {evaluatedHoldings.filter((e) => e.weightPct > profile.maxSingleAssetPct)
                      .length === 0 ? (
                      <p className="text-xs text-emerald-300/85">
                        All individual holdings are within your {profile.maxSingleAssetPct}% risk
                        concentration limit.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {evaluatedHoldings
                          .filter((e) => e.weightPct > profile.maxSingleAssetPct)
                          .map((e) => (
                            <div
                              key={e.holding.id}
                              className="flex items-center justify-between text-xs p-2 rounded-lg bg-amber-500/10 border border-amber-500/20"
                            >
                              <span className="text-amber-200 flex items-center gap-1.5">
                                <AlertTriangle size={13} className="text-amber-400" />
                                {e.holding.name} ({e.holding.symbol})
                              </span>
                              <span className="font-mono font-bold text-amber-300 tabular-nums">
                                {e.weightPct.toFixed(1)}%
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>

              {/* Investor Profile & Calibration Settings */}
              <Card className="lg:col-span-5 p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <Sliders size={15} className="text-blue-400" />
                    Investor Profile &amp; Calibration
                  </h3>
                  <p className="text-[11px] text-white/45">
                    Adjust how Buy/Sell signals, Gold spread, and CD real yield are calculated
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Max Weight per Asset (%)"
                    type="number"
                    min="5"
                    max="100"
                    value={String(profile.maxSingleAssetPct)}
                    onChange={(e) => {
                      const v = Math.max(5, Math.min(100, Number(e.target.value) || 20));
                      updateProfile({ maxSingleAssetPct: v });
                    }}
                  />
                  <Input
                    label="Reference Inflation (% / yr)"
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    value={String(profile.inflationRatePct)}
                    onChange={(e) => {
                      const v = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                      updateProfile({ inflationRatePct: v });
                    }}
                  />
                  <Input
                    label="Egypt Gold Local Spread (%)"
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
                    label="Horizon (Years)"
                    type="number"
                    min="1"
                    max="40"
                    value={String(profile.horizonYears)}
                    onChange={(e) => {
                      const v = Math.max(1, Math.min(40, Number(e.target.value) || 5));
                      updateProfile({ horizonYears: v });
                    }}
                  />
                </div>

                {/* Live Market Benchmark Summary (only shown if fetched) */}
                {goldFx && (
                  <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.07] space-y-1.5 text-xs">
                    <p className="font-semibold text-white/80 flex items-center gap-1.5">
                      <Coins size={13} className="text-amber-400" /> Live Gold &amp; FX Reference
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-white/60 tabular-nums">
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

                <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-white/40 flex items-center gap-1">
                    <Landmark size={12} /> Isolated from daily expenses
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmReset(true)}
                    className="text-rose-400 hover:bg-rose-500/15"
                  >
                    <RotateCcw size={13} />
                    Clear Portfolio
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {/* Subtle Informational Disclaimer */}
          <p className="text-[11px] text-white/35 text-center pt-1">
            Technical buy/sell zones and signals are calculated locally from historical price
            indicators (RSI, MACD, SMA, Bollinger, ATR, Volume) calibrated to your risk profile —
            for personal decision support only, not financial advice.
          </p>
        </>
      )}

      {/* Modals */}
      <AddInvestmentModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        defaultMode={addModalMode}
      />

      <AssetDecisionModal
        holding={selectedHolding}
        watchlistItem={selectedWatchlist}
        totalPortfolioDisplayValue={totals.totalValue}
        onClose={() => {
          setSelectedHoldingId(null);
          setSelectedWatchId(null);
        }}
      />

      <ConfirmDialog
        isOpen={confirmReset}
        title="Clear Investment Portfolio?"
        message="This will remove all holdings and watchlist items from your Investment Profile. Your daily expense accounts and budgets will NOT be affected."
        confirmLabel="Clear Portfolio"
        variant="danger"
        onConfirm={() => {
          resetPortfolio();
          setConfirmReset(false);
          addToast({ type: "info", message: "Investment portfolio cleared." });
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
}
