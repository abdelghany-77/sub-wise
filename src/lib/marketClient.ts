import { Capacitor, CapacitorHttp } from "@capacitor/core";
import type {
  CandlePoint,
  GoldFxSnapshot,
  MarketQuoteCache,
  MarketSearchResult,
} from "../types/investments";
import {
  findDirectoryAssetBySymbol,
  resolveDirectorySymbolAlias,
  searchMarketDirectory,
} from "./marketDirectory";
import { parseSabayekEgyptHtml } from "./egyptGoldParser";
import {
  TRADINGVIEW_EGX_SCAN_URL,
  buildEgxQuoteFromTradingView,
  buildStockAnalysisEgxHistoryUrl,
  buildTradingViewEgxCatalogBody,
  buildTradingViewEgxScanBody,
  extractEgxCode,
  isEgxSymbol,
  searchTradingViewEgxCatalog,
  type StockAnalysisHistoryResponse,
  type TradingViewScanResponse,
  type TradingViewScanRow,
} from "./egxTradingView";

const OZ_TO_GRAM = 31.1034768;

const MOBILE_HEADERS = {
  Accept: "application/json,text/plain,*/*",
  "User-Agent":
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
};

export function isValidGoldFxSnapshot(value: unknown): value is GoldFxSnapshot {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<GoldFxSnapshot>;
  return (
    typeof v.usdEgp === "number" &&
    Number.isFinite(v.usdEgp) &&
    v.usdEgp > 0 &&
    typeof v.gold24kEgp === "number" &&
    Number.isFinite(v.gold24kEgp) &&
    v.gold24kEgp > 0 &&
    typeof v.gold21kEgp === "number" &&
    Number.isFinite(v.gold21kEgp) &&
    v.gold21kEgp > 0 &&
    typeof v.gold18kEgp === "number" &&
    Number.isFinite(v.gold18kEgp) &&
    v.gold18kEgp > 0 &&
    Array.isArray(v.candles24kEgp)
  );
}

export function isValidMarketQuote(value: unknown): value is MarketQuoteCache {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<MarketQuoteCache>;
  return (
    typeof v.symbol === "string" &&
    v.symbol.trim().length > 0 &&
    typeof v.price === "number" &&
    Number.isFinite(v.price) &&
    v.price > 0 &&
    Array.isArray(v.candles)
  );
}

function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function fetchJsonDirect<T>(url: string, timeoutMs = 10_000): Promise<T> {
  if (isNativeApp()) {
    const res = await CapacitorHttp.get({
      url,
      headers: MOBILE_HEADERS,
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status}`);
    }
    if (typeof res.data === "string") {
      return JSON.parse(res.data) as T;
    }
    return res.data as T;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(`Non-JSON response (${res.status})`);
    }
    if (!res.ok) {
      const errMsg =
        parsed && typeof parsed === "object" && "error" in parsed
          ? String((parsed as { error?: unknown }).error || "")
          : "";
      throw new Error(errMsg || `Request failed (${res.status})`);
    }
    return parsed as T;
  } finally {
    clearTimeout(timer);
  }
}

async function postJsonDirect<T>(
  url: string,
  body: unknown,
  timeoutMs = 10_000,
): Promise<T> {
  const headers = {
    ...MOBILE_HEADERS,
    "Content-Type": "application/json",
    Origin: "https://www.tradingview.com",
    Referer: "https://www.tradingview.com/",
  };

  if (isNativeApp()) {
    const res = await CapacitorHttp.post({
      url,
      headers,
      data: body,
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status}`);
    }
    if (typeof res.data === "string") {
      return JSON.parse(res.data) as T;
    }
    return res.data as T;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(`Non-JSON response (${res.status})`);
    }
    if (!res.ok) {
      throw new Error(`Request failed (${res.status})`);
    }
    return parsed as T;
  } finally {
    clearTimeout(timer);
  }
}

let nativeEgxCatalogCache: { expires: number; rows: TradingViewScanRow[] } | null = null;

async function getNativeEgxCatalog(): Promise<TradingViewScanRow[]> {
  if (nativeEgxCatalogCache && nativeEgxCatalogCache.expires > Date.now()) {
    return nativeEgxCatalogCache.rows;
  }
  try {
    const data = await postJsonDirect<TradingViewScanResponse>(
      TRADINGVIEW_EGX_SCAN_URL,
      buildTradingViewEgxCatalogBody(),
      10_000,
    );
    const rows = Array.isArray(data?.data) ? data.data : [];
    if (rows.length > 0) {
      nativeEgxCatalogCache = { expires: Date.now() + 6 * 3600 * 1000, rows };
    }
    return rows;
  } catch {
    return nativeEgxCatalogCache?.rows ?? [];
  }
}

async function fetchEgxTradingViewDirect(
  symbol: string,
  range: "1mo" | "3mo" | "6mo" | "1y" = "1y",
): Promise<MarketQuoteCache> {
  const code = extractEgxCode(symbol);
  if (!/^[A-Z0-9]{1,12}$/.test(code)) {
    throw new Error(`Invalid EGX stock code: ${symbol}`);
  }

  const [tvRes, saRes] = await Promise.all([
    postJsonDirect<TradingViewScanResponse>(
      TRADINGVIEW_EGX_SCAN_URL,
      buildTradingViewEgxScanBody([code]),
      10_000,
    ),
    fetchJsonDirect<StockAnalysisHistoryResponse>(
      buildStockAnalysisEgxHistoryUrl(code),
      10_000,
    ).catch(() => null),
  ]);

  const tvRow = tvRes?.data?.[0];
  if (!tvRow || !Array.isArray(tvRow.d)) {
    throw new Error(`No live EGX quote found on TradingView for ${code}`);
  }

  return buildEgxQuoteFromTradingView({
    tvRow,
    saHistory: saRes,
    requestedSymbol: symbol,
    range,
  });
}

async function apiGet<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  const text = await res.text();

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    // Static hosts & Capacitor local WebView serve index.html (200 OK) for /api/*
    throw new Error(
      `Market API unavailable (${res.status}${contentType ? ` ${contentType}` : ""})`,
    );
  }

  if (!res.ok) {
    const errMsg =
      payload && typeof payload === "object" && "error" in payload
        ? String((payload as { error?: unknown }).error || "")
        : "";
    throw new Error(errMsg || `Request failed (${res.status})`);
  }
  return payload as T;
}

function parseYahooChartPayload(raw: unknown, fallbackSymbol: string): MarketQuoteCache {
  const chartRoot = (
    raw as {
      chart?: {
        result?: Array<Record<string, unknown>>;
        error?: { description?: string };
      };
    }
  )?.chart;

  if (!chartRoot || chartRoot.error || !chartRoot.result?.[0]) {
    throw new Error(
      chartRoot?.error?.description || `No market data found for ${fallbackSymbol}`,
    );
  }

  const result = chartRoot.result[0] as {
    meta?: Record<string, unknown>;
    timestamp?: number[];
    indicators?: {
      quote?: Array<{
        open?: Array<number | null>;
        high?: Array<number | null>;
        low?: Array<number | null>;
        close?: Array<number | null>;
        volume?: Array<number | null>;
      }>;
    };
  };

  const meta = result.meta ?? {};
  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const quote = result.indicators?.quote?.[0] ?? {};

  const candles: CandlePoint[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const close = quote.close?.[i];
    if (typeof close !== "number" || !Number.isFinite(close) || close <= 0) {
      continue;
    }
    const open =
      typeof quote.open?.[i] === "number" && Number.isFinite(quote.open[i])
        ? (quote.open[i] as number)
        : close;
    const high =
      typeof quote.high?.[i] === "number" && Number.isFinite(quote.high[i])
        ? (quote.high[i] as number)
        : Math.max(open, close);
    const low =
      typeof quote.low?.[i] === "number" && Number.isFinite(quote.low[i])
        ? (quote.low[i] as number)
        : Math.min(open, close);
    const volume =
      typeof quote.volume?.[i] === "number" && Number.isFinite(quote.volume[i])
        ? (quote.volume[i] as number)
        : 0;

    const d = new Date(timestamps[i] * 1000);
    const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

    if (candles.length > 0 && candles[candles.length - 1].date === date) {
      candles[candles.length - 1] = { date, open, high, low, close, volume };
    } else {
      candles.push({ date, open, high, low, close, volume });
    }
  }

  const lastCandle = candles[candles.length - 1];
  const prevCandle = candles.length >= 2 ? candles[candles.length - 2] : undefined;

  const metaPrice = Number(meta.regularMarketPrice);
  const price =
    Number.isFinite(metaPrice) && metaPrice > 0
      ? metaPrice
      : lastCandle?.close ?? 0;

  if (price <= 0) {
    throw new Error(`No valid price returned for ${fallbackSymbol}`);
  }

  const metaPrev = Number(meta.chartPreviousClose ?? meta.previousClose);
  const previousClose =
    prevCandle && prevCandle.close > 0
      ? prevCandle.close
      : Number.isFinite(metaPrev) && metaPrev > 0
        ? metaPrev
        : price;

  const change = price - previousClose;
  const changePercent = previousClose > 0 ? (change / previousClose) * 100 : 0;

  let calc52High = price;
  let calc52Low = price;
  for (const c of candles) {
    if (c.high > calc52High) calc52High = c.high;
    if (c.low < calc52Low && c.low > 0) calc52Low = c.low;
  }

  const meta52H = Number(meta.fiftyTwoWeekHigh);
  const meta52L = Number(meta.fiftyTwoWeekLow);
  const sym = String(meta.symbol || fallbackSymbol).toUpperCase();

  return {
    symbol: sym,
    name: String(meta.longName || meta.shortName || sym),
    currency: String(meta.currency || (sym.endsWith(".CA") ? "EGP" : "USD")),
    exchange: String(meta.fullExchangeName || meta.exchangeName || ""),
    price,
    previousClose,
    change,
    changePercent,
    dayHigh: Number(meta.regularMarketDayHigh) || lastCandle?.high || price,
    dayLow: Number(meta.regularMarketDayLow) || lastCandle?.low || price,
    fiftyTwoWeekHigh:
      Number.isFinite(meta52H) && meta52H > 0 ? Math.max(meta52H, calc52High) : calc52High,
    fiftyTwoWeekLow:
      Number.isFinite(meta52L) && meta52L > 0 ? Math.min(meta52L, calc52Low) : calc52Low,
    volume: Number(meta.regularMarketVolume) || lastCandle?.volume || 0,
    candles,
    updatedAt: new Date().toISOString(),
  };
}

async function fetchYahooChartDirect(
  symbol: string,
  range: "1mo" | "3mo" | "6mo" | "1y" = "1y",
): Promise<MarketQuoteCache> {
  const sym = symbol.trim().toUpperCase();
  const path = `/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=1d&includePrePost=false`;
  let raw: unknown;
  try {
    raw = await fetchJsonDirect(`https://query1.finance.yahoo.com${path}`);
  } catch {
    raw = await fetchJsonDirect(`https://query2.finance.yahoo.com${path}`);
  }
  return parseYahooChartPayload(raw, sym);
}

function classifyQuote(
  symbol: string,
  exchange: string,
  quoteType: string,
): MarketSearchResult["assetClass"] {
  const s = symbol.toUpperCase();
  const ex = exchange.toUpperCase();
  const qt = quoteType.toUpperCase();
  if (qt === "CRYPTOCURRENCY" || s.endsWith("-USD") || s.endsWith("-USDT")) {
    return "crypto";
  }
  if (s.endsWith(".CA") || ex === "CAI" || ex.includes("CAIRO") || ex.includes("EGX")) {
    return "egx_stock";
  }
  if (s === "GC=F" || s === "GLD" || s === "IAU" || s === "SGOL") {
    return "gold";
  }
  return "global_stock";
}

export async function searchMarketSymbols(
  query: string,
  market: "egx" | "global" | "crypto" | "all" = "all",
): Promise<MarketSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  // Always compute instant bilingual fuzzy matches locally so Arabic/EGX works everywhere (Web & Android APK)
  const localHits = searchMarketDirectory(q, market, 12);

  // On web, prefer the Express /api/market/search proxy (which runs directory + Yahoo + EGX probe)
  if (!isNativeApp()) {
    try {
      const data = await apiGet<{ results?: MarketSearchResult[] }>(
        `/api/market/search?q=${encodeURIComponent(q)}&market=${encodeURIComponent(market)}`,
      );
      if (Array.isArray(data?.results) && data.results.length > 0) {
        return data.results;
      }
      if (Array.isArray(data?.results)) {
        return localHits;
      }
    } catch {
      // Fall through to local + native direct search
    }
  }

  const seen = new Set<string>();
  const merged: MarketSearchResult[] = [];
  for (const h of localHits) {
    const sym = h.symbol.toUpperCase();
    if (seen.has(sym)) continue;
    seen.add(sym);
    merged.push(h);
  }

  // On native Capacitor (Android/iOS), search TradingView EGX catalog for Egyptian stocks
  // and Yahoo Finance for Global/Crypto via CapacitorHttp (no CORS restrictions)
  if (isNativeApp()) {
    if (market === "egx" || market === "all") {
      const catalog = await getNativeEgxCatalog();
      const tvHits = searchTradingViewEgxCatalog(catalog, q, 12);
      for (const hit of tvHits) {
        const sym = hit.symbol.toUpperCase();
        if (seen.has(sym)) continue;
        seen.add(sym);
        merged.push(hit);
      }
    }

    const latinQ = q.replace(/[^a-zA-Z0-9.\s&^=-]/g, "").trim().slice(0, 50);
    const hasArabic = /[\u0600-\u06FF]/.test(q);
    if (market !== "egx" && latinQ.length >= 2 && (!hasArabic || merged.length === 0)) {
      const queries = [latinQ];
      if (market === "crypto" && !latinQ.toUpperCase().includes("-USD")) {
        queries.push(`${latinQ.toUpperCase()}-USD`);
      }

      for (const variant of queries) {
        try {
          const data = await fetchJsonDirect<{
            quotes?: Array<{
              symbol?: string;
              shortname?: string;
              longname?: string;
              exchDisp?: string;
              exchange?: string;
              quoteType?: string;
            }>;
          }>(
            `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(variant)}&quotesCount=10&newsCount=0&enableFuzzyQuery=true`,
            8_000,
          );
          for (const item of data?.quotes ?? []) {
            const sym = String(item.symbol ?? "").trim().toUpperCase();
            if (!sym || seen.has(sym)) continue;
            const qt = String(item.quoteType ?? "");
            if (
              !["EQUITY", "ETF", "CRYPTOCURRENCY", "MUTUALFUND", "FUTURE", "INDEX"].includes(
                qt.toUpperCase(),
              )
            ) {
              continue;
            }
            const exchange = String(item.exchDisp || item.exchange || "");
            const assetClass = classifyQuote(sym, exchange, qt);
            if (assetClass === "egx_stock") continue;
            if (market === "crypto" && assetClass !== "crypto") continue;
            if (market === "global" && assetClass !== "global_stock" && assetClass !== "gold") {
              continue;
            }
            const known = findDirectoryAssetBySymbol(sym);
            seen.add(sym);
            merged.push({
              symbol: sym,
              egxCode: known?.egxCode,
              name: known?.nameEn || String(item.longname || item.shortname || sym),
              nameAr: known?.nameAr,
              exchange: known?.exchange || exchange || "Global",
              quoteType: qt,
              currency: known?.currency || "USD",
              assetClass,
            });
          }
        } catch {
          // Ignore individual variant errors
        }
      }
    }
  }

  return merged.slice(0, 14);
}

export async function fetchSymbolChart(
  symbol: string,
  range: "1mo" | "3mo" | "6mo" | "1y" = "1y",
  forceRefresh = false,
): Promise<MarketQuoteCache> {
  const rawSym = symbol.trim().toUpperCase();
  const alias = resolveDirectorySymbolAlias(rawSym);
  const resolvedSym = alias ? alias.symbol : rawSym;

  if (!isNativeApp()) {
    try {
      const params = new URLSearchParams({
        symbol: resolvedSym,
        range,
      });
      if (forceRefresh) params.set("refresh", "1");
      const data = await apiGet<MarketQuoteCache>(`/api/market/chart?${params.toString()}`);
      if (!isValidMarketQuote(data)) {
        throw new Error(`Invalid market quote received for ${resolvedSym}`);
      }
      return data;
    } catch (err) {
      // On web without Express backend, we cannot bypass Yahoo CORS; rethrow clear error
      throw err instanceof Error ? err : new Error("Failed to fetch live market data");
    }
  }

  // Native Capacitor app: EGX stocks use live TradingView + StockAnalysis (never stale Yahoo .CA)
  if (isEgxSymbol(resolvedSym)) {
    return fetchEgxTradingViewDirect(resolvedSym, range);
  }
  return fetchYahooChartDirect(resolvedSym, range);
}

async function fetchTextNative(url: string, timeoutMs = 10_000): Promise<string | null> {
  if (!isNativeApp()) return null;
  try {
    const res = await CapacitorHttp.get({
      url,
      headers: {
        ...MOBILE_HEADERS,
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

async function fetchDirectGoldAndFx(): Promise<GoldFxSnapshot> {
  // 1. Fetch live FX rates & (on native Capacitor) live Egypt local Sabayek gold market in parallel
  const [fxData, sabayekHtml] = await Promise.all([
    fetchJsonDirect<{ rates?: Record<string, number> }>(
      "https://open.er-api.com/v6/latest/USD",
      8_000,
    ).catch(() => null),
    fetchTextNative("https://www.sabayekegypt.com/", 9_000),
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

  if (isNativeApp()) {
    try {
      const goldChart = await fetchYahooChartDirect("GC=F", "1y");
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
        const egpChart = await fetchYahooChartDirect("EGP=X", "1mo");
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
    const spotRes = await fetchJsonDirect<{ price?: number }>(
      "https://api.gold-api.com/price/XAU",
      8_000,
    ).catch(() => null);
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

  if (!isValidGoldFxSnapshot(snapshot)) {
    throw new Error("Invalid Gold & FX snapshot computed");
  }
  return snapshot;
}

export async function fetchLiveGoldAndFx(
  forceRefresh = false,
): Promise<GoldFxSnapshot> {
  if (!isNativeApp()) {
    try {
      const qs = forceRefresh ? "?refresh=1" : "";
      const data = await apiGet<GoldFxSnapshot>(`/api/market/gold-fx${qs}`);
      if (isValidGoldFxSnapshot(data)) {
        return data;
      }
    } catch {
      // Fall through to direct public live Gold & FX feed (e.g., static web deployment)
    }
  }
  return fetchDirectGoldAndFx();
}
