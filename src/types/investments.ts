export type InvestmentAssetClass =
  | "egx_stock"
  | "global_stock"
  | "gold"
  | "fixed_income"
  | "crypto";

export type RiskProfile = "conservative" | "balanced" | "aggressive";

export type GoldSubtype = "gold_24k" | "gold_21k" | "gold_18k" | "gold_fund";

export type PayoutFrequency =
  | "monthly"
  | "quarterly"
  | "semiannual"
  | "maturity";

export type SignalVerdict =
  | "strong_buy"
  | "accumulate"
  | "hold"
  | "take_profit"
  | "sell";

export interface CandlePoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketQuoteCache {
  symbol: string;
  name: string;
  currency: string;
  exchange: string;
  price: number;
  previousClose: number;
  change: number;
  changePercent: number;
  dayHigh: number;
  dayLow: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  volume: number;
  candles: CandlePoint[];
  updatedAt: string;
}

export interface EgyptGoldProductQuote {
  id: string; // e.g. "coin_8g", "coin_4g", "coin_2g", "bar_1g", "bar_5g", "bar_10g"
  kind: "bar" | "coin";
  karat: 24 | 21;
  grams: number;
  nameAr: string;
  buyPrice: number; // سعر العملة أو السبيكة شامل المصنعية
  gramSellPrice: number; // سعر الجرام بيع
  gramBuyPrice: number; // سعر الجرام شراء
  makingChargePerGram: number; // سعر المصنعية للجرام
  cashbackPerGram: number; // الكاش باك للجرام
  resaleSealedPrice: number; // سعر إعادة البيع بالغلاف
  resaleUnsealedPrice: number; // سعر إعادة البيع بدون غلاف
}

export interface EgyptGoldMarketData {
  source: "sabayekegypt";
  karats: {
    k24: { sell: number; buy: number };
    k22?: { sell: number; buy: number };
    k21: { sell: number; buy: number };
    k18: { sell: number; buy: number };
  };
  goldDollarEgp?: number;
  bankDollarEgp?: number;
  products: Record<string, EgyptGoldProductQuote>;
  updatedAt: string;
}

export interface GoldFxSnapshot {
  usdEgp: number;
  eurEgp: number;
  gbpEgp?: number;
  sarEgp: number;
  aedEgp?: number;
  goldOunceUsd: number;
  goldChangePercent: number;
  gold24kEgp: number;
  gold21kEgp: number;
  gold18kEgp: number;
  fiftyTwoWeekHigh24k: number;
  fiftyTwoWeekLow24k: number;
  candles24kEgp: CandlePoint[];
  egyptMarket?: EgyptGoldMarketData;
  updatedAt: string;
}

export interface InvestmentTradeLot {
  id: string;
  type: "buy" | "sell" | "dividend";
  quantity: number;
  price: number;
  fee?: number;
  date: string;
  note?: string;
  realizedPnl?: number;
}

export interface FixedIncomeDetails {
  institution: string; // e.g., NBE, Banque Misr, CIB, AZ-Savings
  principal: number;
  annualYieldPct: number; // e.g., 23.5
  payoutFrequency: PayoutFrequency;
  startDate: string; // YYYY-MM-DD
  termMonths: number; // e.g., 12 or 36
  isAutoRenew?: boolean;
}

export interface InvestmentHolding {
  id: string;
  assetClass: InvestmentAssetClass;
  symbol: string; // e.g. COMI.CA, AAPL, BTC-USD, GOLD_21K, AZ_GOLD, CD_NBE_1
  name: string;
  currency: string; // EGP, USD, EUR, SAR
  quantity: number; // shares, grams, coins, or 1 for CD
  avgCost: number; // per unit in asset currency (or principal for CD)
  manualPrice?: number; // optional user override (useful for local gold funds / offline)
  goldSubtype?: GoldSubtype;
  goldProductId?: string; // e.g. "coin_8g", "bar_10g"
  fixedIncome?: FixedIncomeDetails;
  lots: InvestmentTradeLot[];
  realizedPnl: number;
  dividendsReceived: number;
  targetExitPrice?: number;
  notes?: string;
  createdAt: string;
}

export interface WatchlistItem {
  id: string;
  assetClass: Exclude<InvestmentAssetClass, "fixed_income">;
  symbol: string;
  name: string;
  currency: string;
  goldSubtype?: GoldSubtype;
  goldProductId?: string;
  targetBuyPrice?: number;
  notes?: string;
  createdAt: string;
}

export interface TargetAllocation {
  egx_stock: number;
  global_stock: number;
  gold: number;
  fixed_income: number;
  crypto: number;
}

export interface InvestorProfile {
  riskProfile: RiskProfile;
  horizonYears: number;
  displayCurrency: "EGP" | "USD";
  maxSingleAssetPct: number; // e.g. 20%
  goldLocalPremiumPct: number; // Egypt local bullion premium/spread %
  inflationRatePct: number; // Reference annual inflation % for real yield check
  includeEgxFees?: boolean; // Factor EGX brokerage/MCDR/FRA fees (~0.30% per side) into net P/L & break-even
  egxFeeRatePct?: number; // Default 0.30% per trade side (Thndr / EGX)
  gold21kAlertBelow?: number; // Smart alert when Egypt 21K gram drops to or below this EGP price
  gold21kAlertAbove?: number; // Smart alert when Egypt 21K gram rises to or above this EGP price
  alertsEnabled?: boolean; // Enable local smart price & CD maturity notifications
  targetAllocation: TargetAllocation;
  onboardingCompleted: boolean;
}

export interface TechnicalMetrics {
  rsi14: number | null;
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  ema12: number | null;
  ema26: number | null;
  macd: number | null;
  macdSignal: number | null;
  macdHistogram: number | null;
  macdSlopePositive: boolean;
  bbUpper: number | null;
  bbMiddle: number | null;
  bbLower: number | null;
  bbPercentB: number | null; // 0 = lower band, 1 = upper band
  atr14: number | null;
  atrPercent: number | null;
  volumeRatio20: number | null; // latest vol / 20D avg vol
  supportLevel: number;
  resistanceLevel: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  range52Position: number; // 0..100%
  maxDrawdownPct: number;
  trendDirection: "uptrend" | "sideways" | "downtrend";
  volatilityTier: "low" | "moderate" | "high";
}

export interface AssetDecisionAnalysis {
  verdict: SignalVerdict;
  verdictLabel: string;
  score: number; // -100 .. +100
  confidence: number; // 0 .. 100
  hasEnoughHistory: boolean;
  dataPointsCount: number;
  currentPrice: number;
  buyZone: [number, number];
  target1: number;
  target2: number;
  stopLoss: number;
  riskRewardRatio: number; // Reward to Target 1 vs Risk to Stop-Loss
  distanceToBuyZonePct: number; // <= 0 means inside or below buy zone
  bullishFactors: string[];
  bearishFactors: string[];
  actionSummary: string;
  suggestedPlan: string;
  metrics: TechnicalMetrics;
}

export interface FixedIncomeAnalysis {
  principal: number;
  annualYieldPct: number;
  monthlyIncome: number;
  totalInterestAtMaturity: number;
  accruedInterestToDate: number;
  maturityDate: string;
  daysElapsed: number;
  daysRemaining: number;
  totalDays: number;
  progressPct: number;
  realYieldPct: number;
  isMatured: boolean;
  isMaturingSoon: boolean;
  verdictLabel: string;
  actionSummary: string;
  highlights: string[];
  cautions: string[];
}

export interface MarketSearchResult {
  symbol: string;
  egxCode?: string;
  name: string;
  nameAr?: string;
  exchange: string;
  quoteType: string;
  currency: string;
  assetClass: "egx_stock" | "global_stock" | "gold" | "crypto";
}

export const ASSET_CLASS_META: Record<
  InvestmentAssetClass,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  egx_stock: {
    label: "Egyptian Stocks (EGX)",
    shortLabel: "EGX",
    color: "#3b82f6",
    description: "Cairo Exchange equities (.CA)",
  },
  global_stock: {
    label: "Global Stocks & ETFs",
    shortLabel: "Global",
    color: "#8b5cf6",
    description: "US & international equities / ETFs",
  },
  gold: {
    label: "Gold & Gold Funds",
    shortLabel: "Gold",
    color: "#f59e0b",
    description: "24K / 21K / 18K bullion & gold funds",
  },
  fixed_income: {
    label: "Certificates & Fixed Income",
    shortLabel: "CDs / Fixed",
    color: "#10b981",
    description: "Bank CDs, time deposits & money market",
  },
  crypto: {
    label: "Crypto Assets",
    shortLabel: "Crypto",
    color: "#06b6d4",
    description: "Digital currencies & tokens",
  },
};

export const RISK_PROFILE_PRESETS: Record<
  RiskProfile,
  {
    label: string;
    subtitle: string;
    maxSingleAssetPct: number;
    targetAllocation: TargetAllocation;
  }
> = {
  conservative: {
    label: "Conservative",
    subtitle: "Capital protection, tight stop-losses, early profit-taking",
    maxSingleAssetPct: 15,
    targetAllocation: {
      fixed_income: 45,
      gold: 30,
      egx_stock: 15,
      global_stock: 10,
      crypto: 0,
    },
  },
  balanced: {
    label: "Balanced",
    subtitle: "Steady growth with disciplined DCA entries & staged exits",
    maxSingleAssetPct: 20,
    targetAllocation: {
      egx_stock: 30,
      global_stock: 20,
      gold: 20,
      fixed_income: 25,
      crypto: 5,
    },
  },
  aggressive: {
    label: "Aggressive",
    subtitle: "Higher equity & momentum tolerance, wider stops & extended targets",
    maxSingleAssetPct: 30,
    targetAllocation: {
      egx_stock: 35,
      global_stock: 30,
      gold: 15,
      fixed_income: 5,
      crypto: 15,
    },
  },
};
