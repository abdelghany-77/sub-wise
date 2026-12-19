import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { safeStorage } from "../lib/safeStorage";
import { generateId, todayISO } from "../lib/utils";
import {
  isValidGoldFxSnapshot,
  isValidMarketQuote,
} from "../lib/marketClient";
import { resolveEgyptGoldProductId } from "../lib/egyptGoldParser";
import { isEgxSymbol } from "../lib/egxTradingView";
import { DEFAULT_EGX_FEE_RATE_PCT } from "../lib/egxFees";
import {
  NotificationService,
  type SmartInvestmentAlert,
} from "../lib/NotificationService";
import { useToastStore } from "./useToastStore";
import {
  RISK_PROFILE_PRESETS,
  type CandlePoint,
  type FixedIncomeDetails,
  type GoldFxSnapshot,
  type GoldSubtype,
  type InvestmentAssetClass,
  type InvestmentHolding,
  type InvestmentTradeLot,
  type InvestorProfile,
  type MarketQuoteCache,
  type RiskProfile,
  type WatchlistItem,
} from "../types/investments";

export interface InvestmentsSnapshot {
  profile: InvestorProfile;
  holdings: InvestmentHolding[];
  watchlist: WatchlistItem[];
}

interface InvestmentsState {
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

const DEFAULT_PROFILE: InvestorProfile = {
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

function goldSubtypeRatio(subtype?: GoldSubtype): number {
  if (subtype === "gold_21k") return 21 / 24;
  if (subtype === "gold_18k") return 18 / 24;
  return 1; // gold_24k or gold_fund
}

export const useInvestmentsStore = create<InvestmentsState>()(
  persist(
    (set, get) => ({
      profile: DEFAULT_PROFILE,
      // Starts strictly EMPTY — user adds ONLY the stocks & assets they own or watch
      holdings: [],
      watchlist: [],
      quotes: {},
      goldFx: null,
      egx30Candles: [],
      isRefreshing: false,
      lastRefreshAt: null,
      symbolErrors: {},

      updateProfile: (patch) =>
        set((state) => ({
          profile: { ...state.profile, ...patch },
        })),

      applyRiskProfilePreset: (risk) =>
        set((state) => {
          const preset = RISK_PROFILE_PRESETS[risk];
          return {
            profile: {
              ...state.profile,
              riskProfile: risk,
              maxSingleAssetPct: preset.maxSingleAssetPct,
              targetAllocation: { ...preset.targetAllocation },
            },
          };
        }),

      addHolding: (input) => {
        const id = generateId();
        const date = input.date || todayISO();
        const isFixed = input.assetClass === "fixed_income";
        const initialLot: InvestmentTradeLot = {
          id: generateId(),
          type: "buy",
          quantity: isFixed ? 1 : input.quantity,
          price: isFixed ? (input.fixedIncome?.principal ?? input.avgCost) : input.avgCost,
          date,
          note: "Initial position",
        };
        const holding: InvestmentHolding = {
          id,
          assetClass: input.assetClass,
          symbol: input.symbol.trim().toUpperCase(),
          name: input.name.trim(),
          currency: input.currency.trim().toUpperCase() || "EGP",
          quantity: isFixed ? 1 : input.quantity,
          avgCost: isFixed ? (input.fixedIncome?.principal ?? input.avgCost) : input.avgCost,
          manualPrice: input.manualPrice,
          goldSubtype: input.goldSubtype,
          goldProductId: input.goldProductId,
          fixedIncome: input.fixedIncome,
          lots: [initialLot],
          realizedPnl: 0,
          dividendsReceived: 0,
          targetExitPrice: input.targetExitPrice,
          notes: input.notes?.trim() || undefined,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          holdings: [holding, ...state.holdings],
          profile: { ...state.profile, onboardingCompleted: true },
        }));

        // Immediately fetch live quote & candles for this newly added symbol
        if (
          input.assetClass === "egx_stock" ||
          input.assetClass === "global_stock" ||
          input.assetClass === "crypto"
        ) {
          void get().refreshSingleSymbol(holding.symbol);
        } else if (input.assetClass === "gold") {
          if (holding.goldSubtype === "gold_fund" && !holding.symbol.startsWith("GOLD_") && holding.symbol !== "AZ_GOLD") {
            void get().refreshSingleSymbol(holding.symbol);
          }
          void get().refreshAllMarketData(false);
        }
        return id;
      },

      updateHolding: (id, patch) =>
        set((state) => ({
          holdings: state.holdings.map((h) =>
            h.id === id ? { ...h, ...patch } : h,
          ),
        })),

      deleteHolding: (id) =>
        set((state) => ({
          holdings: state.holdings.filter((h) => h.id !== id),
        })),

      recordTrade: (holdingId, trade) =>
        set((state) => ({
          holdings: state.holdings.map((h) => {
            if (h.id !== holdingId) return h;
            const fee = trade.fee ?? 0;

            if (trade.type === "buy") {
              const totalOldCost = h.quantity * h.avgCost;
              const addedCost = trade.quantity * trade.price + fee;
              const newQty = h.quantity + trade.quantity;
              const newAvg = newQty > 0 ? (totalOldCost + addedCost) / newQty : h.avgCost;
              const lot: InvestmentTradeLot = {
                id: generateId(),
                type: "buy",
                quantity: trade.quantity,
                price: trade.price,
                fee: fee || undefined,
                date: trade.date,
                note: trade.note,
              };
              const existingLots = Array.isArray(h.lots) ? h.lots : [];
              return {
                ...h,
                quantity: Number(newQty.toFixed(6)),
                avgCost: Number(newAvg.toFixed(4)),
                lots: [lot, ...existingLots],
              };
            }

            if (trade.type === "sell") {
              const sellQty = Math.min(h.quantity, trade.quantity);
              const pnl = (trade.price - h.avgCost) * sellQty - fee;
              const newQty = Math.max(0, h.quantity - sellQty);
              const lot: InvestmentTradeLot = {
                id: generateId(),
                type: "sell",
                quantity: sellQty,
                price: trade.price,
                fee: fee || undefined,
                date: trade.date,
                note: trade.note,
                realizedPnl: Number(pnl.toFixed(2)),
              };
              const existingLots = Array.isArray(h.lots) ? h.lots : [];
              return {
                ...h,
                quantity: Number(newQty.toFixed(6)),
                realizedPnl: Number((h.realizedPnl + pnl).toFixed(2)),
                lots: [lot, ...existingLots],
              };
            }

            // Dividend / Coupon payout
            const amount = trade.price * Math.max(1, trade.quantity);
            const lot: InvestmentTradeLot = {
              id: generateId(),
              type: "dividend",
              quantity: trade.quantity,
              price: trade.price,
              date: trade.date,
              note: trade.note,
            };
            const existingLots = Array.isArray(h.lots) ? h.lots : [];
            return {
              ...h,
              dividendsReceived: Number((h.dividendsReceived + amount).toFixed(2)),
              lots: [lot, ...existingLots],
            };
          }),
        })),

      addToWatchlist: (input) => {
        const id = generateId();
        const sym = input.symbol.trim().toUpperCase();
        // Prevent duplicates in watchlist
        const existing = get().watchlist.find((w) => w.symbol === sym);
        if (existing) {
          get().updateWatchlistItem(existing.id, {
            targetBuyPrice: input.targetBuyPrice ?? existing.targetBuyPrice,
            notes: input.notes ?? existing.notes,
          });
          return existing.id;
        }
        const item: WatchlistItem = {
          ...input,
          id,
          symbol: sym,
          name: input.name.trim(),
          currency: input.currency.trim().toUpperCase() || "EGP",
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          watchlist: [item, ...state.watchlist],
          profile: { ...state.profile, onboardingCompleted: true },
        }));

        if (
          item.assetClass === "egx_stock" ||
          item.assetClass === "global_stock" ||
          item.assetClass === "crypto"
        ) {
          void get().refreshSingleSymbol(item.symbol);
        } else if (item.assetClass === "gold") {
          void get().refreshAllMarketData(false);
        }
        return id;
      },

      updateWatchlistItem: (id, patch) =>
        set((state) => ({
          watchlist: state.watchlist.map((w) =>
            w.id === id ? { ...w, ...patch } : w,
          ),
        })),

      removeFromWatchlist: (id) =>
        set((state) => ({
          watchlist: state.watchlist.filter((w) => w.id !== id),
        })),

      convertWatchlistToHolding: (watchlistId, quantity, buyPrice, date) => {
        const item = get().watchlist.find((w) => w.id === watchlistId);
        if (!item) return null;
        const holdingId = get().addHolding({
          assetClass: item.assetClass,
          symbol: item.symbol,
          name: item.name,
          currency: item.currency,
          quantity,
          avgCost: buyPrice,
          date: date || todayISO(),
          goldSubtype: item.goldSubtype,
          goldProductId: item.goldProductId,
          notes: item.notes,
        });
        get().removeFromWatchlist(watchlistId);
        return holdingId;
      },

      setGoldFxSnapshot: (snap) => {
        if (!isValidGoldFxSnapshot(snap)) return;
        set({ goldFx: snap, lastRefreshAt: new Date().toISOString() });
      },

      setQuoteCache: (quote) => {
        if (!isValidMarketQuote(quote)) return;
        const sym = quote.symbol.trim().toUpperCase();
        set((state) => {
          const nextErrors = { ...state.symbolErrors };
          delete nextErrors[sym];
          return {
            quotes: { ...state.quotes, [sym]: quote },
            symbolErrors: nextErrors,
            lastRefreshAt: new Date().toISOString(),
          };
        });
      },

      refreshSingleSymbol: async (symbol, force = false) => {
        const sym = symbol.trim().toUpperCase();
        if (!sym) return false;
        try {
          const { fetchSymbolChart } = await import("../lib/marketClient");
          const quote = await fetchSymbolChart(sym, "1y", force);
          if (!isValidMarketQuote(quote)) {
            throw new Error(`Invalid market response for ${sym}`);
          }
          set((state) => {
            const nextErrors = { ...state.symbolErrors };
            delete nextErrors[sym];
            return {
              quotes: { ...state.quotes, [sym]: quote },
              symbolErrors: nextErrors,
              lastRefreshAt: new Date().toISOString(),
            };
          });
          return true;
        } catch (err) {
          set((state) => ({
            symbolErrors: {
              ...state.symbolErrors,
              [sym]: err instanceof Error ? err.message : "Live fetch failed",
            },
          }));
          return false;
        }
      },

      fetchEgx30Benchmark: async () => {
        if (get().egx30Candles.length > 10) return;
        try {
          const { fetchSymbolChart } = await import("../lib/marketClient");
          const quote = await fetchSymbolChart("EGX30.CA", "1y", false);
          if (isValidMarketQuote(quote) && quote.candles.length > 0) {
            set({ egx30Candles: quote.candles });
          }
        } catch {
          // Benchmark is optional; fail silently
        }
      },

      evaluateSmartAlerts: async () => {
        const { profile, holdings, watchlist, goldFx, getLiveAssetPriceAndCandles } = get();
        if (profile.alertsEnabled === false) return [];

        const candidates: SmartInvestmentAlert[] = [];

        // 1. Watchlist Target Buy Price Hits
        for (const item of watchlist) {
          if (!item.targetBuyPrice || item.targetBuyPrice <= 0) continue;
          const live = getLiveAssetPriceAndCandles({
            assetClass: item.assetClass,
            symbol: item.symbol,
            currency: item.currency,
            goldSubtype: item.goldSubtype,
            goldProductId: item.goldProductId,
          });
          if (live.price > 0 && live.price <= item.targetBuyPrice) {
            candidates.push({
              id: `watch-buy-${item.symbol}-${item.targetBuyPrice}`,
              title: `Target Buy Hit: ${item.symbol}`,
              body: `${item.name} reached ${item.currency} ${live.price.toFixed(2)} (target ≤ ${item.targetBuyPrice.toFixed(2)}).`,
            });
          }
        }

        // 2. Owned Holding Target Exit Hits & Bank CDs Maturing within 7 Days
        let analyzeFixedIncomeFn:
          | typeof import("../lib/technicalAnalysis").analyzeFixedIncome
          | null = null;
        for (const h of holdings) {
          if (h.assetClass === "fixed_income" && h.fixedIncome) {
            if (!analyzeFixedIncomeFn) {
              const ta = await import("../lib/technicalAnalysis");
              analyzeFixedIncomeFn = ta.analyzeFixedIncome;
            }
            const cd = analyzeFixedIncomeFn(
              h.fixedIncome,
              profile.inflationRatePct,
            );
            if (cd.isMatured || (cd.daysRemaining >= 0 && cd.daysRemaining <= 7)) {
              candidates.push({
                id: `cd-mat-${h.id}-${cd.maturityDate}`,
                title: cd.isMatured ? `CD Matured: ${h.name}` : `CD Maturing in ${cd.daysRemaining}d`,
                body: `${h.fixedIncome.institution} (${h.currency} ${h.fixedIncome.principal.toLocaleString()}) matures on ${cd.maturityDate}.`,
              });
            }
          } else if (h.targetExitPrice && h.targetExitPrice > 0) {
            const live = getLiveAssetPriceAndCandles({
              assetClass: h.assetClass,
              symbol: h.symbol,
              currency: h.currency,
              goldSubtype: h.goldSubtype,
              goldProductId: h.goldProductId,
              manualPrice: h.manualPrice,
              avgCost: h.avgCost,
            });
            if (live.price >= h.targetExitPrice) {
              candidates.push({
                id: `hold-exit-${h.symbol}-${h.targetExitPrice}`,
                title: `Exit Target Hit: ${h.symbol}`,
                body: `${h.name} hit ${h.currency} ${live.price.toFixed(2)} (target ≥ ${h.targetExitPrice.toFixed(2)}).`,
              });
            }
          }
        }

        // 3. Egypt Gold 21K Price Threshold Alerts
        const k21 = goldFx?.egyptMarket?.karats?.k21?.sell ?? goldFx?.gold21kEgp ?? 0;
        if (k21 > 0) {
          if (profile.gold21kAlertBelow && profile.gold21kAlertBelow > 0 && k21 <= profile.gold21kAlertBelow) {
            candidates.push({
              id: `gold21k-below-${profile.gold21kAlertBelow}`,
              title: "Gold 21K Drop Alert",
              body: `Egypt 21K gold is now EGP ${k21.toLocaleString()}/g (≤ your EGP ${profile.gold21kAlertBelow.toLocaleString()} alert).`,
            });
          }
          if (profile.gold21kAlertAbove && profile.gold21kAlertAbove > 0 && k21 >= profile.gold21kAlertAbove) {
            candidates.push({
              id: `gold21k-above-${profile.gold21kAlertAbove}`,
              title: "Gold 21K Surge Alert",
              body: `Egypt 21K gold reached EGP ${k21.toLocaleString()}/g (≥ your EGP ${profile.gold21kAlertAbove.toLocaleString()} alert).`,
            });
          }
        }

        const fired = await NotificationService.notifyInvestmentAlerts(candidates);
        if (fired.length > 0) {
          useToastStore.getState().addToast({
            type: "info",
            message: `${fired[0].title} — ${fired[0].body}`,
          });
        }
        return fired;
      },

      refreshAllMarketData: async (force = false) => {
        const { holdings, watchlist } = get();
        if (holdings.length === 0 && watchlist.length === 0) {
          return { updated: 0, failed: 0 };
        }

        set({ isRefreshing: true });
        let updated = 0;
        let failed = 0;

        // Collect strictly the user's own ticker symbols
        const tickerSymbols = new Set<string>();
        let needsGoldFx = false;

        const inspectItem = (item: {
          assetClass: InvestmentAssetClass;
          symbol: string;
          currency: string;
          goldSubtype?: GoldSubtype;
        }) => {
          if (item.currency !== "EGP") needsGoldFx = true;
          if (item.assetClass === "gold") {
            needsGoldFx = true;
            // If it's a listed gold ETF like GLD / IAU, also fetch its chart
            if (
              item.goldSubtype === "gold_fund" &&
              !item.symbol.startsWith("GOLD_") &&
              item.symbol !== "AZ_GOLD" &&
              item.symbol !== "BELTON_GOLD" &&
              item.symbol !== "AHLI_GOLD"
            ) {
              tickerSymbols.add(item.symbol);
            }
          } else if (
            item.assetClass === "egx_stock" ||
            item.assetClass === "global_stock" ||
            item.assetClass === "crypto"
          ) {
            tickerSymbols.add(item.symbol);
          }
        };

        holdings.forEach(inspectItem);
        watchlist.forEach(inspectItem);

        // Fetch Gold & FX if user has Gold or foreign-currency holdings/display
        if (needsGoldFx || get().profile.displayCurrency === "USD") {
          try {
            const { fetchLiveGoldAndFx } = await import("../lib/marketClient");
            const snap = await fetchLiveGoldAndFx(force);
            if (isValidGoldFxSnapshot(snap)) {
              set({ goldFx: snap });
              updated += 1;
            } else {
              failed += 1;
            }
          } catch {
            failed += 1;
          }
        }

        // Fetch each user-added symbol in parallel batches of 4
        const symList = Array.from(tickerSymbols);
        for (let i = 0; i < symList.length; i += 4) {
          const batch = symList.slice(i, i + 4);
          const results = await Promise.all(
            batch.map((sym) => get().refreshSingleSymbol(sym, force)),
          );
          for (const ok of results) {
            if (ok) updated += 1;
            else failed += 1;
          }
        }

        set({
          isRefreshing: false,
          lastRefreshAt: new Date().toISOString(),
        });
        void get().evaluateSmartAlerts();
        return { updated, failed };
      },

      getLiveAssetPriceAndCandles: (item) => {
        const { quotes, goldFx, profile } = get();

        // 1. Fixed Income (CDs / Deposits)
        if (item.assetClass === "fixed_income") {
          const val = item.fixedIncome?.principal ?? item.avgCost ?? 0;
          return {
            price: val,
            changePercent: 0,
            candles: [],
            isLive: true,
          };
        }

        // 2. Gold & Egyptian Gold Funds
        if (item.assetClass === "gold") {
          // Listed ETF like GLD/IAU with direct market quote
          const directQuote = quotes[item.symbol];
          if (isValidMarketQuote(directQuote) && !item.manualPrice) {
            return {
              price: directQuote.price,
              changePercent: Number.isFinite(directQuote.changePercent)
                ? directQuote.changePercent
                : 0,
              candles: Array.isArray(directQuote.candles) ? directQuote.candles : [],
              fiftyTwoWeekHigh: directQuote.fiftyTwoWeekHigh,
              fiftyTwoWeekLow: directQuote.fiftyTwoWeekLow,
              isLive: true,
              updatedAt: directQuote.updatedAt,
            };
          }

          const premiumMult = 1 + (profile.goldLocalPremiumPct || 0) / 100;
          const purity = goldSubtypeRatio(item.goldSubtype);

          if (isValidGoldFxSnapshot(goldFx)) {
            const productId = resolveEgyptGoldProductId(
              item.symbol,
              item.goldProductId,
            );
            const egyptProduct =
              productId && goldFx.egyptMarket?.products
                ? goldFx.egyptMarket.products[productId]
                : undefined;

            // Use exact live Egypt Sagha price:
            // - For coins & bullion bars with live product quote: sealed resale per gram (includes cashback)
            // - For raw karats: exact Egypt Sagha karat sell price (24K / 21K / 18K)
            const exactLocalGramPrice = egyptProduct
              ? egyptProduct.resaleSealedPrice / egyptProduct.grams
              : item.goldSubtype === "gold_21k" && goldFx.egyptMarket?.karats?.k21?.sell
                ? goldFx.egyptMarket.karats.k21.sell
                : item.goldSubtype === "gold_18k" && goldFx.egyptMarket?.karats?.k18?.sell
                  ? goldFx.egyptMarket.karats.k18.sell
                  : item.goldSubtype === "gold_24k" && goldFx.egyptMarket?.karats?.k24?.sell
                    ? goldFx.egyptMarket.karats.k24.sell
                    : goldFx.gold24kEgp * purity;

            const spotPerGram = exactLocalGramPrice * premiumMult;
            const safeChangePct = Number.isFinite(goldFx.goldChangePercent)
              ? goldFx.goldChangePercent
              : 0;
            // If user entered a custom manual price (e.g., AZ-Gold NAV per unit), scale 24K candles to track gold's technical structure
            const basePrice =
              item.manualPrice && item.manualPrice > 0
                ? item.manualPrice
                : item.goldSubtype === "gold_fund" && item.avgCost && item.avgCost > 0
                  ? item.avgCost * (1 + safeChangePct / 100)
                  : Number(spotPerGram.toFixed(2));

            const scale =
              goldFx.gold24kEgp > 0 ? basePrice / goldFx.gold24kEgp : 1;
            const rawCandles = Array.isArray(goldFx.candles24kEgp)
              ? goldFx.candles24kEgp
              : [];
            const scaledCandles: CandlePoint[] = rawCandles.map((c) => ({
              date: c.date,
              open: Number((c.open * scale).toFixed(2)),
              high: Number((c.high * scale).toFixed(2)),
              low: Number((c.low * scale).toFixed(2)),
              close: Number((c.close * scale).toFixed(2)),
              volume: c.volume,
            }));

            const high24 = Number.isFinite(goldFx.fiftyTwoWeekHigh24k)
              ? goldFx.fiftyTwoWeekHigh24k
              : goldFx.gold24kEgp;
            const low24 = Number.isFinite(goldFx.fiftyTwoWeekLow24k)
              ? goldFx.fiftyTwoWeekLow24k
              : goldFx.gold24kEgp;

            return {
              price: Number(basePrice.toFixed(2)),
              changePercent: safeChangePct,
              candles: scaledCandles,
              fiftyTwoWeekHigh: Number((high24 * scale).toFixed(2)),
              fiftyTwoWeekLow: Number((low24 * scale).toFixed(2)),
              isLive: !item.manualPrice,
              updatedAt: goldFx.updatedAt,
            };
          }

          return {
            price: item.manualPrice || item.avgCost || 0,
            changePercent: 0,
            candles: [],
            isLive: false,
          };
        }

        // 3. EGX Stocks, Global Stocks, Crypto
        const q = quotes[item.symbol];
        if (isValidMarketQuote(q)) {
          const effectivePrice =
            item.manualPrice && item.manualPrice > 0 ? item.manualPrice : q.price;
          return {
            price: effectivePrice,
            changePercent:
              item.manualPrice || !Number.isFinite(q.changePercent)
                ? 0
                : q.changePercent,
            candles: Array.isArray(q.candles) ? q.candles : [],
            fiftyTwoWeekHigh: q.fiftyTwoWeekHigh,
            fiftyTwoWeekLow: q.fiftyTwoWeekLow,
            isLive: !item.manualPrice,
            updatedAt: q.updatedAt,
          };
        }

        return {
          price: item.manualPrice || item.avgCost || 0,
          changePercent: 0,
          candles: [],
          isLive: false,
        };
      },

      convertToDisplayCurrency: (amount, fromCurrency) => {
        const { profile, goldFx } = get();
        const from = (fromCurrency || "EGP").toUpperCase();
        const target = profile.displayCurrency;
        if (from === target) return amount;

        const rateMap: Record<string, number> = {
          USD: goldFx?.usdEgp || 50.0,
          EUR: goldFx?.eurEgp || 54.0,
          GBP: goldFx?.gbpEgp || 64.0,
          SAR: goldFx?.sarEgp || 13.3,
          AED: goldFx?.aedEgp || 13.6,
        };

        let inEgp: number;
        if (from === "EGP") {
          inEgp = amount;
        } else if (rateMap[from] && rateMap[from] > 0) {
          inEgp = amount * rateMap[from];
        } else {
          return Number.NaN;
        }

        if (target === "EGP") return inEgp;
        return inEgp / rateMap.USD;
      },

      exportSnapshot: () => {
        const { profile, holdings, watchlist } = get();
        return { profile, holdings, watchlist };
      },

      importSnapshot: (snap) =>
        set((state) => ({
          profile: snap.profile
            ? { ...DEFAULT_PROFILE, ...snap.profile }
            : state.profile,
          holdings: Array.isArray(snap.holdings) ? snap.holdings : state.holdings,
          watchlist: Array.isArray(snap.watchlist) ? snap.watchlist : state.watchlist,
        })),

      resetPortfolio: () =>
        set({
          profile: DEFAULT_PROFILE,
          holdings: [],
          watchlist: [],
          quotes: {},
          symbolErrors: {},
          lastRefreshAt: null,
        }),
    }),
    {
      name: "walleteer-investments-portfolio",
      version: 3,
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        profile: state.profile,
        holdings: state.holdings,
        watchlist: state.watchlist,
        quotes: state.quotes,
        goldFx: state.goldFx,
        lastRefreshAt: state.lastRefreshAt,
      }),
      migrate: (persistedState: unknown, version: number) => {
        const persisted = (persistedState ?? {}) as Partial<InvestmentsState>;
        const cleanQuotes: Record<string, MarketQuoteCache> = {};
        let purgedEgxCache = false;
        if (persisted.quotes && typeof persisted.quotes === "object") {
          for (const [k, v] of Object.entries(persisted.quotes)) {
            if (!isValidMarketQuote(v)) continue;
            // v3 migration: purge legacy stale Yahoo Finance .CA quotes so TradingView EGX prices load fresh
            if (version < 3 && isEgxSymbol(k)) {
              purgedEgxCache = true;
              continue;
            }
            cleanQuotes[k] = v;
          }
        }
        return {
          profile: persisted.profile
            ? { ...DEFAULT_PROFILE, ...persisted.profile }
            : DEFAULT_PROFILE,
          holdings: Array.isArray(persisted.holdings)
            ? persisted.holdings.map((h) => ({
                ...h,
                lots: Array.isArray(h?.lots) ? h.lots : [],
              }))
            : [],
          watchlist: Array.isArray(persisted.watchlist)
            ? persisted.watchlist
            : [],
          quotes: cleanQuotes,
          goldFx: isValidGoldFxSnapshot(persisted.goldFx)
            ? persisted.goldFx
            : null,
          lastRefreshAt:
            purgedEgxCache
              ? null
              : typeof persisted.lastRefreshAt === "string"
                ? persisted.lastRefreshAt
                : null,
        };
      },
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<InvestmentsState>;
        const cleanQuotes: Record<string, MarketQuoteCache> = {};
        if (persisted.quotes && typeof persisted.quotes === "object") {
          for (const [k, v] of Object.entries(persisted.quotes)) {
            if (isValidMarketQuote(v)) {
              cleanQuotes[k] = v;
            }
          }
        }
        const cleanHoldings = Array.isArray(persisted.holdings)
          ? persisted.holdings.map((h) => ({
              ...h,
              lots: Array.isArray(h?.lots) ? h.lots : [],
            }))
          : currentState.holdings;
        const cleanWatchlist = Array.isArray(persisted.watchlist)
          ? persisted.watchlist
          : currentState.watchlist;

        return {
          ...currentState,
          profile: persisted.profile
            ? { ...DEFAULT_PROFILE, ...persisted.profile }
            : currentState.profile,
          holdings: cleanHoldings,
          watchlist: cleanWatchlist,
          quotes: cleanQuotes,
          goldFx: isValidGoldFxSnapshot(persisted.goldFx)
            ? persisted.goldFx
            : null,
          lastRefreshAt:
            typeof persisted.lastRefreshAt === "string"
              ? persisted.lastRefreshAt
              : null,
        };
      },
    },
  ),
);
