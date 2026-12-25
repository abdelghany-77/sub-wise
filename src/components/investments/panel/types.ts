import type {
  AssetDecisionAnalysis,
  CandlePoint,
  FixedIncomeAnalysis,
  InvestmentAssetClass,
  InvestmentHolding,
  RiskProfile,
  WatchlistItem,
} from "../../../types/investments";
import type { ASSET_CLASS_META } from "../../../types/investments";

export type SubTab = "holdings" | "gold" | "watchlist" | "analytics";
export type HoldingGroupFilter = "all" | "stocks" | "gold" | "other";
export type HoldingSortKey = "value" | "pnl_pct" | "today_pct" | "weight";

export type TranslateFn = (en: string, ar: string) => string;

export interface EvaluatedHolding {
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
  accruedInterestDisplay: number;
  isClosed: boolean;
  weightPct: number;
  marketAnalysis: AssetDecisionAnalysis | null;
  cdAnalysis: FixedIncomeAnalysis | null;
}

export interface EvaluatedWatchlist {
  item: WatchlistItem;
  livePrice: number;
  changePercent: number;
  candles: CandlePoint[];
  isLive: boolean;
  analysis: AssetDecisionAnalysis | null;
  hitTargetEntry: boolean;
}

export interface GroupSubtotal {
  count: number;
  value: number;
  cost: number;
  pnl: number;
  pnlPct: number;
  pctOfTotal: number;
}

export interface GoldGroupSubtotal extends GroupSubtotal {
  totalGrams: number;
}

export interface GroupTotals {
  stocks: GroupSubtotal;
  gold: GoldGroupSubtotal;
  other: GroupSubtotal;
}

export interface PortfolioTotals {
  totalValue: number;
  totalCost: number;
  totalUnrealized: number;
  totalUnrealizedPct: number;
  totalTodayChange: number;
  totalRealized: number;
  totalDividends: number;
  totalAccruedInterest: number;
  totalReturn: number;
  totalReturnPct: number;
  monthlyPassiveDisplay: number;
  anyEgxFeesApplied: boolean;
  activeCount: number;
  closedCount: number;
}

export interface RadarAlert {
  id: string;
  kind: "holding" | "watchlist";
  targetId: string;
  symbol: string;
  name: string;
  badge: string;
  badgeClass: string;
  reason: string;
}

export interface AllocationRow {
  assetClass: InvestmentAssetClass;
  meta: (typeof ASSET_CLASS_META)[InvestmentAssetClass];
  currentVal: number;
  actualPct: number;
  targetPct: number;
  deltaVal: number;
}

export function getRiskLabel(rk: RiskProfile, tr: TranslateFn): string {
  return rk === "conservative"
    ? tr("Conservative", "متحفّظ")
    : rk === "aggressive"
      ? tr("Aggressive", "جريء")
      : tr("Balanced", "متوازن");
}

export function getAssetClassLabel(cls: InvestmentAssetClass, tr: TranslateFn): string {
  return cls === "egx_stock"
    ? tr("EGX", "البورصة المصرية")
    : cls === "global_stock"
      ? tr("Global", "أسهم عالمية")
      : cls === "gold"
        ? tr("Gold", "الذهب")
        : cls === "fixed_income"
          ? tr("CDs / Fixed", "شهادات بنكية")
          : tr("Crypto", "عملات رقمية");
}
