import {
  fetchLiveGoldAndFx,
  fetchSymbolChart,
  isValidGoldFxSnapshot,
  searchMarketSymbols,
} from "../../../lib/marketClient";
import { formatCurrency } from "../../../lib/utils";
import type {
  GoldFxSnapshot,
  GoldSubtype,
  InvestmentAssetClass,
  MarketQuoteCache,
  MarketSearchResult,
} from "../../../types/investments";

type ToastFn = (toast: { type: "success" | "error" | "info" | "warning"; message: string }) => void;

export async function loadGoldPriceHintHelper(args: {
  subtype: GoldSubtype;
  forceRefresh: boolean;
  goldFx: GoldFxSnapshot | null;
  goldLocalPremiumPct: number;
  setGoldFxSnapshot: (snap: GoldFxSnapshot) => void;
  setLiveHintPrice: (p: number | null) => void;
  setPriceFetchError: (err: string | null) => void;
  setProbingPrice: (v: boolean) => void;
}): Promise<{
  gramPrice: number | null;
  egyptMarket: GoldFxSnapshot["egyptMarket"];
}> {
  const {
    subtype,
    forceRefresh,
    goldFx,
    goldLocalPremiumPct,
    setGoldFxSnapshot,
    setLiveHintPrice,
    setPriceFetchError,
    setProbingPrice,
  } = args;

  if (subtype === "gold_fund") {
    setLiveHintPrice(null);
    setPriceFetchError(null);
    return { gramPrice: null, egyptMarket: undefined };
  }

  setProbingPrice(true);
  setPriceFetchError(null);
  try {
    const hasFreshEgyptData =
      !forceRefresh &&
      isValidGoldFxSnapshot(goldFx) &&
      Boolean(
        goldFx.egyptMarket?.products &&
          Object.keys(goldFx.egyptMarket.products).length > 0,
      );

    const snap = hasFreshEgyptData
      ? goldFx!
      : await fetchLiveGoldAndFx(forceRefresh);

    if (!isValidGoldFxSnapshot(snap)) {
      throw new Error("Live gold price unavailable right now.");
    }

    // Persist validated snapshot into store so holding immediately renders live prices
    setGoldFxSnapshot(snap);

    const prem = 1 + (goldLocalPremiumPct || 0) / 100;
    const p =
      subtype === "gold_24k"
        ? snap.gold24kEgp * prem
        : subtype === "gold_21k"
          ? snap.gold21kEgp * prem
          : snap.gold18kEgp * prem;

    const rounded = Number(p.toFixed(2));
    setLiveHintPrice(rounded);
    return { gramPrice: rounded, egyptMarket: snap.egyptMarket };
  } catch (err) {
    setLiveHintPrice(null);
    setPriceFetchError(
      err instanceof Error
        ? err.message
        : "Could not load live gold price. Tap retry or check connection.",
    );
    return { gramPrice: null, egyptMarket: undefined };
  } finally {
    setProbingPrice(false);
  }
}

export async function verifyDirectTickerHelper(args: {
  assetClass: InvestmentAssetClass;
  searchQuery: string;
  symbol: string;
  searchResults: MarketSearchResult[];
  selectSearchHit: (hit: MarketSearchResult) => Promise<void>;
  setProbingPrice: (v: boolean) => void;
  setSearchError: (err: string | null) => void;
  setPriceFetchError: (err: string | null) => void;
  setQuoteCache: (q: MarketQuoteCache) => void;
  setSymbol: (s: string) => void;
  setName: (n: string) => void;
  setCurrency: (c: string) => void;
  setLiveHintPrice: (p: number | null) => void;
  addToast: ToastFn;
}): Promise<void> {
  const {
    assetClass,
    searchQuery,
    symbol,
    searchResults,
    selectSearchHit,
    setProbingPrice,
    setSearchError,
    setPriceFetchError,
    setQuoteCache,
    setSymbol,
    setName,
    setCurrency,
    setLiveHintPrice,
    addToast,
  } = args;

  const rawInput = (searchQuery || symbol).trim();
  if (!rawInput) return;

  const marketParam =
    assetClass === "egx_stock"
      ? "egx"
      : assetClass === "crypto"
        ? "crypto"
        : "global";

  // If user typed Arabic text, a company name with spaces, or has search hits ready,
  // resolve via bilingual fuzzy search first (e.g. "طلعت مصفطي" -> TMGH.CA, "GOUR" -> EGS540S1C014.CA).
  const looksLikeNonTicker =
    /[\u0600-\u06FF]/.test(rawInput) || /\s/.test(rawInput);

  if (looksLikeNonTicker || searchResults.length > 0) {
    setProbingPrice(true);
    setSearchError(null);
    try {
      const hits =
        searchResults.length > 0
          ? searchResults
          : await searchMarketSymbols(rawInput, marketParam);
      if (hits.length > 0) {
        await selectSearchHit(hits[0]);
        return;
      }
      if (looksLikeNonTicker) {
        setSearchError(
          `No match found for "${rawInput}". Try another spelling or the EGX ticker code (e.g. TMGH, AMES, GOUR).`,
        );
        return;
      }
    } catch {
      if (looksLikeNonTicker) {
        setSearchError("Search temporarily unavailable. Please try again.");
        return;
      }
    } finally {
      setProbingPrice(false);
    }
  }

  let sym = (symbol || searchQuery).trim().toUpperCase();
  if (!sym) return;
  if (assetClass === "egx_stock" && !sym.endsWith(".CA")) {
    sym = `${sym}.CA`;
  } else if (assetClass === "crypto" && !sym.includes("-")) {
    sym = `${sym}-USD`;
  }
  setProbingPrice(true);
  setSearchError(null);
  setPriceFetchError(null);
  try {
    const chart = await fetchSymbolChart(sym, "1y");
    setQuoteCache(chart);
    setSymbol(chart.symbol);
    setName(chart.name || chart.symbol);
    setCurrency(chart.currency || (sym.endsWith(".CA") ? "EGP" : "USD"));
    setLiveHintPrice(chart.price);
    addToast({
      type: "success",
      message: `Verified ${chart.symbol} — Live price ${formatCurrency(chart.price, chart.currency)}`,
    });
  } catch (err) {
    setSearchError(
      err instanceof Error
        ? err.message
        : `Could not verify ticker "${sym}". Check the symbol format.`,
    );
  } finally {
    setProbingPrice(false);
  }
}
