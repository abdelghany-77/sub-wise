import type { StateCreator } from "zustand";
import { resolveEgyptGoldProductId } from "../../lib/egyptGoldParser";
import { isValidGoldFxSnapshot, isValidMarketQuote } from "../../lib/marketClient";
import { NotificationService, type SmartInvestmentAlert } from "../../lib/NotificationService";
import { useToastStore } from "../useToastStore";
import type { CandlePoint, GoldSubtype, InvestmentAssetClass } from "../../types/investments";
import type { InvestmentsState } from "./types";

function goldSubtypeRatio(subtype?: GoldSubtype): number {
  if (subtype === "gold_21k") return 21 / 24;
  if (subtype === "gold_18k") return 18 / 24;
  return 1; // gold_24k or gold_fund
}

type MarketActions = Pick<
  InvestmentsState,
  | "setGoldFxSnapshot"
  | "setQuoteCache"
  | "refreshSingleSymbol"
  | "fetchEgx30Benchmark"
  | "evaluateSmartAlerts"
  | "refreshAllMarketData"
  | "getLiveAssetPriceAndCandles"
  | "convertToDisplayCurrency"
>;

export const createMarketActions: StateCreator<
  InvestmentsState,
  [["zustand/persist", unknown]],
  [],
  MarketActions
> = (set, get) => ({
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
      const { fetchSymbolChart } = await import("../../lib/marketClient");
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
      const { fetchSymbolChart } = await import("../../lib/marketClient");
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
      typeof import("../../lib/technicalAnalysis").analyzeFixedIncome | null = null;
    for (const h of holdings) {
      if (h.assetClass === "fixed_income" && h.fixedIncome) {
        if (!analyzeFixedIncomeFn) {
          const ta = await import("../../lib/technicalAnalysis");
          analyzeFixedIncomeFn = ta.analyzeFixedIncome;
        }
        const cd = analyzeFixedIncomeFn(h.fixedIncome, profile.inflationRatePct);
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
      if (
        profile.gold21kAlertBelow &&
        profile.gold21kAlertBelow > 0 &&
        k21 <= profile.gold21kAlertBelow
      ) {
        candidates.push({
          id: `gold21k-below-${profile.gold21kAlertBelow}`,
          title: "Gold 21K Drop Alert",
          body: `Egypt 21K gold is now EGP ${k21.toLocaleString()}/g (≤ your EGP ${profile.gold21kAlertBelow.toLocaleString()} alert).`,
        });
      }
      if (
        profile.gold21kAlertAbove &&
        profile.gold21kAlertAbove > 0 &&
        k21 >= profile.gold21kAlertAbove
      ) {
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
        const { fetchLiveGoldAndFx } = await import("../../lib/marketClient");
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
      const results = await Promise.all(batch.map((sym) => get().refreshSingleSymbol(sym, force)));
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
          changePercent: Number.isFinite(directQuote.changePercent) ? directQuote.changePercent : 0,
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
        const productId = resolveEgyptGoldProductId(item.symbol, item.goldProductId);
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

        const scale = goldFx.gold24kEgp > 0 ? basePrice / goldFx.gold24kEgp : 1;
        const rawCandles = Array.isArray(goldFx.candles24kEgp) ? goldFx.candles24kEgp : [];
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
      const effectivePrice = item.manualPrice && item.manualPrice > 0 ? item.manualPrice : q.price;
      return {
        price: effectivePrice,
        changePercent: item.manualPrice || !Number.isFinite(q.changePercent) ? 0 : q.changePercent,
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

    const usdRate = goldFx?.usdEgp || 50.0;
    const rateMap: Record<string, number> = {
      USD: usdRate,
      EUR: goldFx?.eurEgp || usdRate * 1.08,
      GBP: goldFx?.gbpEgp || usdRate * 1.27,
      SAR: goldFx?.sarEgp || usdRate / 3.75,
      AED: goldFx?.aedEgp || usdRate / 3.67,
      KWD: usdRate * 3.25,
      QAR: usdRate / 3.64,
      CHF: usdRate * 1.12,
      CAD: usdRate * 0.72,
      AUD: usdRate * 0.65,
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
});
