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
  TrendingUp,
  Bell,
  Clock,
  Layers,
} from "lucide-react";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/FormFields";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { MoneyValue } from "../ui/MoneyValue";
import { AddInvestmentModal } from "./AddInvestmentModal";
import { AssetDecisionModal } from "./AssetDecisionModal";
import { Sparkline } from "./Sparkline";
import { PortfolioEquityChart } from "./PortfolioEquityChart";
import { useShallow } from "zustand/react/shallow";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import { Skeleton } from "../ui/Skeleton";
import { VERDICT_META } from "../../lib/taVerdictMeta";
import {
  useBatchAnalysis,
  type BatchAnalysisJob,
} from "../../lib/taWorkerClient";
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

type SubTab = "holdings" | "watchlist" | "analytics";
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
  analysis: AssetDecisionAnalysis | null;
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
  } = useInvestmentsStore(
    useShallow((s) => ({
      profile: s.profile,
      holdings: s.holdings,
      watchlist: s.watchlist,
      quotes: s.quotes,
      goldFx: s.goldFx,
      egx30Candles: s.egx30Candles,
      isRefreshing: s.isRefreshing,
      lastRefreshAt: s.lastRefreshAt,
      updateProfile: s.updateProfile,
      applyRiskProfilePreset: s.applyRiskProfilePreset,
      refreshAllMarketData: s.refreshAllMarketData,
      fetchEgx30Benchmark: s.fetchEgx30Benchmark,
      getLiveAssetPriceAndCandles: s.getLiveAssetPriceAndCandles,
      convertToDisplayCurrency: s.convertToDisplayCurrency,
      resetPortfolio: s.resetPortfolio,
    })),
  );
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

  // Prepare raw holding & watchlist snapshots and dispatch batch TA to Web Worker
  const { prelimHoldings, holdingTotalValue, prelimWatchlist, analysisJobs } =
    useMemo(() => {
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
        const egxNet = isEgx
          ? calculateEgxNetMetrics({
              quantity: h.quantity,
              avgCost: h.avgCost,
              livePrice: live.price,
              feeRatePct: egxFeeRate,
              includeFees: includeEgxFees,
            })
          : null;

        const valueNative = isFixed
          ? (h.fixedIncome?.principal ?? h.avgCost)
          : h.quantity * live.price;
        const costNative = isFixed
          ? (h.fixedIncome?.principal ?? h.avgCost)
          : h.quantity * h.avgCost;
        const pnlNative = egxNet?.feesApplied
          ? egxNet.netPnl
          : valueNative - costNative;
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
          breakEvenPrice: egxNet?.feesApplied
            ? egxNet.effectiveBreakEvenPerShare
            : undefined,
          valueDisplay,
          costDisplay,
          pnlDisplay,
          todayChangeDisplay,
        };
      });

      const totalValue = prelim.reduce((s, x) => s + x.valueDisplay, 0);
      const jobs: BatchAnalysisJob[] = [];

      for (const p of prelim) {
        const weightPct =
          totalValue > 0 ? (p.valueDisplay / totalValue) * 100 : 0;
        if (p.holding.assetClass === "fixed_income" && p.holding.fixedIncome) {
          jobs.push({
            key: `h:${p.holding.id}`,
            kind: "fixed",
            fixedIncome: p.holding.fixedIncome,
            inflationRatePct: profile.inflationRatePct,
          });
        } else {
          jobs.push({
            key: `h:${p.holding.id}`,
            kind: "market",
            input: {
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
            },
          });
        }
      }

      const prelimW = watchlist.map((item) => {
        const live = getLiveAssetPriceAndCandles({
          assetClass: item.assetClass,
          symbol: item.symbol,
          currency: item.currency,
          goldSubtype: item.goldSubtype,
          goldProductId: item.goldProductId,
        });
        jobs.push({
          key: `w:${item.id}`,
          kind: "market",
          input: {
            candles: live.candles,
            currentPrice: live.price,
            fiftyTwoWeekHigh: live.fiftyTwoWeekHigh,
            fiftyTwoWeekLow: live.fiftyTwoWeekLow,
            riskProfile: profile.riskProfile,
            isOwned: false,
            targetBuyPrice: item.targetBuyPrice,
          },
        });
        return { item, live };
      });

      return {
        prelimHoldings: prelim,
        holdingTotalValue: totalValue,
        prelimWatchlist: prelimW,
        analysisJobs: jobs,
      };
    }, [
      holdings,
      watchlist,
      quotes,
      goldFx,
      profile,
      getLiveAssetPriceAndCandles,
      convertToDisplayCurrency,
    ]);

  const { data: analysisMap } = useBatchAnalysis(analysisJobs);

  // Evaluate all user holdings (attaching async worker TA results)
  const { evaluatedHoldings, totals, groupTotals } = useMemo(() => {
    const totalValue = holdingTotalValue;
    const totalCost = prelimHoldings.reduce((s, x) => s + x.costDisplay, 0);
    const totalUnrealized = prelimHoldings.reduce((s, x) => s + x.pnlDisplay, 0);
    const totalUnrealizedPct =
      totalCost > 0 ? (totalUnrealized / totalCost) * 100 : 0;
    const totalTodayChange = prelimHoldings.reduce(
      (s, x) => s + x.todayChangeDisplay,
      0,
    );
    const totalRealized = holdings.reduce(
      (s, h) => s + convertToDisplayCurrency(h.realizedPnl, h.currency),
      0,
    );
    const totalDividends = holdings.reduce(
      (s, h) => s + convertToDisplayCurrency(h.dividendsReceived, h.currency),
      0,
    );

    let monthlyPassiveDisplay = 0;

    const evaluated: EvaluatedHolding[] = prelimHoldings.map((p) => {
      const weightPct = totalValue > 0 ? (p.valueDisplay / totalValue) * 100 : 0;
      const computed = analysisMap[`h:${p.holding.id}`];
      let marketAnalysis: AssetDecisionAnalysis | null = null;
      let cdAnalysis: FixedIncomeAnalysis | null = null;

      if (p.holding.assetClass === "fixed_income" && p.holding.fixedIncome) {
        cdAnalysis =
          computed && "monthlyIncome" in computed
            ? (computed as FixedIncomeAnalysis)
            : null;
        if (cdAnalysis) {
          monthlyPassiveDisplay += convertToDisplayCurrency(
            cdAnalysis.monthlyIncome,
            p.holding.currency,
          );
        }
      } else {
        marketAnalysis =
          computed && "verdict" in computed
            ? (computed as AssetDecisionAnalysis)
            : null;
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
      (e) =>
        e.holding.assetClass === "egx_stock" ||
        e.holding.assetClass === "global_stock",
    );
    const goldItems = evaluated.filter((e) => e.holding.assetClass === "gold");
    const otherItems = evaluated.filter(
      (e) =>
        e.holding.assetClass === "fixed_income" ||
        e.holding.assetClass === "crypto",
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
        gold: {
          ...summarize(goldItems),
          totalGrams: Number(totalGoldGrams.toFixed(2)),
        },
        other: summarize(otherItems),
      },
    };
  }, [
    prelimHoldings,
    holdingTotalValue,
    holdings,
    analysisMap,
    convertToDisplayCurrency,
  ]);

  // Evaluate user's watchlist items (attaching async worker TA results)
  const evaluatedWatchlist: EvaluatedWatchlist[] = useMemo(() => {
    return prelimWatchlist.map(({ item, live }) => {
      const computed = analysisMap[`w:${item.id}`];
      const analysis =
        computed && "verdict" in computed
          ? (computed as AssetDecisionAnalysis)
          : null;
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
  }, [prelimWatchlist, analysisMap]);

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
        (ew.analysis &&
          (ew.analysis.verdict === "strong_buy" ||
            ew.analysis.verdict === "accumulate"))
      ) {
        alerts.push({
          id: `w-${ew.item.id}`,
          kind: "watchlist",
          targetId: ew.item.id,
          symbol: ew.item.symbol,
          name: ew.item.name,
          badge: ew.hitTargetEntry
            ? "Target Entry Hit"
            : (ew.analysis?.verdictLabel ?? "Analyzing"),
          badgeClass: ew.analysis
            ? VERDICT_META[ew.analysis.verdict].badgeClass
            : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
          reason:
            ew.analysis?.actionSummary ??
            tr("Reached your target entry price.", "وصل إلى سعر الشراء المستهدف."),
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
                          {riskLabel(rk)}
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
                  onClick={() => {
                    setAddModalMode("holding");
                    setAddModalOpen(true);
                  }}
                  icon={<Plus size={16} />}
                  className="min-h-[44px] flex-1 sm:flex-none"
                >
                  {tr("Add First Holding", "إضافة أول أصل")}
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
                  {tr("Add to Watchlist", "إضافة للمراقبة")}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        /* POPULATED PORTFOLIO WORKSPACE (STRICTLY USER'S OWN ASSETS) */
        <>
          {/* Clean Top Control Bar + EGX Market Session Status */}
          <div className="glass-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              {/* Live EGX Session Indicator (Quiet unboxed metadata) */}
              <div className="flex items-center gap-2 text-xs min-w-0 flex-wrap">
                <Clock
                  size={13}
                  className={egxMarketStatus.isOpen ? "text-emerald-400 flex-shrink-0" : "text-white/40 flex-shrink-0"}
                />
                <span
                  className={cn(
                    "font-semibold whitespace-nowrap",
                    egxMarketStatus.isOpen ? "text-emerald-400" : "text-white/75",
                  )}
                >
                  {isRtl ? egxMarketStatus.labelAr : egxMarketStatus.label}
                </span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-[11px] text-white/45">
                  {isRtl ? egxMarketStatus.detailAr : egxMarketStatus.detail}
                </span>
              </div>

              {goldFx &&
                Number.isFinite(goldFx.usdEgp) &&
                Number.isFinite(goldFx.gold21kEgp) && (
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
                {(["conservative", "balanced", "aggressive"] as RiskProfile[]).map(
                  (rk) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => {
                        applyRiskProfilePreset(rk);
                        addToast({
                          type: "info",
                          message: tr(
                            `Signals recalibrated for ${RISK_PROFILE_PRESETS[rk].label} risk profile.`,
                            `تمت معايرة الإشارات لمستوى المخاطرة (${riskLabel(rk)}).`,
                          ),
                        });
                      }}
                      className={cn(
                        "px-2.5 py-1 min-h-[32px] rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap",
                        profile.riskProfile === rk
                          ? "bg-blue-600 text-white"
                          : "text-white/50 hover:text-white",
                      )}
                    >
                      {riskLabel(rk)}
                    </button>
                  ),
                )}
              </div>

              {/* Currency Switch */}
              <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08]" dir="ltr">
                {(["EGP", "USD"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateProfile({ displayCurrency: c })}
                    className={cn(
                      "px-2.5 py-1 min-h-[32px] rounded-md text-[11px] font-mono font-semibold transition-colors",
                      dispCur === c
                        ? "bg-white/[0.14] text-white"
                        : "text-white/50 hover:text-white",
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
                onClick={handleManualRefresh}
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
                onClick={() => {
                  setAddModalMode(tab === "watchlist" ? "watchlist" : "holding");
                  setAddModalOpen(true);
                }}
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
                <span>{tr(`${holdings.length} assets`, `${holdings.length} أصل`)}</span>
                <span aria-hidden="true">·</span>
                <span>{tr(`${watchlist.length} watched`, `${watchlist.length} للمراقبة`)}</span>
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
                        {tr("Stocks", "أسهم")} <span className="font-mono ltr-nums">{groupTotals.stocks.pctOfTotal.toFixed(0)}%</span>
                      </span>
                    )}
                    {groupTotals.gold.count > 0 && (
                      <span className="text-amber-300/85">
                        {tr("Gold", "ذهب")} <span className="font-mono ltr-nums">{groupTotals.gold.pctOfTotal.toFixed(0)}%</span>
                      </span>
                    )}
                    {groupTotals.other.count > 0 && (
                      <span className="text-emerald-300/85">
                        {tr("Other", "أخرى")} <span className="font-mono ltr-nums">{groupTotals.other.pctOfTotal.toFixed(0)}%</span>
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
                    totals.totalUnrealizedPct >= 0
                      ? "text-emerald-400/90"
                      : "text-rose-400/90",
                  )}
                >
                  {totals.totalUnrealizedPct >= 0 ? "+" : ""}
                  {totals.totalUnrealizedPct.toFixed(2)}%
                </span>
                {totals.anyEgxFeesApplied && (
                  <span className="text-white/45">
                    · {tr("incl. EGX fees", "بعد عمولة البورصة")}
                  </span>
                )}
              </p>
            </Card>

            <Card padding="sm" className="!p-4 min-w-0 space-y-2">
              <p className="text-xs font-medium text-white/50">
                {tr("Today's Move", "تغيّر اليوم")}
              </p>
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

          {/* Combined Portfolio Equity Curve (1M/3M/6M/1Y + Gold/EGX30 benchmark compare) */}
          {equityChartInputs.length > 0 && (
            <PortfolioEquityChart
              holdings={equityChartInputs}
              displayCurrency={dispCur}
              convertToDisplayCurrency={convertToDisplayCurrency}
              goldCandles24k={goldFx?.candles24kEgp}
              egx30Candles={egx30Candles}
              onRequestEgx30={() => void fetchEgx30Benchmark()}
              privacyMode={privacyMode}
            />
          )}

          {/* Your Action Radar (STRICTLY triggers on the user's own added assets) */}
          {radarAlerts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-1">
                <h3 className="text-xs font-semibold text-white/70">
                  {tr("Active Decision Signals on Your Assets", "إشارات فنية نشطة على أصولك")}
                </h3>
                <span className="text-[11px] text-white/40">
                  {tr("Tap any card for full technical breakdown", "اضغط على أي بطاقة للتحليل التفصيلي")}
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
                    className="glass-card-hover p-3 text-start flex items-start justify-between gap-2.5 min-h-[68px]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-white font-mono ltr-nums">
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
                    <ChevronRight size={15} className={cn("text-white/30 flex-shrink-0 mt-1", isRtl && "rotate-180")} />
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
                  { id: "holdings", label: tr(`My Holdings (${holdings.length})`, `محفظتي (${holdings.length})`) },
                  { id: "watchlist", label: tr(`Watchlist (${watchlist.length})`, `قائمة المراقبة (${watchlist.length})`) },
                  { id: "analytics", label: tr("Analytics & Profile", "التحليلات والإعدادات") },
                ] as Array<{ id: SubTab; label: string }>
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setTab(tabItem.id)}
                  className={cn(
                    "px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors",
                    tab === tabItem.id
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-white/55 hover:text-white",
                  )}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>

            {tab === "holdings" && holdings.length > 0 && (
              <div className="relative w-full sm:w-56">
                <Search
                  size={14}
                  className="absolute start-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={tr("Filter my holdings...", "ابحث في محفظتي...")}
                  className="input-base ps-8 py-1.5 min-h-[38px] text-xs"
                />
              </div>
            )}
          </div>

          {/* TAB 1: MY HOLDINGS — SEPARATED STOCKS & GOLD + COMBINED SUMMARY */}
          {tab === "holdings" && (
            <div className="space-y-4">
              {/* Segmented group filter: Combined Separated | Stocks | Gold | CDs & Crypto */}
              {(Number(groupTotals.stocks.count > 0) +
                Number(groupTotals.gold.count > 0) +
                Number(groupTotals.other.count > 0)) > 1 && (
                <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                  {(
                    [
                      {
                        id: "all" as const,
                        label: tr(`All Separated (${holdings.length})`, `الكل مفصول (${holdings.length})`),
                        show: true,
                      },
                      {
                        id: "stocks" as const,
                        label: tr(`Stocks (${groupTotals.stocks.count})`, `الأسهم (${groupTotals.stocks.count})`),
                        show: groupTotals.stocks.count > 0,
                      },
                      {
                        id: "gold" as const,
                        label: tr(`Gold (${groupTotals.gold.count})`, `الذهب (${groupTotals.gold.count})`),
                        show: groupTotals.gold.count > 0,
                      },
                      {
                        id: "other" as const,
                        label: tr(`CDs & Crypto (${groupTotals.other.count})`, `الشهادات والكريبتو (${groupTotals.other.count})`),
                        show: groupTotals.other.count > 0,
                      },
                    ]
                  )
                    .filter((item) => item.show)
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setGroupFilter(item.id)}
                        className={cn(
                          "px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-medium whitespace-nowrap transition-colors",
                          groupFilter === item.id
                            ? "bg-white/[0.12] text-white font-semibold"
                            : "text-white/55 hover:text-white",
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                </div>
              )}

              {filteredHoldings.length === 0 ? (
                <Card className="p-8 text-center space-y-3">
                  <p className="text-sm text-white/60">
                    {holdings.length === 0
                      ? tr("You haven't added any owned holdings yet.", "لم تُضف أي أصول استثمارية بعد.")
                      : tr("No holdings match your current filter.", "لا توجد أصول تطابق البحث الحالي.")}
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
                      {tr("Add Your First Holding", "أضف أول أصل")}
                    </Button>
                  )}
                </Card>
              ) : (
                <div className="space-y-4">
                  {/* Helper renderer for each separated asset section */}
                  {(
                    [
                      {
                        key: "stocks",
                        title: tr("Stocks", "الأسهم"),
                        subtitle: tr("EGX & Global", "البورصة المصرية والعالمية"),
                        items: separatedSections.stocks,
                        subtotal: groupTotals.stocks,
                        icon: <TrendingUp size={15} className="text-blue-400" />,
                        headerBg: "bg-blue-500/[0.06] border-blue-500/15",
                        extraMeta: totals.anyEgxFeesApplied
                          ? tr(
                              `Net after ${profile.egxFeeRatePct ?? DEFAULT_EGX_FEE_RATE_PCT}% EGX fee`,
                              `صافي بعد عمولة ${profile.egxFeeRatePct ?? DEFAULT_EGX_FEE_RATE_PCT}%`,
                            )
                          : undefined,
                      },
                      {
                        key: "gold",
                        title: tr("Gold", "الذهب"),
                        subtitle: tr("Bars, Coins & Karats", "سبائك وجنيهات وعيارات"),
                        items: separatedSections.gold,
                        subtotal: groupTotals.gold,
                        icon: <Coins size={15} className="text-amber-400" />,
                        headerBg: "bg-amber-500/[0.06] border-amber-500/15",
                        extraMeta:
                          groupTotals.gold.totalGrams > 0
                            ? tr(
                                `${groupTotals.gold.totalGrams.toLocaleString()}g total`,
                                `إجمالي ${groupTotals.gold.totalGrams.toLocaleString()} جرام`,
                              )
                            : undefined,
                      },
                      {
                        key: "other",
                        title: tr("CDs & Crypto", "الشهادات والعملات الرقمية"),
                        subtitle: tr("Fixed Income & Digital", "شهادات بنكية وأصول رقمية"),
                        items: separatedSections.other,
                        subtotal: groupTotals.other,
                        icon: <Landmark size={15} className="text-emerald-400" />,
                        headerBg: "bg-emerald-500/[0.06] border-emerald-500/15",
                        extraMeta: undefined,
                      },
                    ] as const
                  )
                    .filter((sec) => sec.items.length > 0)
                    .map((sec) => (
                      <Card
                        key={sec.key}
                        padding="sm"
                        className="!p-0 overflow-hidden"
                      >
                        {/* Section Header with Subtotal */}
                        <div
                          className={cn(
                            "px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2",
                            sec.headerBg,
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {sec.icon}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-sm font-bold text-white">
                                  {sec.title}
                                </h3>
                                <span className="text-xs text-white/50">
                                  {sec.subtitle}
                                </span>
                                {sec.extraMeta && (
                                  <span className="text-[11px] font-mono text-white/45">
                                    · {sec.extraMeta}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-mono tabular-nums ms-auto">
                            <span className={cn("font-bold text-white ltr-nums", blur)}>
                              {formatCurrency(sec.subtotal.value, dispCur)}
                            </span>
                            <span
                              className={cn(
                                "font-semibold ltr-nums",
                                sec.subtotal.pnl >= 0
                                  ? "text-emerald-400"
                                  : "text-rose-400",
                                blur,
                              )}
                            >
                              {sec.subtotal.pnl >= 0 ? "+" : "-"}
                              {formatCurrency(Math.abs(sec.subtotal.pnl), dispCur)} (
                              {sec.subtotal.pnlPct >= 0 ? "+" : ""}
                              {sec.subtotal.pnlPct.toFixed(1)}%)
                            </span>
                          </div>
                        </div>

                        {/* Desktop Table Column Labels */}
                        <div className="hidden lg:grid lg:grid-cols-12 gap-3 px-4 py-2 text-[11px] font-medium text-white/40 bg-white/[0.015] border-b border-white/[0.05]">
                          <div className="col-span-3">{tr("Asset", "الأصل")}</div>
                          <div className="col-span-2 text-center">{tr("30D Trend", "حركة 30 يوم")}</div>
                          <div className="col-span-2 text-end">{tr("Live Price", "السعر المباشر")}</div>
                          <div className="col-span-2 text-end">{tr("Value & P/L", "القيمة والربح")}</div>
                          <div className="col-span-3 text-end">{tr("Signal & Zone", "الإشارة والمنطقة")}</div>
                        </div>

                        <div className="divide-y divide-white/[0.055]">
                          {sec.items.map((eh) => {
                            const { holding } = eh;
                            const isFixed = holding.assetClass === "fixed_income";

                            return (
                              <button
                                key={holding.id}
                                type="button"
                                onClick={() => setSelectedHoldingId(holding.id)}
                                className="w-full text-start px-4 py-3.5 hover:bg-white/[0.03] transition-colors grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:gap-3 items-center min-h-[68px]"
                              >
                                {/* Asset Identity */}
                                <div className="lg:col-span-3 flex items-center justify-between lg:justify-start gap-2.5 min-w-0">
                                  <div className="min-w-0">
                                    <p className="text-sm font-bold text-white leading-snug line-clamp-2">
                                      {holding.name}
                                    </p>
                                    <p className="text-[11px] text-white/45 mt-0.5 flex items-center gap-1 flex-wrap">
                                      <span className="font-mono text-white/65 ltr-nums">
                                        {holding.symbol}
                                      </span>
                                      <span>·</span>
                                      <span className="ltr-nums">
                                        {isFixed
                                          ? holding.fixedIncome?.institution
                                          : holding.assetClass === "gold" &&
                                              holding.goldSubtype !== "gold_fund"
                                            ? `${holding.quantity.toLocaleString()}${isRtl ? " جم" : "g"}`
                                            : `${holding.quantity.toLocaleString()} ${tr("sh", "سهم")}`}
                                      </span>
                                      <span>·</span>
                                      <span>{assetClassLabel(holding.assetClass)}</span>
                                    </p>
                                  </div>

                                  {/* Mobile Inline Sparkline */}
                                  {!isFixed && (
                                    <div className="lg:hidden flex-shrink-0" dir="ltr">
                                      <Sparkline candles={eh.candles} width={68} height={24} />
                                    </div>
                                  )}
                                </div>

                                {/* Desktop 30-Day Sparkline */}
                                <div className="hidden lg:flex lg:col-span-2 items-center justify-center" dir="ltr">
                                  {!isFixed ? (
                                    <Sparkline candles={eh.candles} width={84} height={28} />
                                  ) : (
                                    <span className="text-[11px] font-mono text-emerald-400/80 ltr-nums">
                                      {holding.fixedIncome?.annualYieldPct}% APY
                                    </span>
                                  )}
                                </div>

                                {/* Live Price & Avg Cost */}
                                <div className="lg:col-span-2 flex items-center justify-between lg:block lg:text-end text-xs gap-2">
                                  <span className="lg:hidden text-white/45">
                                    {isFixed ? tr("Yield / Maturity", "العائد / الاستحقاق") : tr("Live Price", "السعر المباشر")}
                                  </span>
                                  {isFixed && eh.cdAnalysis ? (
                                    <div className="text-end">
                                      <p className="font-mono font-bold text-emerald-400 tabular-nums ltr-nums">
                                        {holding.fixedIncome?.annualYieldPct}% / {tr("yr", "سنة")}
                                      </p>
                                      <p className="text-[11px] text-white/45 font-mono">
                                        {tr(`${eh.cdAnalysis.daysRemaining}d left`, `متبقي ${eh.cdAnalysis.daysRemaining} يوم`)}
                                      </p>
                                    </div>
                                  ) : (
                                    <div className="text-end min-w-0">
                                      <p className={cn("text-[15px] font-bold text-[#F5F7FA] tabular-nums ltr-nums break-words", blur)}>
                                        {formatCurrency(eh.livePrice, holding.currency)}
                                      </p>
                                      <p className="text-xs tabular-nums flex items-center justify-end gap-1.5 flex-wrap mt-0.5">
                                        <span
                                          className={cn(
                                            "ltr-nums font-semibold",
                                            eh.changePercent >= 0
                                              ? "text-emerald-300"
                                              : "text-rose-300",
                                          )}
                                        >
                                          {eh.changePercent >= 0 ? "+" : ""}
                                          {eh.changePercent.toFixed(2)}%
                                        </span>
                                        <span className={cn("text-white/45 ltr-nums", blur)}>
                                          · {tr("Avg", "متوسط")} {formatCurrency(holding.avgCost, holding.currency)}
                                        </span>
                                      </p>
                                    </div>
                                  )}
                                </div>

                                {/* Current Value & Net P/L */}
                                <div className="lg:col-span-2 flex items-center justify-between lg:block lg:text-end text-xs gap-2">
                                  <span className="lg:hidden text-white/45">{tr("Value & P/L", "القيمة والربح")}</span>
                                  <div className="text-end min-w-0">
                                    <p className={cn("text-[15px] font-bold text-[#F5F7FA] tabular-nums ltr-nums break-words", blur)}>
                                      {formatCurrency(eh.valueNative, holding.currency)}
                                    </p>
                                    {isFixed && eh.cdAnalysis ? (
                                      <p className={cn("text-xs text-emerald-300 tabular-nums ltr-nums mt-0.5", blur)}>
                                        +{formatCurrency(eh.cdAnalysis.accruedInterestToDate, holding.currency)}{" "}
                                        <span>{tr("accrued", "مستحق")}</span>
                                      </p>
                                    ) : (
                                      <p
                                        className={cn(
                                          "text-xs font-semibold tabular-nums ltr-nums break-words mt-0.5",
                                          eh.pnlNative >= 0 ? "text-emerald-300" : "text-rose-300",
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
                                    <div className="lg:text-end min-w-0">
                                      <span
                                        className={cn(
                                          "inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border",
                                          VERDICT_META[eh.marketAnalysis.verdict].badgeClass,
                                        )}
                                      >
                                        {eh.marketAnalysis.verdictLabel}
                                      </span>
                                      <p className="text-[11px] text-white/45 font-mono tabular-nums mt-0.5 ltr-nums">
                                        {tr("Buy", "شراء")} {eh.marketAnalysis.buyZone[0]}–{eh.marketAnalysis.buyZone[1]}
                                      </p>
                                    </div>
                                  ) : eh.cdAnalysis ? (
                                    <div className="lg:text-end min-w-0">
                                      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/25">
                                        {eh.cdAnalysis.verdictLabel}
                                      </span>
                                      <p className="text-[11px] text-white/45 mt-0.5 ltr-nums">
                                        {tr("Real yield", "عائد حقيقي")} {eh.cdAnalysis.realYieldPct >= 0 ? "+" : ""}
                                        {eh.cdAnalysis.realYieldPct}%
                                      </p>
                                    </div>
                                  ) : null}
                                  <ChevronRight size={16} className={cn("text-white/30 flex-shrink-0", isRtl && "rotate-180")} />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </Card>
                    ))}

                  {/* Combined Portfolio Grand Total Summary Footer */}
                  {groupFilter === "all" && holdings.length > 0 && (
                    <Card className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Layers size={16} className="text-blue-300 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-[#F1F3F6]">
                              {tr("Combined Investments Total", "الإجمالي المجمّع للاستثمارات")}
                            </p>
                            <p className={cn("text-xs text-white/55 tabular-nums mt-1 flex flex-wrap items-center gap-2", blur)}>
                              {groupTotals.stocks.count > 0 && (
                                <span className="ltr-nums">
                                  {tr("Stocks", "الأسهم")}: {formatCurrency(groupTotals.stocks.value, dispCur)}
                                </span>
                              )}
                              {groupTotals.stocks.count > 0 && groupTotals.gold.count > 0 && <span>+</span>}
                              {groupTotals.gold.count > 0 && (
                                <span className="ltr-nums">
                                  {tr("Gold", "الذهب")}: {formatCurrency(groupTotals.gold.value, dispCur)}
                                </span>
                              )}
                              {(groupTotals.stocks.count > 0 || groupTotals.gold.count > 0) &&
                                groupTotals.other.count > 0 && <span>+</span>}
                              {groupTotals.other.count > 0 && (
                                <span className="ltr-nums">
                                  {tr("Other", "أخرى")}: {formatCurrency(groupTotals.other.value, dispCur)}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="text-end tabular-nums ms-auto space-y-1">
                          <MoneyValue
                            amount={totals.totalValue}
                            currency={dispCur}
                            size="lg"
                            privacyMode={privacyMode}
                            className="font-bold text-[#F5F7FA]"
                          />
                          <p
                            className={cn(
                              "text-[13px] font-semibold ltr-nums",
                              totals.totalUnrealized >= 0 ? "text-emerald-300" : "text-rose-300",
                              blur,
                            )}
                          >
                            {totals.totalUnrealized >= 0 ? "+" : "-"}
                            {formatCurrency(Math.abs(totals.totalUnrealized), dispCur)} (
                            {totals.totalUnrealizedPct >= 0 ? "+" : ""}
                            {totals.totalUnrealizedPct.toFixed(2)}%)
                          </p>
                        </div>
                      </div>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: MY WATCHLIST */}
          {tab === "watchlist" && (
            <div className="space-y-3">
              {evaluatedWatchlist.length === 0 ? (
                <Card className="p-8 text-center space-y-3">
                  <p className="text-sm text-white/60">
                    {tr(
                      "Your watchlist is empty. Add specific stocks or gold assets you're interested in to get live Buy Zone alerts before buying.",
                      "قائمة المراقبة فارغة. أضف الأسهم أو الذهب التي تتابعها لتصلك تنبيهات عند الوصول لسعر الشراء المستهدف.",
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
                    {tr("Add Stock to Watchlist", "أضف أصل للمراقبة")}
                  </Button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {evaluatedWatchlist.map((ew) => {
                    const { item, analysis } = ew;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedWatchId(item.id)}
                        className="glass-card-hover p-4 text-start space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white leading-snug line-clamp-2">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-white/45 mt-0.5">
                              <span className="font-mono text-white/65 ltr-nums">{item.symbol}</span> ·{" "}
                              {assetClassLabel(item.assetClass)}
                            </p>
                          </div>
                          {analysis ? (
                            <span
                              className={cn(
                                "px-2.5 py-0.5 rounded-md text-[11px] font-bold border whitespace-nowrap flex-shrink-0",
                                VERDICT_META[analysis.verdict].badgeClass,
                              )}
                            >
                              {analysis.verdictLabel}
                            </span>
                          ) : (
                            <Skeleton className="h-5 w-20 rounded-md flex-shrink-0" />
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="text-lg font-extrabold font-mono text-white tabular-nums ltr-nums">
                              {formatCurrency(ew.livePrice, item.currency)}
                            </span>
                            <span
                              className={cn(
                                "text-xs font-mono font-semibold tabular-nums ltr-nums",
                                ew.changePercent >= 0
                                  ? "text-emerald-400"
                                  : "text-rose-400",
                              )}
                            >
                              {ew.changePercent >= 0 ? "+" : ""}
                              {ew.changePercent.toFixed(2)}%
                            </span>
                          </div>
                          <div dir="ltr" className="flex-shrink-0">
                            <Sparkline candles={ew.candles} width={78} height={26} />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-white/[0.06]">
                          <div>
                            <span className="text-white/45 block">{tr("Suggested Buy Zone", "منطقة الشراء المقترحة")}</span>
                            {analysis ? (
                              <span className="font-mono font-semibold text-emerald-300 tabular-nums ltr-nums">
                                {analysis.buyZone[0]} – {analysis.buyZone[1]}
                              </span>
                            ) : (
                              <Skeleton className="h-3.5 w-20 mt-0.5 rounded" />
                            )}
                          </div>
                          <div className="text-end">
                            <span className="text-white/45 block">
                              {item.targetBuyPrice
                                ? tr("Your Target Entry", "سعر الشراء المستهدف")
                                : tr("Target 1 / Stop", "هدف 1 / وقف خسارة")}
                            </span>
                            {item.targetBuyPrice ? (
                              <span className="font-mono font-semibold text-white/80 tabular-nums ltr-nums">
                                {formatCurrency(item.targetBuyPrice, item.currency)}
                              </span>
                            ) : analysis ? (
                              <span className="font-mono font-semibold text-white/80 tabular-nums ltr-nums">
                                {`${analysis.target1} / ${analysis.stopLoss}`}
                              </span>
                            ) : (
                              <Skeleton className="h-3.5 w-20 mt-0.5 ms-auto rounded" />
                            )}
                          </div>
                        </div>

                        {analysis ? (
                          <p className="text-[11px] text-white/55 line-clamp-2 leading-snug">
                            {analysis.actionSummary}
                          </p>
                        ) : (
                          <Skeleton className="h-3.5 w-3/4 rounded" />
                        )}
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
                      {tr("Allocation & Rebalancing Guide", "توزيع الأصول وإعادة التوازن")}
                    </h3>
                    <p className="text-[11px] text-white/45">
                      {tr(
                        `Actual exposure vs your ${profile.riskProfile} target mix (${dispCur})`,
                        `التوزيع الفعلي مقارنة بالتوزيع المستهدف لمستوى (${riskLabel(profile.riskProfile)})`,
                      )}
                    </p>
                  </div>
                </div>

                {totals.totalValue > 0 ? (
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
                              backgroundColor: "#0B101B",
                              border: "1px solid rgba(255,255,255,0.12)",
                              borderRadius: "10px",
                              fontSize: "12px",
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
                          <div key={row.assetClass} className="space-y-1">
                            <div className="flex items-center justify-between text-xs gap-2">
                              <span className="text-white/85 font-medium truncate">
                                {assetClassLabel(row.assetClass)}
                              </span>
                              <span className="font-mono text-[11px] tabular-nums whitespace-nowrap ltr-nums">
                                <strong className="text-white">
                                  {row.actualPct.toFixed(1)}%
                                </strong>{" "}
                                <span className="text-white/40">
                                  / {tr("target", "المستهدف")} {row.targetPct}%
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
                              <p className={cn("text-[10px]", blur, diffPct > 0 ? "text-amber-300/80" : "text-emerald-400/80")}>
                                {diffPct > 0
                                  ? tr(
                                      `Overweight by ${diffPct.toFixed(1)}% (trim ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`,
                                      `وزن زائد ${diffPct.toFixed(1)}% (تقليص ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`,
                                    )
                                  : tr(
                                      `Underweight by ${Math.abs(diffPct).toFixed(1)}% (add ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`,
                                      `وزن أقل بـ ${Math.abs(diffPct).toFixed(1)}% (إضافة ~${formatCurrency(Math.abs(row.deltaVal), dispCur)})`,
                                    )}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-white/45 py-8 text-center">
                    {tr(
                      "Add at least one owned holding to see your allocation and rebalancing guide.",
                      "أضف أصلاً واحداً على الأقل لعرض دليل توزيع المحفظة وإعادة التوازن.",
                    )}
                  </p>
                )}

                {/* Concentration Risk Audit */}
                {evaluatedHoldings.length > 0 && (
                  <div className="pt-3 border-t border-white/[0.07] space-y-2">
                    <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Shield size={14} className="text-emerald-400" />
                      {tr(
                        `Single-Asset Concentration Check (Max ${profile.maxSingleAssetPct}%)`,
                        `فحص تركز الأصل الواحد (الحد الأقصى ${profile.maxSingleAssetPct}%)`,
                      )}
                    </h4>
                    {evaluatedHoldings.filter((e) => e.weightPct > profile.maxSingleAssetPct)
                      .length === 0 ? (
                      <p className="text-xs text-emerald-300/85">
                        {tr(
                          `All individual holdings are within your ${profile.maxSingleAssetPct}% risk concentration limit.`,
                          `جميع الأصول ضمن الحد الآمن للتركز (${profile.maxSingleAssetPct}%).`,
                        )}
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
                                <AlertTriangle size={13} className="text-amber-400 flex-shrink-0" />
                                {e.holding.name} ({e.holding.symbol})
                              </span>
                              <span className="font-mono font-bold text-amber-300 tabular-nums ltr-nums">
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
                    {tr("Investor Profile & Calibration", "ملف المستثمر ومعايرة الحسابات")}
                  </h3>
                  <p className="text-[11px] text-white/45">
                    {tr(
                      "Adjust how Buy/Sell signals, Gold spread, and CD real yield are calculated",
                      "ضبط حسابات الإشارات الفنية وعمولة البورصة والتنبيهات الذكية",
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label={tr("Max Weight per Asset (%)", "أقصى وزن للأصل (%)")}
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
                    label={tr("Reference Inflation (% / yr)", "معدل التضخم المرجعي (%)")}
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
                    label={tr("Egypt Gold Local Spread (%)", "هامش الذهب المحلي (%)")}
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
                    onChange={(e) => {
                      const v = Math.max(1, Math.min(40, Number(e.target.value) || 5));
                      updateProfile({ horizonYears: v });
                    }}
                  />
                </div>

                {/* EGX Brokerage & Clearing Fee Calibration (Thndr / MCDR / FRA) */}
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.07] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        {tr("EGX Trading Fees (Thndr / MCDR)", "عمولات التداول بالبورصة المصرية")}
                      </p>
                      <p className="text-[11px] text-white/45">
                        {tr(
                          "Auto-factor buy & sell fees into EGX net P/L and break-even",
                          "احتساب عمولة الشراء والبيع تلقائياً في صافي الربح ونقطة التعادل",
                        )}
                      </p>
                    </div>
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
                        profile.includeEgxFees !== false ? "bg-blue-600" : "bg-white/15",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform",
                          profile.includeEgxFees !== false && "translate-x-5",
                        )}
                      />
                    </button>
                  </div>
                  {profile.includeEgxFees !== false && (
                    <Input
                      label={tr("Fee Rate per Side (% — default 0.30%)", "نسبة العمولة لكل عملية (% — الافتراضي 0.30%)")}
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

                {/* Smart Gold 21K & Watchlist Local Alerts */}
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.07] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Bell size={13} className="text-amber-400 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {tr("Smart Price & CD Alerts", "تنبيهات الأسعار والشهادات الذكية")}
                        </p>
                        <p className="text-[11px] text-white/45">
                          {tr(
                            "Notify on watchlist target hits, CD maturity, & Gold 21K thresholds",
                            "إشعار عند وصول سهم لسعر الشراء المستهدف أو استحقاق شهادة أو حد عيار 21",
                          )}
                        </p>
                      </div>
                    </div>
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
                        profile.alertsEnabled !== false ? "bg-blue-600" : "bg-white/15",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform",
                          profile.alertsEnabled !== false && "translate-x-5",
                        )}
                      />
                    </button>
                  </div>
                  {profile.alertsEnabled !== false && (
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        label={tr("Gold 21K Alert ≤ (EGP)", "تنبيه عيار 21 أقل من (ج.م)")}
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
                        label={tr("Gold 21K Alert ≥ (EGP)", "تنبيه عيار 21 أعلى من (ج.م)")}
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

                {/* Live Market Benchmark Summary (only shown if fetched) */}
                {goldFx && (
                  <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.07] space-y-1.5 text-xs">
                    <p className="font-semibold text-white/80 flex items-center gap-1.5">
                      <Coins size={13} className="text-amber-400" />
                      {tr("Live Gold & FX Reference", "مرجع أسعار الذهب والدولار المباشر")}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-white/60 tabular-nums ltr-nums">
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
                    <Landmark size={12} /> {tr("Isolated from daily expenses", "منفصل عن المصروفات اليومية")}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmReset(true)}
                    className="text-rose-400 hover:bg-rose-500/15"
                  >
                    <RotateCcw size={13} />
                    {tr("Clear Portfolio", "مسح المحفظة")}
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {/* Subtle Informational Disclaimer */}
          <p className="text-[11px] text-white/35 text-center pt-1">
            {tr(
              "Technical buy/sell zones and signals are calculated locally from historical price indicators (RSI, MACD, SMA, Bollinger, ATR, Volume) calibrated to your risk profile — for personal decision support only, not financial advice.",
              "تُحسب مناطق الشراء والبيع والإشارات الفنية محلياً من المؤشرات التاريخية (RSI, MACD, SMA, Bollinger, ATR) للمساعدة الشخصية فقط ولا تُعد توصية استثمارية.",
            )}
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
