import { calculateEgxNetMetrics, type EgxNetMetrics } from "../../../lib/egxFees";
import type {
  CandlePoint,
  InvestmentAssetClass,
  InvestmentHolding,
} from "../../../types/investments";

export function computePositionMetrics(params: {
  holding?: InvestmentHolding | null;
  livePrice?: number | null;
  currency?: string;
  isFixed: boolean;
  egxFeeRatePct?: number;
  includeEgxFees: boolean;
  totalPortfolioDisplayValue: number;
  convertToDisplayCurrency: (amount: number, currency: string) => number;
}): {
  egxNet: EgxNetMetrics | null;
  currentValNative: number;
  costBasisNative: number;
  unrealizedPnlNative: number;
  unrealizedPnlPct: number;
  currentValDisplay: number;
  portfolioWeightPct: number;
} {
  const {
    holding,
    livePrice,
    currency,
    isFixed,
    egxFeeRatePct,
    includeEgxFees,
    totalPortfolioDisplayValue,
    convertToDisplayCurrency,
  } = params;

  const egxNet =
    holding && livePrice !== null && livePrice !== undefined && holding.assetClass === "egx_stock"
      ? calculateEgxNetMetrics({
          quantity: holding.quantity,
          avgCost: holding.avgCost,
          livePrice,
          feeRatePct: egxFeeRatePct,
          includeFees: includeEgxFees,
        })
      : null;

  const currentValNative =
    holding && livePrice !== null && livePrice !== undefined
      ? isFixed
        ? holding.fixedIncome?.principal ?? holding.avgCost
        : holding.quantity * livePrice
      : 0;
  const costBasisNative = holding
    ? isFixed
      ? holding.fixedIncome?.principal ?? holding.avgCost
      : holding.quantity * holding.avgCost
    : 0;
  const unrealizedPnlNative = egxNet?.feesApplied
    ? egxNet.netPnl
    : currentValNative - costBasisNative;
  const unrealizedPnlPct = egxNet?.feesApplied
    ? egxNet.netPnlPct
    : costBasisNative > 0
      ? (unrealizedPnlNative / costBasisNative) * 100
      : 0;

  const currentValDisplay = currency
    ? convertToDisplayCurrency(currentValNative, currency)
    : 0;
  const portfolioWeightPct =
    totalPortfolioDisplayValue > 0 && holding
      ? (currentValDisplay / totalPortfolioDisplayValue) * 100
      : 0;

  return {
    egxNet,
    currentValNative,
    costBasisNative,
    unrealizedPnlNative,
    unrealizedPnlPct,
    currentValDisplay,
    portfolioWeightPct,
  };
}

export type ChartRange = "1M" | "3M" | "6M" | "1Y";

export type TranslateFn = (en: string, ar: string) => string;

export interface ChartDatum {
  date: string;
  fullDate: string;
  close: number;
}

export interface SimulationResult {
  qtyDelta: number;
  priceUsed: number;
  newQty: number;
  newAvg: number;
  newWeight: number;
  breakEvenChangePct: number;
  realizedPreview: number;
  exceedsCap: boolean;
}

export function sliceChartData(
  candlesInput: CandlePoint[] | undefined,
  chartRange: ChartRange,
): ChartDatum[] {
  const candles = Array.isArray(candlesInput) ? candlesInput : [];
  if (candles.length === 0) return [];
  const sliceMap: Record<ChartRange, number> = {
    "1M": 22,
    "3M": 66,
    "6M": 132,
    "1Y": 260,
  };
  const count = sliceMap[chartRange];
  return candles.slice(-count).map((c) => ({
    date: c.date.slice(5), // MM-DD
    fullDate: c.date,
    close: c.close,
  }));
}

export function computeTradeSimulation(params: {
  holding: InvestmentHolding | null | undefined;
  livePrice: number | null;
  isFixed: boolean;
  simPrice: string;
  simAmount: string;
  simAction: "buy" | "sell";
  convertToDisplayCurrency: (amount: number, currency: string) => number;
  currentValDisplay: number;
  totalPortfolioDisplayValue: number;
  maxSingleAssetPct: number;
}): SimulationResult | null {
  const {
    holding,
    livePrice,
    isFixed,
    simPrice,
    simAmount,
    simAction,
    convertToDisplayCurrency,
    currentValDisplay,
    totalPortfolioDisplayValue,
    maxSingleAssetPct,
  } = params;

  if (!holding || livePrice === null || isFixed) return null;
  const p = parseFloat(simPrice) || livePrice;
  const amt = parseFloat(simAmount);
  if (!Number.isFinite(amt) || amt <= 0 || p <= 0) return null;

  if (simAction === "buy") {
    const addedQty = amt / p;
    const newQty = holding.quantity + addedQty;
    const newTotalCost = holding.quantity * holding.avgCost + amt;
    const newAvg = newQty > 0 ? newTotalCost / newQty : holding.avgCost;
    const addedDisplay = convertToDisplayCurrency(amt, holding.currency);
    const newWeight =
      totalPortfolioDisplayValue + addedDisplay > 0
        ? ((currentValDisplay + addedDisplay) /
            (totalPortfolioDisplayValue + addedDisplay)) *
          100
        : 100;
    const breakEvenChangePct =
      livePrice > 0 ? ((newAvg - livePrice) / livePrice) * 100 : 0;

    return {
      qtyDelta: addedQty,
      priceUsed: p,
      newQty,
      newAvg,
      newWeight,
      breakEvenChangePct,
      realizedPreview: 0,
      exceedsCap: newWeight > maxSingleAssetPct,
    };
  }

  const sellQty = Math.min(holding.quantity, amt / p);
  const newQty = Math.max(0, holding.quantity - sellQty);
  const realizedPreview = (p - holding.avgCost) * sellQty;
  const reducedDisplay = convertToDisplayCurrency(
    sellQty * livePrice,
    holding.currency,
  );
  const remainingTotal = Math.max(1, totalPortfolioDisplayValue - reducedDisplay);
  const newWeight = ((currentValDisplay - reducedDisplay) / remainingTotal) * 100;

  return {
    qtyDelta: sellQty,
    priceUsed: p,
    newQty,
    newAvg: holding.avgCost,
    newWeight: Math.max(0, newWeight),
    breakEvenChangePct: 0,
    realizedPreview,
    exceedsCap: false,
  };
}

export function getDecisionAssetClassLabel(
  assetClass: InvestmentAssetClass,
  tr: TranslateFn,
): string {
  return assetClass === "egx_stock"
    ? tr("Egyptian Stock (EGX)", "أسهم البورصة المصرية")
    : assetClass === "global_stock"
      ? tr("Global Stock / ETF", "أسهم عالمية / صناديق")
      : assetClass === "gold"
        ? tr("Gold & Bullion", "ذهب وسبائك")
        : assetClass === "fixed_income"
          ? tr("Bank CD / Fixed Income", "شهادات بنكية / دخل ثابت")
          : tr("Cryptocurrency", "عملات رقمية");
}

export function getTrendLabel(dir: string, tr: TranslateFn): string {
  return dir === "uptrend"
    ? tr("Uptrend", "صاعد")
    : dir === "downtrend"
      ? tr("Downtrend", "هابط")
      : tr("Sideways", "عرضي");
}

export function getVolatilityLabel(tier: string, tr: TranslateFn): string {
  return tier === "low"
    ? tr("Low", "منخفض")
    : tier === "high"
      ? tr("High", "مرتفع")
      : tr("Medium", "متوسط");
}

export function getProfileLabel(risk: string, tr: TranslateFn): string {
  return risk === "conservative"
    ? tr("Conservative", "متحفظ")
    : risk === "aggressive"
      ? tr("Aggressive", "جريء")
      : tr("Balanced", "متوازن");
}

export function getLotTypeLabel(type: string, tr: TranslateFn): string {
  return type === "buy"
    ? tr("Buy", "شراء")
    : type === "sell"
      ? tr("Sell", "بيع")
      : tr("Dividend", "توزيعات");
}
