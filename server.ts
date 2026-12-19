import express from "express";
import type { Request, Response } from "express";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  findDirectoryAssetBySymbol,
  normalizeSearchText,
  resolveDirectorySymbolAlias,
  searchMarketDirectory,
} from "./src/lib/marketDirectory.ts";
import { parseSabayekEgyptHtml } from "./src/lib/egyptGoldParser.ts";
import {
  buildStockAnalysisEgxHistoryUrl,
  buildTradingViewEgxCatalogBody,
  buildTradingViewEgxScanBody,
  buildEgxQuoteFromTradingView,
  extractEgxCode,
  isEgxSymbol,
  searchTradingViewEgxCatalog,
  TRADINGVIEW_EGX_SCAN_URL,
  type StockAnalysisHistoryResponse,
  type TradingViewScanResponse,
  type TradingViewScanRow,
} from "./src/lib/egxTradingView.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";
const DISABLE_HMR = process.env.DISABLE_HMR === "true";

const YAHOO_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "application/json,text/plain,*/*",
};

const VALID_SYMBOL_RE = /^[A-Z0-9.=^:-]{1,24}$/;
const ALLOWED_RANGES = new Set(["1mo", "3mo", "6mo", "1y", "2y"]);
const ALLOWED_UPSTREAM_HOSTS = new Set([
  "query1.finance.yahoo.com",
  "query2.finance.yahoo.com",
  "open.er-api.com",
  "www.sabayekegypt.com",
  "scanner.tradingview.com",
  "stockanalysis.com",
]);

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
  fetchedAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string, forceRefresh = false): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  const now = Date.now();
  // Even on forceRefresh, protect upstream from rapid spam (< 15s)
  if (forceRefresh && now - entry.fetchedAt > 15_000) {
    return null;
  }
  if (now < entry.expiresAt) {
    return entry.data as T;
  }
  return null;
}

function setCached<T>(key: string, data: T, ttlMs: number): void {
  const now = Date.now();
  cache.set(key, { data, expiresAt: now + ttlMs, fetchedAt: now });
  // Bound memory cache size
  if (cache.size > 400) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
}

async function safeFetchJson(
  urlStr: string,
  timeoutMs = 10_000,
): Promise<unknown> {
  const parsed = new URL(urlStr);
  if (
    parsed.protocol !== "https:" ||
    !ALLOWED_UPSTREAM_HOSTS.has(parsed.hostname)
  ) {
    throw new Error("Blocked upstream host");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(parsed.toString(), {
      headers: YAHOO_HEADERS,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Upstream returned HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function safeFetchText(
  urlStr: string,
  timeoutMs = 10_000,
): Promise<string> {
  const parsed = new URL(urlStr);
  if (
    parsed.protocol !== "https:" ||
    !ALLOWED_UPSTREAM_HOSTS.has(parsed.hostname)
  ) {
    throw new Error("Blocked upstream host");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(parsed.toString(), {
      headers: {
        "User-Agent": YAHOO_HEADERS["User-Agent"],
        Accept: "text/html,application/xhtml+xml,*/*",
        "Accept-Language": "ar-EG,ar;q=0.9,en;q=0.8",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Upstream returned HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function safePostJson(
  urlStr: string,
  body: unknown,
  timeoutMs = 10_000,
): Promise<unknown> {
  const parsed = new URL(urlStr);
  if (
    parsed.protocol !== "https:" ||
    !ALLOWED_UPSTREAM_HOSTS.has(parsed.hostname)
  ) {
    throw new Error("Blocked upstream host");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(parsed.toString(), {
      method: "POST",
      headers: {
        ...YAHOO_HEADERS,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Upstream returned HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getTradingViewEgxCatalog(): Promise<TradingViewScanRow[]> {
  const cacheKey = "tv:egx:catalog:v1";
  const cached = getCached<TradingViewScanRow[]>(cacheKey);
  if (cached) return cached;

  const raw = (await safePostJson(
    TRADINGVIEW_EGX_SCAN_URL,
    buildTradingViewEgxCatalogBody(),
    10_000,
  )) as TradingViewScanResponse;
  const rows = Array.isArray(raw?.data) ? raw.data : [];
  if (rows.length > 0) {
    setCached(cacheKey, rows, 6 * 60 * 60 * 1000);
  }
  return rows;
}

async function fetchEgxTradingViewChart(
  rawSymbol: string,
  range = "1y",
  forceRefresh = false,
): Promise<ChartPayload> {
  const reqSym = rawSymbol.trim().toUpperCase();
  const egxCode = extractEgxCode(reqSym);
  if (!/^[A-Z0-9]{1,12}$/.test(egxCode)) {
    throw new Error(`Invalid EGX ticker code: ${rawSymbol}`);
  }
  const safeRange = (
    ALLOWED_RANGES.has(range) ? range : "1y"
  ) as "1mo" | "3mo" | "6mo" | "1y" | "2y";
  const cacheKey = `egx:tv:${egxCode}:${safeRange}`;
  const cached = getCached<ChartPayload>(cacheKey, forceRefresh);
  if (cached) {
    return {
      ...cached,
      symbol: reqSym.endsWith(".CA") ? reqSym : `${egxCode}.CA`,
    };
  }

  const [tvRaw, saRaw] = await Promise.all([
    safePostJson(
      TRADINGVIEW_EGX_SCAN_URL,
      buildTradingViewEgxScanBody([egxCode]),
      10_000,
    ) as Promise<TradingViewScanResponse>,
    safeFetchJson(buildStockAnalysisEgxHistoryUrl(egxCode), 10_000).catch(
      () => null,
    ) as Promise<StockAnalysisHistoryResponse | null>,
  ]);

  const tvRow = tvRaw?.data?.[0];
  if (!tvRow) {
    throw new Error(`EGX ticker "${egxCode}" not found on TradingView Cairo Exchange`);
  }

  const payload = buildEgxQuoteFromTradingView({
    tvRow,
    saHistory: saRaw,
    requestedSymbol: reqSym.endsWith(".CA") ? reqSym : `${egxCode}.CA`,
    range: safeRange,
  });

  setCached(cacheKey, payload, 60 * 1000);
  return payload;
}

interface CandlePoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface ChartPayload {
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

async function fetchYahooChart(
  symbol: string,
  range = "1y",
  forceRefresh = false,
): Promise<ChartPayload> {
  const sym = symbol.trim().toUpperCase();
  if (!VALID_SYMBOL_RE.test(sym)) {
    throw new Error("Invalid ticker symbol format");
  }
  const safeRange = ALLOWED_RANGES.has(range) ? range : "1y";
  const cacheKey = `chart:${sym}:${safeRange}`;
  const cached = getCached<ChartPayload>(cacheKey, forceRefresh);
  if (cached) return cached;

  const queryPath = `/v8/finance/chart/${encodeURIComponent(sym)}?range=${safeRange}&interval=1d&includePrePost=false`;
  let raw: unknown;
  try {
    raw = await safeFetchJson(`https://query1.finance.yahoo.com${queryPath}`);
  } catch {
    raw = await safeFetchJson(`https://query2.finance.yahoo.com${queryPath}`);
  }

  const chartRoot = (raw as { chart?: { result?: Array<Record<string, unknown>>; error?: { description?: string } } })?.chart;
  if (!chartRoot || chartRoot.error || !chartRoot.result?.[0]) {
    throw new Error(
      chartRoot?.error?.description || `No market data found for ${sym}`,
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
  const timestamps = result.timestamp ?? [];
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

    // Deduplicate same-day bar (keep latest)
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
    throw new Error(`No valid price returned for ${sym}`);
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

  const payload: ChartPayload = {
    symbol: String(meta.symbol || sym),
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

  setCached(cacheKey, payload, 2 * 60 * 1000);
  return payload;
}

interface SearchHit {
  symbol: string;
  egxCode?: string;
  name: string;
  nameAr?: string;
  exchange: string;
  quoteType: string;
  currency: string;
  assetClass: "egx_stock" | "global_stock" | "gold" | "crypto";
}

function classifyQuote(symbol: string, exchange: string, quoteType: string): SearchHit["assetClass"] {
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

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  // 1. Live Symbol Search (Arabic + typo-tolerant bilingual EGX directory + Yahoo live search + direct EGX probe)
  app.get("/api/market/search", async (req: Request, res: Response) => {
    try {
      const rawQ = String(req.query.q ?? "").trim().slice(0, 80);
      const rawMarket = String(req.query.market ?? "all").toLowerCase();
      const marketFilter: "egx" | "global" | "crypto" | "all" =
        rawMarket === "egx" || rawMarket === "global" || rawMarket === "crypto"
          ? rawMarket
          : "all";

      const normQ = normalizeSearchText(rawQ);
      if (normQ.length < 1) {
        return res.json({ results: [] });
      }

      const cacheKey = `search:v2:${marketFilter}:${normQ}`;
      const cached = getCached<{ results: SearchHit[] }>(cacheKey);
      if (cached) return res.json(cached);

      const seen = new Set<string>();
      const results: SearchHit[] = [];

      // Layer 1: Bilingual Arabic + English + typo-tolerant fuzzy EGX/Global/Crypto directory
      const dirHits = searchMarketDirectory(rawQ, marketFilter, 12);
      for (const hit of dirHits) {
        const sym = hit.symbol.toUpperCase();
        if (seen.has(sym)) continue;
        seen.add(sym);
        results.push(hit);
      }

      // Layer 2: Live TradingView EGX Catalog (ALL ~299 EGX listed stocks) for EGX/all searches
      if (marketFilter === "egx" || marketFilter === "all") {
        try {
          const catalog = await getTradingViewEgxCatalog();
          const tvHits = searchTradingViewEgxCatalog(catalog, rawQ, 12);
          for (const hit of tvHits) {
            const sym = hit.symbol.toUpperCase();
            if (seen.has(sym)) continue;
            seen.add(sym);
            results.push(hit);
          }
        } catch {
          // Directory layer already covers top EGX stocks
        }
      }

      // Layer 3: Live Yahoo Finance search for Global stocks & Crypto
      const latinQ = rawQ.replace(/[^a-zA-Z0-9.\s&^=-]/g, "").trim().slice(0, 50);
      const hasArabic = /[\u0600-\u06FF]/.test(rawQ);

      if (marketFilter !== "egx" && latinQ.length >= 2 && (!hasArabic || results.length === 0)) {
        const queriesToRun: string[] = [latinQ];
        if (marketFilter === "crypto" && !latinQ.toUpperCase().includes("-USD")) {
          queriesToRun.push(`${latinQ.toUpperCase()}-USD`);
        }

        for (const q of queriesToRun) {
          const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=12&newsCount=0&enableFuzzyQuery=true`;
          try {
            const data = (await safeFetchJson(url, 8_000)) as {
              quotes?: Array<{
                symbol?: string;
                shortname?: string;
                longname?: string;
                exchDisp?: string;
                exchange?: string;
                quoteType?: string;
              }>;
            };

            for (const item of data.quotes ?? []) {
              const sym = String(item.symbol ?? "").trim().toUpperCase();
              if (!sym || seen.has(sym) || !VALID_SYMBOL_RE.test(sym)) continue;
              const quoteType = String(item.quoteType ?? "");
              if (
                !["EQUITY", "ETF", "CRYPTOCURRENCY", "MUTUALFUND", "FUTURE", "INDEX"].includes(
                  quoteType.toUpperCase(),
                )
              ) {
                continue;
              }
              const exchange = String(item.exchDisp || item.exchange || "");
              const assetClass = classifyQuote(sym, exchange, quoteType);

              if (marketFilter === "crypto" && assetClass !== "crypto") continue;
              if (
                marketFilter === "global" &&
                assetClass !== "global_stock" &&
                assetClass !== "gold"
              ) {
                continue;
              }

              const known = findDirectoryAssetBySymbol(sym);
              seen.add(sym);
              results.push({
                symbol: sym,
                egxCode: known?.egxCode ?? (sym.endsWith(".CA") ? sym.replace(/\.CA$/i, "") : undefined),
                name: known?.nameEn || String(item.longname || item.shortname || sym),
                nameAr: known?.nameAr,
                exchange: known?.exchange || exchange || (sym.endsWith(".CA") ? "EGX" : "Global"),
                quoteType,
                currency: known?.currency || (sym.endsWith(".CA") ? "EGP" : "USD"),
                assetClass,
              });
            }
          } catch {
            // Try next query variant gracefully
          }
        }
      }

      // Layer 4: Direct TradingView EGX probe for ANY 2-12 char Latin ticker not yet found
      if ((marketFilter === "egx" || marketFilter === "all") && latinQ.length >= 2) {
        const compact = latinQ.toUpperCase().replace(/\s+/g, "");
        if (/^[A-Z0-9]{2,12}(\.CA)?$/.test(compact)) {
          const alias = resolveDirectorySymbolAlias(compact);
          const candidate = alias
            ? alias.symbol
            : compact.endsWith(".CA")
              ? compact
              : `${compact}.CA`;

          if (!seen.has(candidate) && VALID_SYMBOL_RE.test(candidate)) {
            try {
              const probed = await fetchEgxTradingViewChart(candidate, "1mo");
              const probedSym = probed.symbol.toUpperCase();
              if (!seen.has(probedSym)) {
                seen.add(probedSym);
                results.unshift({
                  symbol: probedSym,
                  egxCode: alias?.egxCode ?? extractEgxCode(probedSym),
                  name: alias?.nameEn || probed.name,
                  nameAr: alias?.nameAr,
                  exchange: "EGX",
                  quoteType: "EQUITY",
                  currency: probed.currency,
                  assetClass: "egx_stock",
                });
              }
            } catch {
              // Ticker doesn't exist on EGX
            }
          }
        }
      }

      const payload = { results: results.slice(0, 14) };
      setCached(cacheKey, payload, 10 * 60 * 1000);
      return res.json(payload);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : "Market search unavailable",
        results: [],
      });
    }
  });

  // 2. Live Quote + Historical OHLCV Candles for a Single User Symbol
  //    - EGX (.CA) -> TradingView Egypt Scanner (exact live EGX price) + StockAnalysis 1Y OHLCV
  //    - Global Stocks & Crypto -> Yahoo Finance (verified matching TradingView)
  app.get("/api/market/chart", async (req: Request, res: Response) => {
    try {
      const rawSymbol = String(req.query.symbol ?? "").trim().toUpperCase();
      const range = String(req.query.range ?? "1y").trim();
      const force = req.query.refresh === "1";

      if (!rawSymbol || !VALID_SYMBOL_RE.test(rawSymbol)) {
        return res.status(400).json({ error: "Invalid ticker symbol" });
      }

      if (isEgxSymbol(rawSymbol)) {
        const data = await fetchEgxTradingViewChart(rawSymbol, range, force);
        return res.json(data);
      }

      // Global stocks & crypto via Yahoo Finance
      const alias = resolveDirectorySymbolAlias(rawSymbol);
      const symbol = alias ? alias.symbol : rawSymbol;
      const data = await fetchYahooChart(symbol, range, force);
      return res.json(data);
    } catch (err) {
      return res.status(502).json({
        error:
          err instanceof Error ? err.message : "Failed to fetch live market data",
      });
    }
  });

  // 3. Live Egypt Local Gold Market (Sabayek Egypt) + Global Gold (GC=F 1Y candles) + Live FX
  app.get("/api/market/gold-fx", async (req: Request, res: Response) => {
    try {
      const force = req.query.refresh === "1";
      const cacheKey = "gold-fx:egp:v2";
      const cached = getCached<Record<string, unknown>>(cacheKey, force);
      if (cached) return res.json(cached);

      // Fetch live FX rates, Gold 1Y candles, and Egypt local Sagha market in parallel
      const [fxResult, goldChartRes, sabayekHtml] = await Promise.all([
        safeFetchJson("https://open.er-api.com/v6/latest/USD", 8_000).catch(
          () => null,
        ),
        fetchYahooChart("GC=F", "1y", force).catch(() => null),
        safeFetchText("https://www.sabayekegypt.com/", 9_000).catch(() => null),
      ]);

      const egyptMarket = sabayekHtml ? parseSabayekEgyptHtml(sabayekHtml) : null;

      let usdEgp: number | null = null;
      let eurEgp: number | null = null;
      let gbpEgp: number | null = null;
      let sarEgp: number | null = null;
      let aedEgp: number | null = null;

      const rates = (fxResult as { rates?: Record<string, number> } | null)?.rates;
      if (rates && typeof rates.EGP === "number" && rates.EGP > 0) {
        usdEgp = rates.EGP;
        if (typeof rates.EUR === "number" && rates.EUR > 0) {
          eurEgp = usdEgp / rates.EUR;
        }
        if (typeof rates.GBP === "number" && rates.GBP > 0) {
          gbpEgp = usdEgp / rates.GBP;
        }
        if (typeof rates.SAR === "number" && rates.SAR > 0) {
          sarEgp = usdEgp / rates.SAR;
        }
        if (typeof rates.AED === "number" && rates.AED > 0) {
          aedEgp = usdEgp / rates.AED;
        }
      } else {
        // Fallback to Yahoo live FX pairs or Sabayek bank dollar
        const [egpRes, eurRes, gbpRes] = await Promise.allSettled([
          fetchYahooChart("EGP=X", "1mo", force),
          fetchYahooChart("EUREGP=X", "1mo", force),
          fetchYahooChart("GBPEGP=X", "1mo", force),
        ]);
        if (egpRes.status === "fulfilled" && egpRes.value.price > 0) {
          usdEgp = egpRes.value.price;
          sarEgp = usdEgp / 3.75;
          aedEgp = usdEgp / 3.6725;
        } else if (egyptMarket?.bankDollarEgp && egyptMarket.bankDollarEgp > 0) {
          usdEgp = egyptMarket.bankDollarEgp;
          sarEgp = usdEgp / 3.75;
          aedEgp = usdEgp / 3.6725;
        }
        if (eurRes.status === "fulfilled" && eurRes.value.price > 0) {
          eurEgp = eurRes.value.price;
        }
        if (gbpRes.status === "fulfilled" && gbpRes.value.price > 0) {
          gbpEgp = gbpRes.value.price;
        }
      }

      if (!usdEgp || !Number.isFinite(usdEgp) || usdEgp <= 0) {
        throw new Error("Live FX feed unavailable — refusing to serve unverified rates");
      }

      if (!goldChartRes && !egyptMarket) {
        throw new Error("Live Gold market feed unavailable");
      }

      const OZ_TO_GRAM = 31.1034768;
      const globalSpotFactor = usdEgp / OZ_TO_GRAM;

      // Prefer exact live Egypt Sagha karat prices when available; otherwise fall back to Global Spot × USD/EGP
      const gold24kEgp = egyptMarket
        ? Number(egyptMarket.karats.k24.sell.toFixed(2))
        : Number(((goldChartRes?.price ?? 0) * globalSpotFactor).toFixed(2));
      const gold21kEgp = egyptMarket
        ? Number(egyptMarket.karats.k21.sell.toFixed(2))
        : Number((gold24kEgp * (21 / 24)).toFixed(2));
      const gold18kEgp = egyptMarket
        ? Number(egyptMarket.karats.k18.sell.toFixed(2))
        : Number((gold24kEgp * (18 / 24)).toFixed(2));

      // Align 1Y Yahoo GC=F candles to the actual live Egypt 24K EGP price so technical zones match local market prices
      const candleFactor =
        goldChartRes && goldChartRes.price > 0
          ? gold24kEgp / goldChartRes.price
          : globalSpotFactor;

      const candles24kEgp: CandlePoint[] = (goldChartRes?.candles ?? []).map((c) => ({
        date: c.date,
        open: Number((c.open * candleFactor).toFixed(2)),
        high: Number((c.high * candleFactor).toFixed(2)),
        low: Number((c.low * candleFactor).toFixed(2)),
        close: Number((c.close * candleFactor).toFixed(2)),
        volume: c.volume,
      }));

      const payload = {
        usdEgp: Number(usdEgp.toFixed(4)),
        eurEgp: eurEgp ? Number(eurEgp.toFixed(4)) : Number((usdEgp * 1.08).toFixed(4)),
        gbpEgp: gbpEgp ? Number(gbpEgp.toFixed(4)) : undefined,
        sarEgp: sarEgp ? Number(sarEgp.toFixed(4)) : Number((usdEgp / 3.75).toFixed(4)),
        aedEgp: aedEgp ? Number(aedEgp.toFixed(4)) : Number((usdEgp / 3.6725).toFixed(4)),
        goldOunceUsd: goldChartRes?.price ?? Number(((gold24kEgp * OZ_TO_GRAM) / usdEgp).toFixed(2)),
        goldChangePercent: goldChartRes?.changePercent ?? 0,
        gold24kEgp,
        gold21kEgp,
        gold18kEgp,
        fiftyTwoWeekHigh24k: goldChartRes
          ? Number((goldChartRes.fiftyTwoWeekHigh * candleFactor).toFixed(2))
          : gold24kEgp,
        fiftyTwoWeekLow24k: goldChartRes
          ? Number((goldChartRes.fiftyTwoWeekLow * candleFactor).toFixed(2))
          : gold24kEgp,
        candles24kEgp,
        egyptMarket: egyptMarket ?? undefined,
        updatedAt: new Date().toISOString(),
      };

      setCached(cacheKey, payload, 2 * 60 * 1000);
      return res.json(payload);
    } catch (err) {
      return res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : "Failed to fetch live Gold & FX data",
      });
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: DISABLE_HMR ? false : { server: httpServer },
        ...(DISABLE_HMR ? { ws: false } : {}),
      },
      appType: "spa",
    });

    if (DISABLE_HMR) {
      // Serve a WebSocket-free @vite/client shim so dev CSS/modules work without
      // opening a failing HMR WebSocket ("WebSocket closed without opened.").
      app.get("/@vite/client", (_req: Request, res: Response) => {
        res.type("application/javascript").send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay {}
`);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Walleteer server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
