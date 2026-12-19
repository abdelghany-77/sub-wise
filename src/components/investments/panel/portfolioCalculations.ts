import { VERDICT_META } from "../../../lib/taVerdictMeta";
import type { BatchAnalysisJob } from "../../../lib/taWorkerClient";
import {
  calculateEgxNetMetrics,
  DEFAULT_EGX_FEE_RATE_PCT,
} from "../../../lib/egxFees";
import {
  ASSET_CLASS_META,
  type AssetDecisionAnalysis,
  type CandlePoint,
  type FixedIncomeAnalysis,
  type FixedIncomeDetails,
  type GoldSubtype,
  type InvestmentAssetClass,
  type InvestmentHolding,
  type InvestorProfile,
  type WatchlistItem,
} from "../../../types/investments";
import type {
  AllocationRow,
  EvaluatedHolding,
  EvaluatedWatchlist,
  GroupSubtotal,
  GroupTotals,
  PortfolioTotals,
  RadarAlert,
  TranslateFn,
} from "./types";

export interface LiveAssetData {
  price: number;
  changePercent: number;
  candles: CandlePoint[];
  isLive: boolean;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
}

export interface PrelimHolding {
  holding: InvestmentHolding;
  live: LiveAssetData;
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
}

export interface PrelimWatchlistItem {
  item: WatchlistItem;
  live: LiveAssetData;
}

export type GetLiveAssetFn = (params: {
  assetClass: InvestmentAssetClass;
  symbol: string;
  currency: string;
  goldSubtype?: GoldSubtype;
  goldProductId?: string;
  manualPrice?: number;
  avgCost?: number;
  fixedIncome?: FixedIncomeDetails;
}) => LiveAssetData;

export function buildPrelimSnapshot(params: {
  holdings: InvestmentHolding[];
  watchlist: WatchlistItem[];
  profile: InvestorProfile;
  getLiveAssetPriceAndCandles: GetLiveAssetFn;
  convertToDisplayCurrency: (amount: number, currency: string) => number;
}): {
  prelimHoldings: PrelimHolding[];
  holdingTotalValue: number;
  prelimWatchlist: PrelimWatchlistItem[];
  analysisJobs: BatchAnalysisJob[];
} {
  const {
    holdings,
    watchlist,
    profile,
    getLiveAssetPriceAndCandles,
    convertToDisplayCurrency,
  } = params;
  const includeEgxFees = profile.includeEgxFees !== false;
  const egxFeeRate = profile.egxFeeRatePct ?? DEFAULT_EGX_FEE_RATE_PCT;

  const prelimHoldings: PrelimHolding[] = holdings.map((h) => {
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

  const holdingTotalValue = prelimHoldings.reduce((s, x) => s + x.valueDisplay, 0);
  const analysisJobs: BatchAnalysisJob[] = [];

  for (const p of prelimHoldings) {
    const weightPct =
      holdingTotalValue > 0 ? (p.valueDisplay / holdingTotalValue) * 100 : 0;
    if (p.holding.assetClass === "fixed_income" && p.holding.fixedIncome) {
      analysisJobs.push({
        key: `h:${p.holding.id}`,
        kind: "fixed",
        fixedIncome: p.holding.fixedIncome,
        inflationRatePct: profile.inflationRatePct,
      });
    } else {
      analysisJobs.push({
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

  const prelimWatchlist: PrelimWatchlistItem[] = watchlist.map((item) => {
    const live = getLiveAssetPriceAndCandles({
      assetClass: item.assetClass,
      symbol: item.symbol,
      currency: item.currency,
      goldSubtype: item.goldSubtype,
      goldProductId: item.goldProductId,
    });
    analysisJobs.push({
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

  return { prelimHoldings, holdingTotalValue, prelimWatchlist, analysisJobs };
}

export function evaluateHoldingsAndTotals(params: {
  prelimHoldings: PrelimHolding[];
  holdingTotalValue: number;
  holdings: InvestmentHolding[];
  analysisMap: Record<string, AssetDecisionAnalysis | FixedIncomeAnalysis | undefined>;
  convertToDisplayCurrency: (amount: number, currency: string) => number;
}): {
  evaluatedHoldings: EvaluatedHolding[];
  totals: PortfolioTotals;
  groupTotals: GroupTotals;
} {
  const {
    prelimHoldings,
    holdingTotalValue,
    holdings,
    analysisMap,
    convertToDisplayCurrency,
  } = params;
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

  const evaluatedHoldings: EvaluatedHolding[] = prelimHoldings.map((p) => {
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

  const summarize = (items: EvaluatedHolding[]): GroupSubtotal => {
    const value = items.reduce((s, e) => s + e.valueDisplay, 0);
    const cost = items.reduce((s, e) => s + e.costDisplay, 0);
    const pnl = items.reduce((s, e) => s + e.pnlDisplay, 0);
    const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
    const pctOfTotal = totalValue > 0 ? (value / totalValue) * 100 : 0;
    return { count: items.length, value, cost, pnl, pnlPct, pctOfTotal };
  };

  const stocksItems = evaluatedHoldings.filter(
    (e) =>
      e.holding.assetClass === "egx_stock" ||
      e.holding.assetClass === "global_stock",
  );
  const goldItems = evaluatedHoldings.filter((e) => e.holding.assetClass === "gold");
  const otherItems = evaluatedHoldings.filter(
    (e) =>
      e.holding.assetClass === "fixed_income" ||
      e.holding.assetClass === "crypto",
  );
  const totalGoldGrams = goldItems
    .filter((e) => e.holding.goldSubtype !== "gold_fund")
    .reduce((s, e) => s + e.holding.quantity, 0);

  return {
    evaluatedHoldings,
    totals: {
      totalValue,
      totalCost,
      totalUnrealized,
      totalUnrealizedPct,
      totalTodayChange,
      totalRealized,
      totalDividends,
      monthlyPassiveDisplay,
      anyEgxFeesApplied: evaluatedHoldings.some((e) => e.feesApplied),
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
}

export function evaluateWatchlistItems(
  prelimWatchlist: PrelimWatchlistItem[],
  analysisMap: Record<string, AssetDecisionAnalysis | FixedIncomeAnalysis | undefined>,
): EvaluatedWatchlist[] {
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
}

export function buildRadarAlerts(
  evaluatedHoldings: EvaluatedHolding[],
  evaluatedWatchlist: EvaluatedWatchlist[],
  maxSingleAssetPct: number,
  tr: TranslateFn,
): RadarAlert[] {
  const alerts: RadarAlert[] = [];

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
      } else if (eh.weightPct > maxSingleAssetPct) {
        alerts.push({
          id: `cap-${eh.holding.id}`,
          kind: "holding",
          targetId: eh.holding.id,
          symbol: eh.holding.symbol,
          name: eh.holding.name,
          badge: "Overweight",
          badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
          reason: `Represents ${eh.weightPct.toFixed(1)}% of portfolio (above ${maxSingleAssetPct}% cap).`,
        });
      }
    } else if (
      eh.cdAnalysis &&
      (eh.cdAnalysis.isMatured || eh.cdAnalysis.isMaturingSoon)
    ) {
      alerts.push({
        id: `cd-${eh.holding.id}`,
        kind: "holding",
        targetId: eh.holding.id,
        symbol: eh.holding.symbol,
        name: eh.holding.name,
        badge: eh.cdAnalysis.isMatured
          ? "Matured"
          : `${eh.cdAnalysis.daysRemaining}d to Maturity`,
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
}

export function buildAllocationRows(
  evaluatedHoldings: EvaluatedHolding[],
  totalValue: number,
  targetAllocation: InvestorProfile["targetAllocation"],
): AllocationRow[] {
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
    const actualPct = totalValue > 0 ? (currentVal / totalValue) * 100 : 0;
    const targetPct = targetAllocation[cls] ?? 0;
    const targetVal = (totalValue * targetPct) / 100;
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
}
