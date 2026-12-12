import express from "express";
import type { Request, Response } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const YAHOO_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "application/json,text/plain,*/*",
};

const VALID_SYMBOL_RE = /^[A-Z0-9.=^-]{1,20}$/;
const ALLOWED_RANGES = new Set(["1mo", "3mo", "6mo", "1y", "2y"]);
const ALLOWED_UPSTREAM_HOSTS = new Set([
  "query1.finance.yahoo.com",
  "query2.finance.yahoo.com",
  "open.er-api.com",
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
  name: string;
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

  // 1. Live Symbol Search (only queried on demand inside the Add Asset modal)
  app.get("/api/market/search", async (req: Request, res: Response) => {
    try {
      const rawQ = String(req.query.q ?? "").trim();
      const marketFilter = String(req.query.market ?? "all").toLowerCase();
      const cleanQ = rawQ.replace(/[^a-zA-Z0-9.\s&^=-]/g, "").trim().slice(0, 50);

      if (cleanQ.length < 1) {
        return res.json({ results: [] });
      }

      const cacheKey = `search:${marketFilter}:${cleanQ.toLowerCase()}`;
      const cached = getCached<{ results: SearchHit[] }>(cacheKey);
      if (cached) return res.json(cached);

      const queriesToRun: string[] = [cleanQ];
      if (marketFilter === "egx" && !cleanQ.toUpperCase().endsWith(".CA")) {
        queriesToRun.push(`${cleanQ.toUpperCase()}.CA`);
      } else if (marketFilter === "crypto" && !cleanQ.toUpperCase().includes("-USD")) {
        queriesToRun.push(`${cleanQ.toUpperCase()}-USD`);
      }

      const seen = new Set<string>();
      const results: SearchHit[] = [];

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

            if (marketFilter === "egx" && assetClass !== "egx_stock") continue;
            if (marketFilter === "crypto" && assetClass !== "crypto") continue;
            if (
              marketFilter === "global" &&
              assetClass !== "global_stock" &&
              assetClass !== "gold"
            ) {
              continue;
            }

            seen.add(sym);
            results.push({
              symbol: sym,
              name: String(item.longname || item.shortname || sym),
              exchange: exchange || (sym.endsWith(".CA") ? "Cairo (EGX)" : "Global"),
              quoteType,
              currency: sym.endsWith(".CA") ? "EGP" : "USD",
              assetClass,
            });
          }
        } catch {
          // Try next query variant gracefully
        }
      }

      // Direct ticker probe if EGX search didn't find exact .CA ticker
      if (marketFilter === "egx" && results.length === 0) {
        const candidate = cleanQ.toUpperCase().endsWith(".CA")
          ? cleanQ.toUpperCase()
          : `${cleanQ.toUpperCase().replace(/\s+/g, "")}.CA`;
        if (VALID_SYMBOL_RE.test(candidate)) {
          try {
            const probed = await fetchYahooChart(candidate, "1mo");
            results.push({
              symbol: probed.symbol,
              name: probed.name,
              exchange: probed.exchange || "Cairo (EGX)",
              quoteType: "EQUITY",
              currency: probed.currency,
              assetClass: "egx_stock",
            });
          } catch {
            // Ticker doesn't exist
          }
        }
      }

      const payload = { results: results.slice(0, 12) };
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
  app.get("/api/market/chart", async (req: Request, res: Response) => {
    try {
      const symbol = String(req.query.symbol ?? "").trim().toUpperCase();
      const range = String(req.query.range ?? "1y").trim();
      const force = req.query.refresh === "1";

      if (!symbol || !VALID_SYMBOL_RE.test(symbol)) {
        return res.status(400).json({ error: "Invalid ticker symbol" });
      }

      const data = await fetchYahooChart(symbol, range, force);
      return res.json(data);
    } catch (err) {
      return res.status(502).json({
        error:
          err instanceof Error ? err.message : "Failed to fetch live market data",
      });
    }
  });

  // 3. Live Gold Spot (GC=F) + Live USD/EGP FX + 1Y EGP/Gram Candle History
  app.get("/api/market/gold-fx", async (req: Request, res: Response) => {
    try {
      const force = req.query.refresh === "1";
      const cacheKey = "gold-fx:egp";
      const cached = getCached<Record<string, unknown>>(cacheKey, force);
      if (cached) return res.json(cached);

      // Fetch live FX rates & Gold futures in parallel
      const [fxResult, goldChart] = await Promise.all([
        safeFetchJson("https://open.er-api.com/v6/latest/USD", 8_000).catch(
          () => null,
        ),
        fetchYahooChart("GC=F", "1y", force),
      ]);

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
        // Fallback to Yahoo live FX pairs
        const [egpRes, eurRes, gbpRes] = await Promise.allSettled([
          fetchYahooChart("EGP=X", "1mo", force),
          fetchYahooChart("EUREGP=X", "1mo", force),
          fetchYahooChart("GBPEGP=X", "1mo", force),
        ]);
        if (egpRes.status === "fulfilled" && egpRes.value.price > 0) {
          usdEgp = egpRes.value.price;
          // SAR and AED are officially pegged to USD (3.75 and 3.6725)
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

      const OZ_TO_GRAM = 31.1034768;
      const factor24k = usdEgp / OZ_TO_GRAM;

      const gold24kEgp = Number((goldChart.price * factor24k).toFixed(2));
      const gold21kEgp = Number((gold24kEgp * (21 / 24)).toFixed(2));
      const gold18kEgp = Number((gold24kEgp * (18 / 24)).toFixed(2));

      const candles24kEgp: CandlePoint[] = goldChart.candles.map((c) => ({
        date: c.date,
        open: Number((c.open * factor24k).toFixed(2)),
        high: Number((c.high * factor24k).toFixed(2)),
        low: Number((c.low * factor24k).toFixed(2)),
        close: Number((c.close * factor24k).toFixed(2)),
        volume: c.volume,
      }));

      const payload = {
        usdEgp: Number(usdEgp.toFixed(4)),
        eurEgp: eurEgp ? Number(eurEgp.toFixed(4)) : Number((usdEgp * 1.08).toFixed(4)),
        gbpEgp: gbpEgp ? Number(gbpEgp.toFixed(4)) : undefined,
        sarEgp: sarEgp ? Number(sarEgp.toFixed(4)) : Number((usdEgp / 3.75).toFixed(4)),
        aedEgp: aedEgp ? Number(aedEgp.toFixed(4)) : Number((usdEgp / 3.6725).toFixed(4)),
        goldOunceUsd: goldChart.price,
        goldChangePercent: goldChart.changePercent,
        gold24kEgp,
        gold21kEgp,
        gold18kEgp,
        fiftyTwoWeekHigh24k: Number((goldChart.fiftyTwoWeekHigh * factor24k).toFixed(2)),
        fiftyTwoWeekLow24k: Number((goldChart.fiftyTwoWeekLow * factor24k).toFixed(2)),
        candles24kEgp,
        updatedAt: new Date().toISOString(),
      };

      setCached(cacheKey, payload, 3 * 60 * 1000);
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

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });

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

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Walleteer server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
