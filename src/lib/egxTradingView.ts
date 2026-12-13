import type {
  CandlePoint,
  MarketQuoteCache,
  MarketSearchResult,
} from "../types/investments";
import {
  findDirectoryAssetBySymbol,
  normalizeSearchText,
} from "./marketDirectory";

export const TRADINGVIEW_EGX_SCAN_URL =
  "https://scanner.tradingview.com/egypt/scan";

export const TRADINGVIEW_EGX_COLUMNS = [
  "name", // 0: ticker code (e.g. AMES)
  "description", // 1: company name
  "close", // 2: live/last close price
  "change", // 3: daily % change
  "change_abs", // 4: daily absolute change
  "open", // 5: day open
  "high", // 6: day high
  "low", // 7: day low
  "volume", // 8: day volume
  "price_52_week_high", // 9: 52W high
  "price_52_week_low", // 10: 52W low
  "currency", // 11: EGP or USD
] as const;

export interface TradingViewScanRow {
  s: string;
  d: Array<string | number | null>;
}

export interface TradingViewScanResponse {
  totalCount?: number;
  data?: TradingViewScanRow[];
}

interface StockAnalysisHistoryRow {
  t?: string;
  o?: number;
  h?: number;
  l?: number;
  c?: number;
  v?: number;
}

export interface StockAnalysisHistoryResponse {
  status?: number;
  data?: StockAnalysisHistoryRow[];
}

export function isEgxSymbol(rawSymbol: string): boolean {
  const s = rawSymbol.trim().toUpperCase();
  return s.endsWith(".CA") || s.startsWith("EGX:");
}

/**
 * Extracts the official EGX short ticker code (e.g. "AMES", "GOUR", "COMI")
 * from any input format ("AMES.CA", "EGX:AMES", or legacy Yahoo ISIN "EGS540S1C014.CA").
 */
export function extractEgxCode(rawSymbol: string): string {
  const s = rawSymbol.trim().toUpperCase();
  const known = findDirectoryAssetBySymbol(s);
  if (known?.egxCode) {
    return known.egxCode.toUpperCase();
  }
  return s.replace(/^EGX:/, "").replace(/\.CA$/, "");
}

export function buildTradingViewEgxScanBody(codes: string[]) {
  const cleanTickers = codes
    .map((c) => extractEgxCode(c))
    .filter((c) => /^[A-Z0-9]{1,12}$/.test(c))
    .map((c) => `EGX:${c}`);
  return {
    symbols: {
      tickers: cleanTickers,
      query: { types: [] },
    },
    columns: [...TRADINGVIEW_EGX_COLUMNS],
  };
}

export function buildTradingViewEgxCatalogBody() {
  return {
    filter: [
      { left: "type", operation: "in_range", right: ["stock", "dr", "fund"] },
    ],
    columns: ["name", "description", "currency", "close", "volume"],
    sort: { sortBy: "volume", sortOrder: "desc" },
    range: [0, 350],
  };
}

export function buildStockAnalysisEgxHistoryUrl(egxCode: string): string {
  const code = extractEgxCode(egxCode);
  return `https://stockanalysis.com/api/symbol/a/EGX-${encodeURIComponent(code)}/history?range=1Y`;
}

export function parseStockAnalysisCandles(
  raw: StockAnalysisHistoryResponse | null | undefined,
  range: "1mo" | "3mo" | "6mo" | "1y" | "2y" = "1y",
  liveCandle?: CandlePoint | null,
): CandlePoint[] {
  const rows = Array.isArray(raw?.data) ? raw.data : [];
  const candles: CandlePoint[] = [];

  for (const r of rows) {
    const date = typeof r?.t === "string" ? r.t.slice(0, 10) : "";
    const close = Number(r?.c);
    if (!date || !Number.isFinite(close) || close <= 0) continue;

    const open =
      typeof r?.o === "number" && Number.isFinite(r.o) && r.o > 0 ? r.o : close;
    const high =
      typeof r?.h === "number" && Number.isFinite(r.h) && r.h > 0
        ? r.h
        : Math.max(open, close);
    const low =
      typeof r?.l === "number" && Number.isFinite(r.l) && r.l > 0
        ? r.l
        : Math.min(open, close);
    const volume =
      typeof r?.v === "number" && Number.isFinite(r.v) && r.v >= 0 ? r.v : 0;

    candles.push({ date, open, high, low, close, volume });
  }

  // StockAnalysis returns newest-first; sort ascending chronologically
  candles.sort((a, b) => a.date.localeCompare(b.date));

  // Append or update latest candle with today's live TradingView quote
  if (liveCandle && Number.isFinite(liveCandle.close) && liveCandle.close > 0) {
    const last = candles[candles.length - 1];
    if (!last) {
      candles.push(liveCandle);
    } else if (last.date === liveCandle.date) {
      candles[candles.length - 1] = liveCandle;
    } else if (liveCandle.date > last.date) {
      // Only append if live price differs from last recorded day or it's a newer trading date
      candles.push(liveCandle);
    }
  }

  const limitMap: Record<string, number> = {
    "1mo": 24,
    "3mo": 66,
    "6mo": 132,
    "1y": 265,
    "2y": 520,
  };
  const limit = limitMap[range] ?? 265;
  return candles.slice(-limit);
}

export function buildEgxQuoteFromTradingView(params: {
  tvRow: TradingViewScanRow;
  saHistory?: StockAnalysisHistoryResponse | null;
  requestedSymbol: string;
  range?: "1mo" | "3mo" | "6mo" | "1y" | "2y";
}): MarketQuoteCache {
  const d = params.tvRow.d;
  const code = String(d[0] ?? extractEgxCode(params.requestedSymbol))
    .trim()
    .toUpperCase();
  const tvDesc = String(d[1] ?? code).trim();
  const close = Number(d[2]);
  const changePercentRaw = Number(d[3]);
  const changeAbsRaw = Number(d[4]);
  const openRaw = Number(d[5]);
  const highRaw = Number(d[6]);
  const lowRaw = Number(d[7]);
  const volumeRaw = Number(d[8]);
  const high52Raw = Number(d[9]);
  const low52Raw = Number(d[10]);
  const currency = String(d[11] || "EGP").trim().toUpperCase();

  if (!Number.isFinite(close) || close <= 0) {
    throw new Error(`No valid EGX live price returned for ${code}`);
  }

  const open = Number.isFinite(openRaw) && openRaw > 0 ? openRaw : close;
  const dayHigh =
    Number.isFinite(highRaw) && highRaw > 0 ? highRaw : Math.max(open, close);
  const dayLow =
    Number.isFinite(lowRaw) && lowRaw > 0 ? lowRaw : Math.min(open, close);
  const volume =
    Number.isFinite(volumeRaw) && volumeRaw >= 0 ? volumeRaw : 0;

  const change = Number.isFinite(changeAbsRaw) ? changeAbsRaw : 0;
  const previousClose =
    Number.isFinite(close - change) && close - change > 0
      ? Number((close - change).toFixed(4))
      : close;
  const changePercent = Number.isFinite(changePercentRaw)
    ? changePercentRaw
    : previousClose > 0
      ? (change / previousClose) * 100
      : 0;

  // Build Cairo local date (UTC+2) for today's live candle
  const nowCairo = new Date(Date.now() + 2 * 3600 * 1000);
  const todayCairo = `${nowCairo.getUTCFullYear()}-${String(nowCairo.getUTCMonth() + 1).padStart(2, "0")}-${String(nowCairo.getUTCDate()).padStart(2, "0")}`;

  const candles = parseStockAnalysisCandles(
    params.saHistory,
    params.range ?? "1y",
    {
      date: todayCairo,
      open,
      high: dayHigh,
      low: dayLow,
      close,
      volume,
    },
  );

  let calc52High = close;
  let calc52Low = close;
  for (const c of candles) {
    if (c.high > calc52High) calc52High = c.high;
    if (c.low < calc52Low && c.low > 0) calc52Low = c.low;
  }

  const fiftyTwoWeekHigh =
    Number.isFinite(high52Raw) && high52Raw > 0
      ? Math.max(high52Raw, calc52High)
      : calc52High;
  const fiftyTwoWeekLow =
    Number.isFinite(low52Raw) && low52Raw > 0
      ? Math.min(low52Raw, calc52Low)
      : calc52Low;

  // Preserve requested symbol if it's a valid .CA symbol so store quote cache keys match exactly
  const outSymbol = params.requestedSymbol.trim().toUpperCase().endsWith(".CA")
    ? params.requestedSymbol.trim().toUpperCase()
    : `${code}.CA`;

  const known = findDirectoryAssetBySymbol(outSymbol) ?? findDirectoryAssetBySymbol(`${code}.CA`);

  return {
    symbol: outSymbol,
    name: known?.nameEn || tvDesc || outSymbol,
    currency,
    exchange: "EGX",
    price: Number(close.toFixed(4)),
    previousClose,
    change: Number(change.toFixed(4)),
    changePercent: Number(changePercent.toFixed(4)),
    dayHigh,
    dayLow,
    fiftyTwoWeekHigh: Number(fiftyTwoWeekHigh.toFixed(4)),
    fiftyTwoWeekLow: Number(fiftyTwoWeekLow.toFixed(4)),
    volume,
    candles,
    updatedAt: new Date().toISOString(),
  };
}

export function searchTradingViewEgxCatalog(
  rows: TradingViewScanRow[],
  rawQuery: string,
  limit = 12,
): MarketSearchResult[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return [];
  const qCompact = q.replace(/\s+/g, "").replace(/\.ca$/i, "");

  const scored: Array<{ score: number; hit: MarketSearchResult }> = [];
  for (const row of rows) {
    const code = String(row.d?.[0] ?? "").trim().toUpperCase();
    const desc = String(row.d?.[1] ?? "").trim();
    const cur = String(row.d?.[2] || "EGP").trim().toUpperCase();
    if (!code) continue;

    const codeNorm = code.toLowerCase();
    const descNorm = normalizeSearchText(desc);

    let score = 0;
    if (codeNorm === qCompact) score = 1000;
    else if (codeNorm.startsWith(qCompact)) score = 800;
    else if (descNorm.includes(q)) score = 600;
    else if (qCompact.length >= 2 && codeNorm.includes(qCompact)) score = 450;

    if (score > 0) {
      const known = findDirectoryAssetBySymbol(`${code}.CA`);
      scored.push({
        score,
        hit: {
          symbol: known?.symbol ?? `${code}.CA`,
          egxCode: code,
          name: known?.nameEn || desc || code,
          nameAr: known?.nameAr,
          exchange: "EGX",
          quoteType: "EQUITY",
          currency: cur,
          assetClass: "egx_stock",
        },
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.hit);
}
