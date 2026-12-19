import { CapacitorHttp } from "@capacitor/core";
import type {
  CandlePoint,
  GoldFxSnapshot,
  MarketQuoteCache,
} from "../types/investments";
import { parseSabayekEgyptHtml } from "./egyptGoldParser";

const OZ_TO_GRAM = 31.1034768;

export interface GoldFxDeps {
  isNativeApp: () => boolean;
  mobileHeaders: Record<string, string>;
  fetchJsonDirect: <T>(url: string, timeoutMs?: number) => Promise<T>;
  fetchYahooChartDirect: (
    symbol: string,
    range?: "1mo" | "3mo" | "6mo" | "1y",
  ) => Promise<MarketQuoteCache>;
  apiGet: <T>(url: string) => Promise<T>;
  isValidGoldFxSnapshot: (value: unknown) => value is GoldFxSnapshot;
}

async function fetchTextNative(
  url: string,
  deps: GoldFxDeps,
  timeoutMs = 10_000,
): Promise<string | null> {
  if (!deps.isNativeApp()) return null;
  try {
    const res = await CapacitorHttp.get({
      url,
      headers: {
        ...deps.mobileHeaders,
        Accept: "text/html,application/xhtml+xml,*/*",
        "Accept-Language": "ar-EG,ar;q=0.9,en;q=0.8",
      },
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    if (res.status < 200 || res.status >= 300) return null;
    return typeof res.data === "string" ? res.data : null;
  } catch {
    return null;
  }
}

async function fetchDirectGoldAndFx(deps: GoldFxDeps): Promise<GoldFxSnapshot> {
  // 1. Fetch live FX rates & (on native Capacitor) live Egypt local Sabayek gold market in parallel
  const [fxData, sabayekHtml] = await Promise.all([
    deps
      .fetchJsonDirect<{ rates?: Record<string, number> }>(
        "https://open.er-api.com/v6/latest/USD",
        8_000,
      )
      .catch(() => null),
    fetchTextNative("https://www.sabayekegypt.com/", deps, 9_000),
  ]);

  const egyptMarket = sabayekHtml ? parseSabayekEgyptHtml(sabayekHtml) : null;

  let usdEgp: number | null = null;
  let eurEgp: number | null = null;
  let gbpEgp: number | null = null;
  let sarEgp: number | null = null;
  let aedEgp: number | null = null;

  const rates = fxData?.rates;
  if (rates && typeof rates.EGP === "number" && Number.isFinite(rates.EGP) && rates.EGP > 0) {
    usdEgp = rates.EGP;
    if (typeof rates.EUR === "number" && rates.EUR > 0) eurEgp = usdEgp / rates.EUR;
    if (typeof rates.GBP === "number" && rates.GBP > 0) gbpEgp = usdEgp / rates.GBP;
    if (typeof rates.SAR === "number" && rates.SAR > 0) sarEgp = usdEgp / rates.SAR;
    if (typeof rates.AED === "number" && rates.AED > 0) aedEgp = usdEgp / rates.AED;
  }

  // 2. Live Gold spot + 1Y candles
  let goldOunceUsd = 0;
  let goldChangePercent = 0;
  let goldHigh52Usd = 0;
  let goldLow52Usd = 0;
  let rawGoldCandles: CandlePoint[] = [];

  if (deps.isNativeApp()) {
    try {
      const goldChart = await deps.fetchYahooChartDirect("GC=F", "1y");
      goldOunceUsd = goldChart.price;
      goldChangePercent = goldChart.changePercent;
      goldHigh52Usd = goldChart.fiftyTwoWeekHigh;
      goldLow52Usd = goldChart.fiftyTwoWeekLow;
      rawGoldCandles = goldChart.candles;
    } catch {
      // Fallback below
    }

    if (!usdEgp) {
      try {
        const egpChart = await deps.fetchYahooChartDirect("EGP=X", "1mo");
        if (egpChart.price > 0) {
          usdEgp = egpChart.price;
          sarEgp = usdEgp / 3.75;
          aedEgp = usdEgp / 3.6725;
        }
      } catch {
        // handled below
      }
    }
  }

  if (!usdEgp && egyptMarket?.bankDollarEgp && egyptMarket.bankDollarEgp > 0) {
    usdEgp = egyptMarket.bankDollarEgp;
    sarEgp = usdEgp / 3.75;
    aedEgp = usdEgp / 3.6725;
  }

  // Fallback live spot gold API (CORS-enabled public endpoint) if Yahoo chart wasn't available
  if (goldOunceUsd <= 0) {
    const spotRes = await deps
      .fetchJsonDirect<{ price?: number }>(
        "https://api.gold-api.com/price/XAU",
        8_000,
      )
      .catch(() => null);
    if (spotRes && typeof spotRes.price === "number" && Number.isFinite(spotRes.price) && spotRes.price > 0) {
      goldOunceUsd = spotRes.price;
      goldHigh52Usd = spotRes.price;
      goldLow52Usd = spotRes.price;
    }
  }

  if (!usdEgp || !Number.isFinite(usdEgp) || usdEgp <= 0) {
    throw new Error("Live FX feed unavailable — please check your internet connection.");
  }
  if ((!goldOunceUsd || !Number.isFinite(goldOunceUsd) || goldOunceUsd <= 0) && !egyptMarket) {
    throw new Error("Live gold spot feed unavailable — please check your internet connection.");
  }

  const globalSpotFactor = usdEgp / OZ_TO_GRAM;
  const gold24kEgp = egyptMarket
    ? Number(egyptMarket.karats.k24.sell.toFixed(2))
    : Number((goldOunceUsd * globalSpotFactor).toFixed(2));
  const gold21kEgp = egyptMarket
    ? Number(egyptMarket.karats.k21.sell.toFixed(2))
    : Number((gold24kEgp * (21 / 24)).toFixed(2));
  const gold18kEgp = egyptMarket
    ? Number(egyptMarket.karats.k18.sell.toFixed(2))
    : Number((gold24kEgp * (18 / 24)).toFixed(2));

  const candleFactor =
    goldOunceUsd > 0 ? gold24kEgp / goldOunceUsd : globalSpotFactor;

  const candles24kEgp: CandlePoint[] = rawGoldCandles.map((c) => ({
    date: c.date,
    open: Number((c.open * candleFactor).toFixed(2)),
    high: Number((c.high * candleFactor).toFixed(2)),
    low: Number((c.low * candleFactor).toFixed(2)),
    close: Number((c.close * candleFactor).toFixed(2)),
    volume: c.volume,
  }));

  const snapshot: GoldFxSnapshot = {
    usdEgp: Number(usdEgp.toFixed(4)),
    eurEgp: eurEgp ? Number(eurEgp.toFixed(4)) : Number((usdEgp * 1.08).toFixed(4)),
    gbpEgp: gbpEgp ? Number(gbpEgp.toFixed(4)) : undefined,
    sarEgp: sarEgp ? Number(sarEgp.toFixed(4)) : Number((usdEgp / 3.75).toFixed(4)),
    aedEgp: aedEgp ? Number(aedEgp.toFixed(4)) : Number((usdEgp / 3.6725).toFixed(4)),
    goldOunceUsd: goldOunceUsd > 0 ? goldOunceUsd : Number(((gold24kEgp * OZ_TO_GRAM) / usdEgp).toFixed(2)),
    goldChangePercent,
    gold24kEgp,
    gold21kEgp,
    gold18kEgp,
    fiftyTwoWeekHigh24k:
      goldHigh52Usd > 0
        ? Number((goldHigh52Usd * candleFactor).toFixed(2))
        : gold24kEgp,
    fiftyTwoWeekLow24k:
      goldLow52Usd > 0
        ? Number((goldLow52Usd * candleFactor).toFixed(2))
        : gold24kEgp,
    candles24kEgp,
    egyptMarket: egyptMarket ?? undefined,
    updatedAt: new Date().toISOString(),
  };

  if (!deps.isValidGoldFxSnapshot(snapshot)) {
    throw new Error("Invalid Gold & FX snapshot computed");
  }
  return snapshot;
}

export async function fetchLiveGoldAndFxWithDeps(
  deps: GoldFxDeps,
  forceRefresh = false,
): Promise<GoldFxSnapshot> {
  if (!deps.isNativeApp()) {
    try {
      const qs = forceRefresh ? "?refresh=1" : "";
      const data = await deps.apiGet<GoldFxSnapshot>(`/api/market/gold-fx${qs}`);
      if (deps.isValidGoldFxSnapshot(data)) {
        return data;
      }
    } catch {
      // Fall through to direct public live Gold & FX feed (e.g., static web deployment)
    }
  }
  return fetchDirectGoldAndFx(deps);
}
