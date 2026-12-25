import { getLocalizedVerdictLabel, VERDICT_META } from "../../../lib/taVerdictMeta";
import { analyzeFixedIncome, localizeFixedIncomeAnalysis } from "../../../lib/taFixedIncome";
import type { BatchAnalysisJob } from "../../../lib/taWorkerClient";
import { calculateEgxNetMetrics, DEFAULT_EGX_FEE_RATE_PCT } from "../../../lib/egxFees";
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
  accruedInterestDisplay: number;
  syncCdAnalysis: FixedIncomeAnalysis | null;
  isClosed: boolean;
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

function safeConvert(
  convertFn: (amount: number, currency: string) => number,
  amount: number,
  currency: string,
): number {
  const val = convertFn(amount, currency);
  return Number.isFinite(val) ? val : 0;
}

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
  const { holdings, watchlist, profile, getLiveAssetPriceAndCandles, convertToDisplayCurrency } =
    params;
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
    const isClosed = !isFixed && h.quantity <= 0;

    // Deterministic synchronous CD analysis avoids worker flicker and accurately values at-maturity compounding
    const syncCdAnalysis =
      isFixed && h.fixedIncome ? analyzeFixedIncome(h.fixedIncome, profile.inflationRatePct) : null;
    const isAtMaturityCd = isFixed && h.fixedIncome?.payoutFrequency === "maturity";

    const egxNet =
      isEgx && !isClosed
        ? calculateEgxNetMetrics({
            quantity: h.quantity,
            avgCost: h.avgCost,
            livePrice: live.price,
            feeRatePct: egxFeeRate,
            includeFees: includeEgxFees,
          })
        : null;

    const principal = h.fixedIncome?.principal ?? h.avgCost;
    const valueNative = isFixed
      ? isAtMaturityCd && syncCdAnalysis
        ? principal + syncCdAnalysis.accruedInterestToDate
        : principal
      : isClosed
        ? 0
        : h.quantity * live.price;
    const costNative = isFixed ? principal : isClosed ? 0 : h.quantity * h.avgCost;
    const pnlNative = egxNet?.feesApplied ? egxNet.netPnl : valueNative - costNative;
    const pnlPct = egxNet?.feesApplied
      ? egxNet.netPnlPct
      : costNative > 0
        ? (pnlNative / costNative) * 100
        : 0;

    const valueDisplay = safeConvert(convertToDisplayCurrency, valueNative, h.currency);
    const costDisplay = safeConvert(convertToDisplayCurrency, costNative, h.currency);
    const pnlDisplay = safeConvert(convertToDisplayCurrency, pnlNative, h.currency);
    const prevValueNative =
      !isFixed && !isClosed && live.changePercent !== 0
        ? valueNative / (1 + live.changePercent / 100)
        : valueNative;
    const todayChangeDisplay = safeConvert(
      convertToDisplayCurrency,
      valueNative - prevValueNative,
      h.currency,
    );

    // For periodic payout CDs track unlogged accrued interest separately so logged coupons aren't double-counted.
    // For at-maturity CDs accrued interest is already reflected in valueNative/pnlNative (unrealized).
    const unloggedAccruedNative =
      isFixed && !isAtMaturityCd && syncCdAnalysis
        ? Math.max(0, syncCdAnalysis.accruedInterestToDate - h.dividendsReceived)
        : 0;
    const accruedInterestDisplay = safeConvert(
      convertToDisplayCurrency,
      unloggedAccruedNative,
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
      accruedInterestDisplay,
      syncCdAnalysis,
      isClosed,
    };
  });

  const holdingTotalValue = prelimHoldings.reduce((s, x) => s + x.valueDisplay, 0);
  const analysisJobs: BatchAnalysisJob[] = [];

  for (const p of prelimHoldings) {
    if (p.isClosed || p.holding.assetClass === "fixed_income") continue;
    const weightPct = holdingTotalValue > 0 ? (p.valueDisplay / holdingTotalValue) * 100 : 0;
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
  isRtl?: boolean;
  inflationRatePct?: number;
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
    isRtl = false,
    inflationRatePct = 18,
  } = params;

  const totalValue = holdingTotalValue;
  const totalCost = prelimHoldings.reduce((s, x) => s + x.costDisplay, 0);
  const totalUnrealized = prelimHoldings.reduce((s, x) => s + x.pnlDisplay, 0);
  const totalUnrealizedPct = totalCost > 0 ? (totalUnrealized / totalCost) * 100 : 0;
  const totalTodayChange = prelimHoldings.reduce((s, x) => s + x.todayChangeDisplay, 0);
  const totalAccruedInterest = prelimHoldings.reduce((s, x) => s + x.accruedInterestDisplay, 0);
  const totalRealized = holdings.reduce(
    (s, h) => s + safeConvert(convertToDisplayCurrency, h.realizedPnl, h.currency),
    0,
  );
  const totalDividends = holdings.reduce(
    (s, h) => s + safeConvert(convertToDisplayCurrency, h.dividendsReceived, h.currency),
    0,
  );
  const totalReturn = totalUnrealized + totalRealized + totalDividends + totalAccruedInterest;
  const totalReturnPct = totalCost > 0 ? (totalReturn / totalCost) * 100 : 0;

  let monthlyPassiveDisplay = 0;

  const evaluatedHoldings: EvaluatedHolding[] = prelimHoldings.map((p) => {
    const weightPct = !p.isClosed && totalValue > 0 ? (p.valueDisplay / totalValue) * 100 : 0;
    const computed = analysisMap[`h:${p.holding.id}`];
    let marketAnalysis: AssetDecisionAnalysis | null = null;
    let cdAnalysis: FixedIncomeAnalysis | null = null;

    if (p.holding.assetClass === "fixed_income" && p.syncCdAnalysis) {
      cdAnalysis = localizeFixedIncomeAnalysis(p.syncCdAnalysis, isRtl, inflationRatePct);
      monthlyPassiveDisplay += safeConvert(
        convertToDisplayCurrency,
        p.syncCdAnalysis.monthlyIncome,
        p.holding.currency,
      );
    } else if (!p.isClosed) {
      marketAnalysis =
        computed && "verdict" in computed ? (computed as AssetDecisionAnalysis) : null;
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
      accruedInterestDisplay: p.accruedInterestDisplay,
      isClosed: p.isClosed,
      weightPct,
      marketAnalysis,
      cdAnalysis,
    };
  });

  const activeHoldings = evaluatedHoldings.filter((e) => !e.isClosed);
  const summarize = (items: EvaluatedHolding[]): GroupSubtotal => {
    const value = items.reduce((s, e) => s + e.valueDisplay, 0);
    const cost = items.reduce((s, e) => s + e.costDisplay, 0);
    const pnl = items.reduce((s, e) => s + e.pnlDisplay, 0);
    const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
    const pctOfTotal = totalValue > 0 ? (value / totalValue) * 100 : 0;
    return { count: items.length, value, cost, pnl, pnlPct, pctOfTotal };
  };

  const stocksItems = activeHoldings.filter(
    (e) => e.holding.assetClass === "egx_stock" || e.holding.assetClass === "global_stock",
  );
  const goldItems = activeHoldings.filter((e) => e.holding.assetClass === "gold");
  const otherItems = activeHoldings.filter(
    (e) => e.holding.assetClass === "fixed_income" || e.holding.assetClass === "crypto",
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
      totalAccruedInterest,
      totalReturn,
      totalReturnPct,
      monthlyPassiveDisplay,
      anyEgxFeesApplied: activeHoldings.some((e) => e.feesApplied),
      activeCount: activeHoldings.length,
      closedCount: evaluatedHoldings.length - activeHoldings.length,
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
    const analysis = computed && "verdict" in computed ? (computed as AssetDecisionAnalysis) : null;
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

function localizedMarketReason(verdict: string, isOwned: boolean, tr: TranslateFn): string {
  if (verdict === "strong_buy") {
    return isOwned
      ? tr(
          "High-conviction accumulation zone — momentum and value align.",
          "منطقة تجميع قوية — الزخم والسعر في صالحك.",
        )
      : tr(
          "Attractive entry setup — price sits in the buy zone.",
          "فرصة دخول جذابة — السعر داخل منطقة الشراء.",
        );
  }
  if (verdict === "accumulate") {
    return isOwned
      ? tr("Constructive setup for gradual DCA.", "إعداد إيجابي للتعزيز التدريجي.")
      : tr("Reasonable starter entry near support.", "نقطة دخول جزئية مناسبة قرب الدعم.");
  }
  if (verdict === "take_profit") {
    return isOwned
      ? tr(
          "Extended above targets — consider locking partial profit.",
          "السعر ممتد فوق الأهداف — فكّر في جني أرباح جزئي.",
        )
      : tr(
          "Overextended short-term — wait for a pullback.",
          "متضخم قصير الأجل — انتظر تراجع السعر.",
        );
  }
  if (verdict === "sell") {
    return isOwned
      ? tr(
          "Multiple caution flags active — review exposure or stop-loss.",
          "عدة إشارات تحذيرية — راجع الوزن أو وقف الخسارة.",
        )
      : tr("Unfavorable entry — risk outweighs reward.", "دخول غير مناسب حالياً — المخاطرة مرتفعة.");
  }
  return tr("Hold position and monitor trend.", "احتفظ بالمركز وتابع الاتجاه.");
}

export function buildRadarAlerts(
  evaluatedHoldings: EvaluatedHolding[],
  evaluatedWatchlist: EvaluatedWatchlist[],
  maxSingleAssetPct: number,
  tr: TranslateFn,
  isRtl = false,
): RadarAlert[] {
  const alerts: RadarAlert[] = [];

  for (const eh of evaluatedHoldings) {
    if (eh.isClosed) continue;
    if (eh.marketAnalysis) {
      const v = eh.marketAnalysis.verdict;
      if (v === "strong_buy" || v === "take_profit" || v === "sell") {
        alerts.push({
          id: `h-${eh.holding.id}`,
          kind: "holding",
          targetId: eh.holding.id,
          symbol: eh.holding.symbol,
          name: eh.holding.name,
          badge: getLocalizedVerdictLabel(v, true, isRtl, true),
          badgeClass: VERDICT_META[v].badgeClass,
          reason: localizedMarketReason(v, true, tr),
        });
      } else if (eh.weightPct > maxSingleAssetPct) {
        alerts.push({
          id: `cap-${eh.holding.id}`,
          kind: "holding",
          targetId: eh.holding.id,
          symbol: eh.holding.symbol,
          name: eh.holding.name,
          badge: tr("Overweight", "تركّز مرتفع"),
          badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
          reason: tr(
            `Represents ${eh.weightPct.toFixed(1)}% of portfolio (above ${maxSingleAssetPct}% cap).`,
            `يمثّل ${eh.weightPct.toFixed(1)}% من المحفظة (أعلى من حد ${maxSingleAssetPct}%).`,
          ),
        });
      }
    } else if (eh.cdAnalysis && (eh.cdAnalysis.isMatured || eh.cdAnalysis.isMaturingSoon)) {
      alerts.push({
        id: `cd-${eh.holding.id}`,
        kind: "holding",
        targetId: eh.holding.id,
        symbol: eh.holding.symbol,
        name: eh.holding.name,
        badge: eh.cdAnalysis.isMatured
          ? tr("Matured", "مستحقة")
          : tr(
              `${eh.cdAnalysis.daysRemaining}d to Maturity`,
              `${eh.cdAnalysis.daysRemaining} يوم للاستحقاق`,
            ),
        badgeClass: "bg-up/15 text-up border-up/30",
        reason: eh.cdAnalysis.actionSummary,
      });
    }
  }

  for (const ew of evaluatedWatchlist) {
    if (
      ew.hitTargetEntry ||
      (ew.analysis &&
        (ew.analysis.verdict === "strong_buy" || ew.analysis.verdict === "accumulate"))
    ) {
      alerts.push({
        id: `w-${ew.item.id}`,
        kind: "watchlist",
        targetId: ew.item.id,
        symbol: ew.item.symbol,
        name: ew.item.name,
        badge: ew.hitTargetEntry
          ? tr("Target Entry Hit", "وصل لسعر الشراء")
          : ew.analysis
            ? getLocalizedVerdictLabel(ew.analysis.verdict, false, isRtl, true)
            : tr("Analyzing", "قيد التحليل"),
        badgeClass: ew.analysis
          ? VERDICT_META[ew.analysis.verdict].badgeClass
          : "bg-up/15 text-up border-up/30",
        reason: ew.hitTargetEntry
          ? tr("Reached your target entry price.", "وصل إلى سعر الشراء المستهدف.")
          : ew.analysis
            ? localizedMarketReason(ew.analysis.verdict, false, tr)
            : tr("Tracking live price.", "متابعة السعر المباشر."),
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
  const active = evaluatedHoldings.filter((e) => !e.isClosed);
  return classes.map((cls) => {
    const currentVal = active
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
