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
  Scale,
  RotateCcw,
  Bell,
} from "lucide-react";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/FormFields";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { MoneyValue } from "../ui/MoneyValue";
import { SectionTitle } from "../ui/SectionTitle";
import { Progress } from "../ui/Progress";
import { AddInvestmentModal } from "./AddInvestmentModal";
import { AssetDecisionModal } from "./AssetDecisionModal";
import { PortfolioEquityChart } from "./PortfolioEquityChart";
import { EgyptGoldBreakdownCard } from "./EgyptGoldBreakdownCard";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import {
  analyzeFixedIncome,
  analyzeMarketAsset,
  VERDICT_META,
} from "../../lib/technicalAnalysis";
import { getEgxMarketStatus } from "../../lib/marketHours";
import { calculateEgxNetMetrics, DEFAULT_EGX_FEE_RATE_PCT } from "../../lib/egxFees";
import { cn, formatCurrency } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import {
  ASSET_CLASS_META,
  RISK_PROFILE_PRESETS,
  type AssetDecisionAnalysis,
  type CandlePoint,
  type FixedIncomeAnalysis,
  type InvestmentAssetClass,
  type InvestmentHolding,
  type RiskProfile,
  type WatchlistItem,
} from "../../types/investments";

type SubTab = "holdings" | "watchlist" | "gold" | "analytics";
type HoldingGroupFilter = "all" | "stocks" | "gold" | "other";

interface EvaluatedHolding {
  holding: InvestmentHolding;
  livePrice: number;
  changePercent: number;
  candles: CandlePoint[];
  isLive: boolean;
  valueNative: number;
  costNative: number;
  pnlNative: number;
  pnlPct: number;
  feesApplied: boolean;
  breakEvenPrice?: number;
  valueDisplay: number;
  costDisplay: number;
  pnlDisplay: number;
  todayChangeDisplay: number;
  weightPct: number;
  marketAnalysis: AssetDecisionAnalysis | null;
  cdAnalysis: FixedIncomeAnalysis | null;
}

interface EvaluatedWatchlist {
  item: WatchlistItem;
  livePrice: number;
  changePercent: number;
  candles: CandlePoint[];
  isLive: boolean;
  analysis: AssetDecisionAnalysis;
  hitTargetEntry: boolean;
}

export function InvestmentsPanel() {
  const {
    profile,
    holdings,
    watchlist,
    quotes,
    goldFx,
    egx30Candles,
    isRefreshing,
    lastRefreshAt,
    updateProfile,
    applyRiskProfilePreset,
    refreshAllMarketData,
    fetchEgx30Benchmark,
    getLiveAssetPriceAndCandles,
    convertToDisplayCurrency,
    resetPortfolio,
  } = useInvestmentsStore();
  const privacyMode = useStore((s) => s.privacyMode);
  const addToast = useToastStore((s) => s.addToast);
  const { tr, isRtl } = useT();

  const riskLabel = (rk: RiskProfile) =>
    rk === "conservative"
      ? tr("Conservative", "متحفّظ")
      : rk === "aggressive"
        ? tr("Aggressive", "جريء")
        : tr("Balanced", "متوازن");

  const assetClassLabel = (cls: InvestmentAssetClass) =>
    cls === "egx_stock"
      ? tr("EGX", "البورصة المصرية")
      : cls === "global_stock"
        ? tr("Global", "أسهم عالمية")
        : cls === "gold"
          ? tr("Gold", "الذهب")
          : cls === "fixed_income"
            ? tr("CDs / Fixed", "شهادات بنكية")
            : tr("Crypto", "عملات رقمية");

  const [tab, setTab] = useState<SubTab>("holdings");
  const [groupFilter, setGroupFilter] = useState<HoldingGroupFilter>("all");
  const [searchText, setSearchText] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addModalMode, setAddModalMode] = useState<"holding" | "watchlist">("holding");
  const [selectedHoldingId, setSelectedHoldingId] = useState<string | null>(null);
  const [selectedWatchId, setSelectedWatchId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const blur = privacyMode && "privacy-blur";
  const dispCur = profile.displayCurrency;
  const egxMarketStatus = useMemo(() => getEgxMarketStatus(), [lastRefreshAt]);

  // Auto-refresh ONLY the user's own added holdings & watchlist on mount (if stale > 3m or any symbol lacks a live quote) & every 5m
  useEffect(() => {
    if (holdings.length === 0 && watchlist.length === 0) return;
    const isStale =
      !lastRefreshAt || Date.now() - new Date(lastRefreshAt).getTime() > 3 * 60 * 1000;
    const allItems = [...holdings, ...watchlist];
    const hasMissingQuote = allItems.some((item) => {
      if (
        item.assetClass === "egx_stock" ||
        item.assetClass === "global_stock" ||
        item.assetClass === "crypto"
      ) {
        return !quotes[item.symbol];
      }
      if (item.assetClass === "gold" || item.currency !== "EGP") {
        return !goldFx;
      }
      return false;
    });
    if (isStale || hasMissingQuote) {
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
      addToast({
        type: "success",
        message: tr(
          "Live prices & technical signals updated.",
          "تم تحديث الأسعار المباشرة والإشارات الفنية.",
        ),
      });
    } else if (res.updated > 0 && res.failed > 0) {
      addToast({
        type: "warning",
        message: tr(
          `Updated ${res.updated} feeds; ${res.failed} could not refresh right now.`,
          `تم تحديث ${res.updated} أصل وتعذر تحديث ${res.failed} حالياً.`,
        ),
      });
    } else if (res.failed > 0) {
      addToast({
        type: "warning",
        message: tr(
          "Live market feed temporarily unavailable — using cached/saved prices.",
          "خدمة الأسعار غير متاحة مؤقتاً — يتم عرض آخر أسعار محفوظة.",
        ),
      });
    }
  };

  // Evaluate all user holdings (with optional EGX trading fees factored into net P/L)
  const { evaluatedHoldings, totals, groupTotals } = useMemo(() => {
    const includeEgxFees = profile.includeEgxFees !== false;
    const egxFeeRate = profile.egxFeeRatePct ?? DEFAULT_EGX_FEE_RATE_PCT;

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
      const isEgx = h.assetClass === "egx_stock";
      const egxNet =
        isEgx
          ? calculateEgxNetMetrics({
              quantity: h.quantity,
              avgCost: h.avgCost,
              livePrice: live.price,
              feeRatePct: egxFeeRate,
              includeFees: includeEgxFees,
            })
          : null;

      const valueNative = isFixed
        ? h.fixedIncome?.principal ?? h.avgCost
        : h.quantity * live.price;
      const costNative = isFixed
        ? h.fixedIncome?.principal ?? h.avgCost
        : h.quantity * h.avgCost;
      const pnlNative = egxNet?.feesApplied ? egxNet.netPnl : valueNative - costNative;
      const pnlPct = egxNet?.feesApplied
        ? egxNet.netPnlPct
        : costNative > 0
          ? (pnlNative / costNative) * 100
          : 0;
      const valueDisplay = convertToDisplayCurrency(valueNative, h.currency);
      const costDisplay = convertToDisplayCurrency(costNative, h.currency);
      const pnlDisplay = convertToDisplayCurrency(pnlNative, h.currency);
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
        feesApplied: Boolean(egxNet?.feesApplied),
        breakEvenPrice: egxNet?.feesApplied ? egxNet.effectiveBreakEvenPerShare : undefined,
        valueDisplay,
        costDisplay,
        pnlDisplay,
        todayChangeDisplay,
      };
    });

    const totalValue = prelim.reduce((s, x) => s + x.valueDisplay, 0);
    const totalCost = prelim.reduce((s, x) => s + x.costDisplay, 0);
    const totalUnrealized = prelim.reduce((s, x) => s + x.pnlDisplay, 0);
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
        candles: p.live.candles,
        isLive: p.live.isLive,
        valueNative: p.valueNative,
        costNative: p.costNative,
        pnlNative: p.pnlNative,
        pnlPct: p.pnlPct,
        feesApplied: p.feesApplied,
        breakEvenPrice: p.breakEvenPrice,
        valueDisplay: p.valueDisplay,
        costDisplay: p.costDisplay,
        pnlDisplay: p.pnlDisplay,
        todayChangeDisplay: p.todayChangeDisplay,
        weightPct,
        marketAnalysis,
        cdAnalysis,
      };
    });

    const summarize = (items: EvaluatedHolding[]) => {
      const value = items.reduce((s, e) => s + e.valueDisplay, 0);
      const cost = items.reduce((s, e) => s + e.costDisplay, 0);
      const pnl = items.reduce((s, e) => s + e.pnlDisplay, 0);
      const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
      const pctOfTotal = totalValue > 0 ? (value / totalValue) * 100 : 0;
      return { count: items.length, value, cost, pnl, pnlPct, pctOfTotal };
    };

    const stocksItems = evaluated.filter(
      (e) => e.holding.assetClass === "egx_stock" || e.holding.assetClass === "global_stock",
    );
    const goldItems = evaluated.filter((e) => e.holding.assetClass === "gold");
    const otherItems = evaluated.filter(
      (e) => e.holding.assetClass === "fixed_income" || e.holding.assetClass === "crypto",
    );
    const totalGoldGrams = goldItems
      .filter((e) => e.holding.goldSubtype !== "gold_fund")
      .reduce((s, e) => s + e.holding.quantity, 0);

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
        anyEgxFeesApplied: evaluated.some((e) => e.feesApplied),
      },
      groupTotals: {
        stocks: summarize(stocksItems),
        gold: { ...summarize(goldItems), totalGrams: Number(totalGoldGrams.toFixed(2)) },
        other: summarize(otherItems),
      },
    };
  }, [
    holdings,
    quotes,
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
        candles: live.candles,
        isLive: live.isLive,
        analysis,
        hitTargetEntry,
      };
    });
  }, [watchlist, quotes, goldFx, profile.riskProfile, getLiveAssetPriceAndCandles]);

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

  const filteredHoldings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return evaluatedHoldings.filter((eh) => {
      const cls = eh.holding.assetClass;
      if (groupFilter === "stocks" && cls !== "egx_stock" && cls !== "global_stock") {
        return false;
      }
      if (groupFilter === "gold" && cls !== "gold") {
        return false;
      }
      if (groupFilter === "other" && cls !== "fixed_income" && cls !== "crypto") {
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
  }, [evaluatedHoldings, groupFilter, searchText]);

  const separatedSections = useMemo(() => {
    const stocks = filteredHoldings.filter(
      (e) => e.holding.assetClass === "egx_stock" || e.holding.assetClass === "global_stock",
    );
    const gold = filteredHoldings.filter((e) => e.holding.assetClass === "gold");
    const other = filteredHoldings.filter(
      (e) => e.holding.assetClass === "fixed_income" || e.holding.assetClass === "crypto",
    );
    return { stocks, gold, other };
  }, [filteredHoldings]);

  const equityChartInputs = useMemo(
    () =>
      evaluatedHoldings.map((eh) => ({
        id: eh.holding.id,
        assetClass: eh.holding.assetClass,
        quantity: eh.holding.quantity,
        currency: eh.holding.currency,
        currentPrice: eh.livePrice,
        candles: eh.candles,
      })),
    [evaluatedHoldings],
  );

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
        <div className="max-w-2xl mx-auto py-2">
          <Card className="p-5 sm:p-6 space-y-5">
            <div className="space-y-1.5">
              <SectionTitle>{tr("Portfolio", "المحفظة الاستثمارية")}</SectionTitle>
              <h2 className="text-xl font-bold text-ink tracking-tight">
                {tr("Track your stocks, gold & certificates", "تابع الأسهم والذهب والشهادات")}
              </h2>
              <p className="text-sm text-muted leading-relaxed">
                {tr(
                  "Add your assets to track live values, total profit/loss, and gold prices in one clean place.",
                  "أضف أصولك لمتابعة القيمة المباشرة والربح والخسارة وأسعار الذهب في مكان واحد واضح.",
                )}
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-muted">
                {tr("Risk profile", "مستوى المخاطرة")}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(Object.keys(RISK_PROFILE_PRESETS) as RiskProfile[]).map((rk) => {
                  const preset = RISK_PROFILE_PRESETS[rk];
                  const active = profile.riskProfile === rk;
                  return (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => applyRiskProfilePreset(rk)}
                      className={cn(
                        "p-3.5 rounded-card border text-start transition-colors min-h-[68px]",
                        active
                          ? "bg-accent text-on-accent border-accent"
                          : "bg-bg border-border text-ink hover:border-accent/50",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{riskLabel(rk)}</span>
                        <span className={cn("text-xs tabular-nums ltr-nums", active ? "text-on-accent/80" : "text-muted")}>
                          {preset.maxSingleAssetPct}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
              <div className="inline-flex p-0.5 rounded-xl bg-bg border border-border" dir="ltr">
                {(["EGP", "USD"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateProfile({ displayCurrency: c })}
                    className={cn(
                      "px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors",
                      profile.displayCurrency === c
                        ? "bg-accent text-on-accent"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <Button
                  type="button"
                  onClick={() => {
                    setAddModalMode("holding");
                    setAddModalOpen(true);
                  }}
                  icon={<Plus size={16} />}
                  className="flex-1 sm:flex-none"
                >
                  {tr("Add Asset", "إضافة أصل")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setAddModalMode("watchlist");
                    setAddModalOpen(true);
                  }}
                  icon={<Eye size={15} />}
                  className="flex-1 sm:flex-none"
                >
                  {tr("Watchlist", "للمراقبة")}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        <>
          {/* UNIFIED PORTFOLIO HERO CARD (Total Value + Profit/Loss + Chart) */}
          <Card className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-[13px] font-medium text-muted">
                  {tr("Portfolio Value", "إجمالي المحفظة")}
                </p>
                <MoneyValue
                  amount={totals.totalValue}
                  currency={dispCur}
                  size="hero"
                  privacyMode={privacyMode}
                  className="text-ink"
                />
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm pt-0.5">
                  <span
                    className={cn(
                      "font-semibold tabular-nums ltr-nums",
                      totals.totalUnrealized >= 0 ? "text-up" : "text-down",
                      blur,
                    )}
                  >
                    {totals.totalUnrealized >= 0 ? "+" : "-"}
                    {formatCurrency(Math.abs(totals.totalUnrealized), dispCur)} (
                    {totals.totalUnrealizedPct >= 0 ? "+" : ""}
                    {totals.totalUnrealizedPct.toFixed(2)}%)
                  </span>
                  <span className="text-border" aria-hidden="true">·</span>
                  <span
                    className={cn(
                      "text-xs tabular-nums ltr-nums",
                      totals.totalTodayChange >= 0 ? "text-up" : "text-down",
                      blur,
                    )}
                  >
                    {tr("Today", "اليوم")}{" "}
                    {totals.totalTodayChange >= 0 ? "+" : "-"}
                    {formatCurrency(Math.abs(totals.totalTodayChange), dispCur)}
                  </span>
                </div>
              </div>

              {/* Clean Compact Action Controls */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex p-0.5 rounded-xl bg-bg border border-border" dir="ltr">
                  {(["EGP", "USD"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => updateProfile({ displayCurrency: c })}
                      className={cn(
                        "px-2.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors",
                        dispCur === c
                          ? "bg-accent text-on-accent"
                          : "text-muted hover:text-ink",
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  disabled={isRefreshing}
                  aria-label={tr("Refresh prices", "تحديث الأسعار")}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-bg border border-border text-muted hover:text-ink hover:border-accent/50 flex items-center justify-center transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={16} className={cn(isRefreshing && "animate-spin")} />
                </button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setAddModalMode(tab === "watchlist" ? "watchlist" : "holding");
                    setAddModalOpen(true);
                  }}
                  icon={<Plus size={16} />}
                >
                  {tr("Add Asset", "إضافة أصل")}
                </Button>
              </div>
            </div>

            {/* Embedded Portfolio Chart */}
            {equityChartInputs.length > 0 && (
              <div className="pt-3 border-t border-border">
                <PortfolioEquityChart
                  holdings={equityChartInputs}
                  displayCurrency={dispCur}
                  convertToDisplayCurrency={convertToDisplayCurrency}
                  goldCandles24k={goldFx?.candles24kEgp}
                  egx30Candles={egx30Candles}
                  onRequestEgx30={() => void fetchEgx30Benchmark()}
                  privacyMode={privacyMode}
                  embedded
                />
              </div>
            )}
          </Card>

          {/* CLEAN 4-TAB SEGMENTED BAR */}
          <div className="segmented-bar grid grid-cols-4 gap-1">
            {(
              [
                { id: "holdings", label: tr("Holdings", "الأصول") },
                { id: "gold", label: tr("Gold", "الذهب") },
                { id: "watchlist", label: tr("Watchlist", "المراقبة") },
                { id: "analytics", label: tr("Analytics", "التحليلات") },
              ] as Array<{ id: SubTab; label: string }>
            ).map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setTab(tabItem.id)}
                className={cn(
                  "segmented-tab px-2",
                  tab === tabItem.id ? "segmented-tab-active" : "segmented-tab-idle",
                )}
              >
                <span className="truncate">{tabItem.label}</span>
              </button>
            ))}
          </div>

          {/* TAB 1: CLEAN HOLDINGS LIST */}
          {tab === "holdings" && (
            <div className="space-y-3">
              {/* Filter chips + quick search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {(Number(groupTotals.stocks.count > 0) +
                  Number(groupTotals.gold.count > 0) +
                  Number(groupTotals.other.count > 0)) > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
                    {(
                      [
                        { id: "all" as const, label: tr("All", "الكل"), show: true },
                        { id: "stocks" as const, label: tr("Stocks", "الأسهم"), show: groupTotals.stocks.count > 0 },
                        { id: "gold" as const, label: tr("Gold", "الذهب"), show: groupTotals.gold.count > 0 },
                        { id: "other" as const, label: tr("Other", "أخرى"), show: groupTotals.other.count > 0 },
                      ]
                    )
                      .filter((item) => item.show)
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setGroupFilter(item.id)}
                          className={groupFilter === item.id ? "chip-active" : "chip-idle"}
                        >
                          {item.label}
                        </button>
                      ))}
                  </div>
                )}

                {holdings.length > 4 && (
                  <div className="relative w-full sm:w-56 ms-auto">
                    <Search
                      size={14}
                      className="absolute start-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder={tr("Search assets...", "بحث في الأصول...")}
                      className="input-base ps-9 py-2 text-xs"
                    />
                  </div>
                )}
              </div>

              {filteredHoldings.length === 0 ? (
                <Card className="p-8 text-center space-y-3">
                  <p className="text-sm text-muted">
                    {holdings.length === 0
                      ? tr("No assets added yet.", "لم تُضف أي أصول بعد.")
                      : tr("No assets match this filter.", "لا توجد أصول تطابق البحث.")}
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
                      {tr("Add Asset", "إضافة أصل")}
                    </Button>
                  )}
                </Card>
              ) : (
                <div className="space-y-4">
                  {(
                    [
                      { key: "stocks", title: tr("Stocks", "الأسهم"), items: separatedSections.stocks, subtotal: groupTotals.stocks },
                      { key: "gold", title: tr("Gold", "الذهب"), items: separatedSections.gold, subtotal: groupTotals.gold },
                      { key: "other", title: tr("Certificates & Crypto", "الشهادات والكريبتو"), items: separatedSections.other, subtotal: groupTotals.other },
                    ] as const
                  )
                    .filter((sec) => sec.items.length > 0)
                    .map((sec) => (
                      <div key={sec.key} className="space-y-2">
                        <SectionTitle
                          action={
                            <span className={cn("text-xs font-semibold text-ink tabular-nums ltr-nums", blur)}>
                              {formatCurrency(sec.subtotal.value, dispCur)}
                            </span>
                          }
                        >
                          {sec.title}
                        </SectionTitle>

                        <div className="space-y-2">
                          {sec.items.map((eh) => {
                            const { holding } = eh;
                            const isFixed = holding.assetClass === "fixed_income";
                            const qtyText = isFixed
                              ? `${holding.fixedIncome?.annualYieldPct ?? 0}% APY`
                              : holding.assetClass === "gold" && holding.goldSubtype !== "gold_fund"
                                ? `${holding.quantity.toLocaleString()}${isRtl ? " جم" : "g"}`
                                : `${holding.quantity.toLocaleString()} ${tr("sh", "سهم")}`;

                            return (
                              <button
                                key={holding.id}
                                type="button"
                                onClick={() => setSelectedHoldingId(holding.id)}
                                className="w-full text-start rounded-card bg-card border border-border hover:border-accent/50 px-4 py-3.5 transition-colors flex items-center justify-between gap-3 min-h-[68px]"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold text-ink truncate">
                                    {holding.name}
                                  </p>
                                  <p className="text-xs text-muted mt-0.5 truncate">
                                    <span className="ltr-nums">{holding.symbol}</span>
                                    {" · "}
                                    <span className="ltr-nums">{qtyText}</span>
                                    {!isFixed && (
                                      <>
                                        {" · "}
                                        <span className={cn("ltr-nums tabular-nums", blur)}>
                                          {formatCurrency(eh.livePrice, holding.currency)}
                                        </span>
                                      </>
                                    )}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <div className="text-end tabular-nums">
                                    <p className={cn("text-sm font-bold text-ink ltr-nums", blur)}>
                                      {formatCurrency(eh.valueNative, holding.currency)}
                                    </p>
                                    {isFixed && eh.cdAnalysis ? (
                                      <p className={cn("text-xs font-semibold text-up ltr-nums mt-0.5", blur)}>
                                        +{formatCurrency(eh.cdAnalysis.accruedInterestToDate, holding.currency)}
                                      </p>
                                    ) : (
                                      <p
                                        className={cn(
                                          "text-xs font-semibold ltr-nums mt-0.5",
                                          eh.pnlNative >= 0 ? "text-up" : "text-down",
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
                                  <ChevronRight
                                    size={16}
                                    className={cn("text-muted flex-shrink-0", isRtl && "rotate-180")}
                                  />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LIVE GOLD PRICES (DEDICATED TAB) */}
          {tab === "gold" && (
            <div className="space-y-3">
              {goldFx ? (
                <>
                  <Card className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <SectionTitle>{tr("Egypt Gold Prices", "أسعار الذهب في مصر")}</SectionTitle>
                      <span className="text-xs text-muted tabular-nums ltr-nums">
                        USD {goldFx.usdEgp.toFixed(2)} · Oz ${goldFx.goldOunceUsd.toFixed(0)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {[
                        { label: tr("24K / g", "عيار 24 / جرام"), price: goldFx.gold24kEgp },
                        { label: tr("21K / g", "عيار 21 / جرام"), price: goldFx.gold21kEgp },
                        { label: tr("18K / g", "عيار 18 / جرام"), price: goldFx.gold18kEgp },
                      ].map((k) => (
                        <div key={k.label} className="p-3.5 rounded-xl bg-bg border border-border">
                          <p className="text-xs text-muted">{k.label}</p>
                          <p className="text-lg font-bold text-ink tabular-nums ltr-nums mt-1">
                            {formatCurrency(
                              Math.round(k.price * (1 + profile.goldLocalPremiumPct / 100)),
                              "EGP",
                            )}
                          </p>
                        </div>
                      ))}
                    </div>
                  </Card>

                  {goldFx.egyptMarket && (
                    <EgyptGoldBreakdownCard
                      egyptMarket={goldFx.egyptMarket}
                      goldSubtype="gold_21k"
                      quantity={groupTotals.gold.totalGrams > 0 ? groupTotals.gold.totalGrams : 1}
                      isRefreshing={isRefreshing}
                      onRefresh={handleManualRefresh}
                    />
                  )}
                </>
              ) : (
                <Card className="p-8 text-center space-y-3">
                  <p className="text-sm text-muted">
                    {tr("Tap Refresh to load live Egypt gold prices.", "اضغط تحديث لعرض أسعار الذهب المباشرة.")}
                  </p>
                  <Button type="button" size="sm" onClick={handleManualRefresh} disabled={isRefreshing}>
                    <RefreshCw size={14} className={cn(isRefreshing && "animate-spin")} />
                    {tr("Refresh Prices", "تحديث الأسعار")}
                  </Button>
                </Card>
              )}
            </div>
          )}

          {/* TAB 3: CLEAN WATCHLIST */}
          {tab === "watchlist" && (
            <div className="space-y-3">
              {evaluatedWatchlist.length === 0 ? (
                <Card className="p-8 text-center space-y-3">
                  <p className="text-sm text-muted">
                    {tr(
                      "Watchlist is empty. Add assets you want to monitor.",
                      "قائمة المراقبة فارغة. أضف الأصول التي تتابعها.",
                    )}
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
                    {tr("Add to Watchlist", "أضف للمراقبة")}
                  </Button>
                </Card>
              ) : (
                <div className="space-y-2">
                  {evaluatedWatchlist.map((ew) => {
                    const { item, analysis } = ew;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedWatchId(item.id)}
                        className="w-full text-start rounded-card bg-card border border-border hover:border-accent/50 px-4 py-3.5 transition-colors flex items-center justify-between gap-3 min-h-[68px]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-ink truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-muted mt-0.5 truncate">
                            <span className="ltr-nums">{item.symbol}</span>
                            {" · "}
                            {item.targetBuyPrice
                              ? `${tr("Target", "المستهدف")} ${formatCurrency(item.targetBuyPrice, item.currency)}`
                              : `${tr("Buy zone", "منطقة الشراء")} ${analysis.buyZone[0]}–${analysis.buyZone[1]}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <div className="text-end tabular-nums">
                            <p className="text-sm font-bold text-ink ltr-nums">
                              {formatCurrency(ew.livePrice, item.currency)}
                            </p>
                            <p
                              className={cn(
                                "text-xs font-semibold ltr-nums mt-0.5",
                                ew.changePercent >= 0 ? "text-up" : "text-down",
                              )}
                            >
                              {ew.changePercent >= 0 ? "+" : ""}
                              {ew.changePercent.toFixed(2)}%
                            </p>
                          </div>
                          <ChevronRight
                            size={16}
                            className={cn("text-muted flex-shrink-0", isRtl && "rotate-180")}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ANALYTICS, SIGNALS & PROFILE SETTINGS */}
          {tab === "analytics" && (
            <div className="space-y-4">
              {/* Signals moved cleanly into Analytics */}
              {radarAlerts.length > 0 && (
                <div className="space-y-2">
                  <SectionTitle>{tr("Active Signals", "الإشارات النشطة")}</SectionTitle>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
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
                        className="rounded-card bg-card border border-border hover:border-accent/50 p-3.5 text-start flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-bold text-ink ltr-nums">{alert.symbol}</span>
                            <span className="text-muted">·</span>
                            <span className="font-semibold text-accent">{alert.badge}</span>
                          </div>
                          <p className="text-xs text-muted line-clamp-1">{alert.reason}</p>
                        </div>
                        <ChevronRight size={15} className={cn("text-muted flex-shrink-0", isRtl && "rotate-180")} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Allocation & Rebalancing Card */}
                <Card className="lg:col-span-7 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                      <Scale size={15} className="text-accent" />
                      {tr("Allocation & Rebalancing", "توزيع الأصول وإعادة التوازن")}
                    </h3>
                    <span className="text-xs text-muted">
                      {isRtl ? egxMarketStatus.labelAr : egxMarketStatus.label}
                    </span>
                  </div>

                  {totals.totalValue > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                      <div className="sm:col-span-5 h-[180px]" dir="ltr">
                        <ResponsiveContainer width="100%" height={180}>
                          <PieChart>
                            <Pie
                              data={allocationRows.filter((r) => r.currentVal > 0)}
                              dataKey="currentVal"
                              nameKey="meta.shortLabel"
                              innerRadius={50}
                              outerRadius={74}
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
                                backgroundColor: "#141B29",
                                border: "1px solid #232C3F",
                                borderRadius: "12px",
                                fontSize: "12px",
                                color: "#F1F5F9",
                              }}
                              formatter={(val: number, _name, item) => [
                                formatCurrency(val, dispCur),
                                (item?.payload as { assetClass?: InvestmentAssetClass })?.assetClass
                                  ? assetClassLabel((item.payload as { assetClass: InvestmentAssetClass }).assetClass)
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
                            <div key={row.assetClass} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs gap-2">
                                <span className="text-ink font-medium truncate">
                                  {assetClassLabel(row.assetClass)}
                                </span>
                                <span className="tabular-nums whitespace-nowrap ltr-nums">
                                  <strong className="text-ink">{row.actualPct.toFixed(1)}%</strong>{" "}
                                  <span className="text-muted">/ {row.targetPct}%</span>
                                </span>
                              </div>
                              <Progress value={row.actualPct} />
                              {Math.abs(diffPct) >= 3 && (
                                <p className={cn("text-xs", blur, diffPct > 0 ? "text-down" : "text-up")}>
                                  {diffPct > 0
                                    ? tr(
                                        `+${diffPct.toFixed(1)}% over target`,
                                        `+${diffPct.toFixed(1)}% فوق المستهدف`,
                                      )
                                    : tr(
                                        `-${Math.abs(diffPct).toFixed(1)}% under target`,
                                        `-${Math.abs(diffPct).toFixed(1)}% تحت المستهدف`,
                                      )}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted py-6 text-center">
                      {tr("Add a holding to view allocation.", "أضف أصلاً لعرض التوزيع.")}
                    </p>
                  )}

                  {evaluatedHoldings.length > 0 && (
                    <div className="pt-3 border-t border-border space-y-2">
                      <h4 className="text-xs font-semibold text-ink flex items-center gap-1.5">
                        <Shield size={14} className="text-up" />
                        {tr(
                          `Concentration Limit (Max ${profile.maxSingleAssetPct}%)`,
                          `حد التركز للأصل الواحد (${profile.maxSingleAssetPct}%)`,
                        )}
                      </h4>
                      {evaluatedHoldings.filter((e) => e.weightPct > profile.maxSingleAssetPct)
                        .length === 0 ? (
                        <p className="text-xs text-up">
                          {tr("All holdings are within your risk limit.", "جميع الأصول ضمن الحد الآمن.")}
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {evaluatedHoldings
                            .filter((e) => e.weightPct > profile.maxSingleAssetPct)
                            .map((e) => (
                              <div
                                key={e.holding.id}
                                className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-bg border border-down/30"
                              >
                                <span className="text-ink flex items-center gap-1.5">
                                  <AlertTriangle size={13} className="text-down flex-shrink-0" />
                                  {e.holding.name}
                                </span>
                                <span className="font-bold text-down tabular-nums ltr-nums">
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
                  <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                    <Sliders size={15} className="text-accent" />
                    {tr("Profile & Rules", "إعدادات المحفظة")}
                  </h3>

                  {/* Risk Profile Switcher */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["conservative", "balanced", "aggressive"] as RiskProfile[]).map((rk) => (
                      <button
                        key={rk}
                        type="button"
                        onClick={() => {
                          applyRiskProfilePreset(rk);
                          addToast({
                            type: "info",
                            message: tr(
                              `Risk profile set to ${RISK_PROFILE_PRESETS[rk].label}.`,
                              `تم ضبط المخاطرة على (${riskLabel(rk)}).`,
                            ),
                          });
                        }}
                        className={cn(
                          "min-h-[40px] px-2 rounded-xl text-xs font-semibold border transition-colors",
                          profile.riskProfile === rk
                            ? "bg-accent text-on-accent border-accent"
                            : "bg-bg text-muted border-border hover:text-ink",
                        )}
                      >
                        {riskLabel(rk)}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label={tr("Max Weight (%)", "أقصى وزن (%)")}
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
                      label={tr("Inflation (%)", "التضخم (%)")}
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
                      label={tr("Gold Spread (%)", "هامش الذهب (%)")}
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
                      label={tr("Horizon (Yrs)", "المدة (سنوات)")}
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

                  {/* EGX Fees Toggle */}
                  <div className="p-3 rounded-xl bg-bg border border-border space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink">
                        {tr("EGX Trading Fees", "عمولات البورصة المصرية")}
                      </p>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={profile.includeEgxFees !== false}
                        onClick={() =>
                          updateProfile({
                            includeEgxFees: !(profile.includeEgxFees !== false),
                          })
                        }
                        className={cn(
                          "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                          profile.includeEgxFees !== false ? "bg-accent" : "bg-border",
                        )}
                      >
                        <span
                          className={cn(
                            "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-ink transition-transform",
                            profile.includeEgxFees !== false && "translate-x-5",
                          )}
                        />
                      </button>
                    </div>
                    {profile.includeEgxFees !== false && (
                      <Input
                        label={tr("Fee Rate per Side (%)", "العمولة لكل عملية (%)")}
                        type="number"
                        step="0.05"
                        min="0"
                        max="3"
                        value={String(profile.egxFeeRatePct ?? DEFAULT_EGX_FEE_RATE_PCT)}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 0 && v <= 3) {
                            updateProfile({ egxFeeRatePct: v });
                          }
                        }}
                      />
                    )}
                  </div>

                  {/* Price Alerts Toggle */}
                  <div className="p-3 rounded-xl bg-bg border border-border space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink flex items-center gap-1.5">
                        <Bell size={13} className="text-accent" />
                        {tr("Price & CD Alerts", "تنبيهات الأسعار والشهادات")}
                      </p>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={profile.alertsEnabled !== false}
                        onClick={() =>
                          updateProfile({
                            alertsEnabled: !(profile.alertsEnabled !== false),
                          })
                        }
                        className={cn(
                          "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                          profile.alertsEnabled !== false ? "bg-accent" : "bg-border",
                        )}
                      >
                        <span
                          className={cn(
                            "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-ink transition-transform",
                            profile.alertsEnabled !== false && "translate-x-5",
                          )}
                        />
                      </button>
                    </div>
                    {profile.alertsEnabled !== false && (
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          label={tr("21K Alert ≤", "عيار 21 أقل من")}
                          type="number"
                          step="10"
                          min="0"
                          placeholder="5800"
                          value={profile.gold21kAlertBelow ? String(profile.gold21kAlertBelow) : ""}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            updateProfile({
                              gold21kAlertBelow: Number.isFinite(v) && v > 0 ? v : undefined,
                            });
                          }}
                        />
                        <Input
                          label={tr("21K Alert ≥", "عيار 21 أعلى من")}
                          type="number"
                          step="10"
                          min="0"
                          placeholder="6200"
                          value={profile.gold21kAlertAbove ? String(profile.gold21kAlertAbove) : ""}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            updateProfile({
                              gold21kAlertAbove: Number.isFinite(v) && v > 0 ? v : undefined,
                            });
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
                    <span className="text-xs text-muted flex items-center gap-1.5">
                      <Landmark size={13} /> {tr("Separate from expenses", "منفصل عن المصروفات")}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      onClick={() => setConfirmReset(true)}
                    >
                      <RotateCcw size={13} />
                      {tr("Clear", "مسح")}
                    </Button>
                  </div>
                </Card>
              </div>
            </div>
          )}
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
        title={tr("Clear Investment Portfolio?", "مسح محفظة الاستثمارات؟")}
        message={tr(
          "This will remove all holdings and watchlist items from your Investment Profile. Your daily expense accounts and budgets will NOT be affected.",
          "سيتم مسح جميع الأصول وقائمة المراقبة من ملف الاستثمار. لن تتأثر حساباتك وميزانياتك اليومية.",
        )}
        confirmLabel={tr("Clear Portfolio", "مسح المحفظة")}
        variant="danger"
        onConfirm={() => {
          resetPortfolio();
          setConfirmReset(false);
          addToast({ type: "info", message: tr("Investment portfolio cleared.", "تم مسح محفظة الاستثمارات.") });
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
}
