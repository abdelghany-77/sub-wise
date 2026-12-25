import { DEFAULT_EGX_FEE_RATE_PCT } from "../../lib/egxFees";
import type { SmartInvestmentAlert } from "../../lib/NotificationService";
import {
  RISK_PROFILE_PRESETS,
  type CandlePoint,
  type FixedIncomeDetails,
  type GoldFxSnapshot,
  type GoldSubtype,
  type InvestmentAssetClass,
  type InvestmentHolding,
  type InvestorProfile,
  type MarketQuoteCache,
  type RiskProfile,
  type WatchlistItem,
} from "../../types/investments";

export interface InvestmentsSnapshot {
  profile: InvestorProfile;
  holdings: InvestmentHolding[];
  watchlist: WatchlistItem[];
}

export interface InvestmentsState {
  profile: InvestorProfile;
  holdings: InvestmentHolding[];
  watchlist: WatchlistItem[];
  quotes: Record<string, MarketQuoteCache>;
  goldFx: GoldFxSnapshot | null;
  egx30Candles: CandlePoint[];
  isRefreshing: boolean;
  lastRefreshAt: string | null;
  symbolErrors: Record<string, string>;

  // Profile
  updateProfile: (patch: Partial<InvestorProfile>) => void;
  applyRiskProfilePreset: (risk: RiskProfile) => void;

  // Holdings CRUD
  addHolding: (input: {
    assetClass: InvestmentAssetClass;
    symbol: string;
    name: string;
    currency: string;
    quantity: number;
    avgCost: number;
    date?: string;
    goldSubtype?: GoldSubtype;
    goldProductId?: string;
    fixedIncome?: FixedIncomeDetails;
    manualPrice?: number;
    targetExitPrice?: number;
    notes?: string;
  }) => string;
  updateHolding: (id: string, patch: Partial<InvestmentHolding>) => void;
  deleteHolding: (id: string) => void;
  recordTrade: (
    holdingId: string,
    trade: {
      type: "buy" | "sell" | "dividend";
      quantity: number;
      price: number;
      fee?: number;
      date: string;
      note?: string;
    },
  ) => void;
  deleteTradeLot: (holdingId: string, lotId: string) => void;

  // Watchlist CRUD
  addToWatchlist: (input: Omit<WatchlistItem, "id" | "createdAt">) => string;
  updateWatchlistItem: (id: string, patch: Partial<WatchlistItem>) => void;
  removeFromWatchlist: (id: string) => void;
  convertWatchlistToHolding: (
    watchlistId: string,
    quantity: number,
    buyPrice: number,
    date?: string,
  ) => string | null;

  // Live Market Sync (STRICTLY fetches only user's own holdings & watchlist symbols)
  refreshAllMarketData: (force?: boolean) => Promise<{ updated: number; failed: number }>;
  refreshSingleSymbol: (symbol: string, force?: boolean) => Promise<boolean>;
  fetchEgx30Benchmark: () => Promise<void>;
  evaluateSmartAlerts: () => Promise<SmartInvestmentAlert[]>;
  setGoldFxSnapshot: (snap: GoldFxSnapshot) => void;
  setQuoteCache: (quote: MarketQuoteCache) => void;

  // Helpers & Backup
  getLiveAssetPriceAndCandles: (item: {
    assetClass: InvestmentAssetClass;
    symbol: string;
    currency: string;
    goldSubtype?: GoldSubtype;
    goldProductId?: string;
    manualPrice?: number;
    avgCost?: number;
    fixedIncome?: FixedIncomeDetails;
  }) => {
    price: number;
    changePercent: number;
    candles: CandlePoint[];
    fiftyTwoWeekHigh?: number;
    fiftyTwoWeekLow?: number;
    isLive: boolean;
    updatedAt?: string;
  };
  convertToDisplayCurrency: (amount: number, fromCurrency: string) => number;
  exportSnapshot: () => InvestmentsSnapshot;
  importSnapshot: (snap: Partial<InvestmentsSnapshot>) => void;
  resetPortfolio: () => void;
}

export const DEFAULT_PROFILE: InvestorProfile = {
  riskProfile: "balanced",
  horizonYears: 5,
  displayCurrency: "EGP",
  maxSingleAssetPct: RISK_PROFILE_PRESETS.balanced.maxSingleAssetPct,
  goldLocalPremiumPct: 0,
  inflationRatePct: 18,
  includeEgxFees: true,
  egxFeeRatePct: DEFAULT_EGX_FEE_RATE_PCT,
  alertsEnabled: true,
  targetAllocation: { ...RISK_PROFILE_PRESETS.balanced.targetAllocation },
  onboardingCompleted: false,
};
