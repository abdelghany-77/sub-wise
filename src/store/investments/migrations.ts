import { isEgxSymbol } from "../../lib/egxTradingView";
import {
  isValidGoldFxSnapshot,
  isValidMarketQuote,
} from "../../lib/marketClient";
import type { MarketQuoteCache } from "../../types/investments";
import { DEFAULT_PROFILE, type InvestmentsState } from "./types";

export function migrateInvestmentsState(
  persistedState: unknown,
  version: number,
) {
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
}

export function mergeInvestmentsState(
  persistedState: unknown,
  currentState: InvestmentsState,
): InvestmentsState {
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
}
