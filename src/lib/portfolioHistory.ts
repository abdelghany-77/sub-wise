import type { CandlePoint, InvestmentAssetClass } from "../types/investments";

export type EquityRange = "1M" | "3M" | "6M" | "1Y";

export interface PortfolioHistoryHoldingInput {
  id: string;
  assetClass: InvestmentAssetClass;
  quantity: number;
  currency: string;
  currentPrice: number;
  candles: CandlePoint[];
}

export interface PortfolioEquityPoint {
  date: string;
  portfolioValue: number;
  stocksValue: number;
  goldValue: number;
  otherValue: number;
  portfolioPct: number;
  goldPct: number | null;
  egx30Pct: number | null;
}

const RANGE_DAYS: Record<EquityRange, number> = {
  "1M": 30,
  "3M": 92,
  "6M": 183,
  "1Y": 365,
};

function cutoffIsoDate(range: EquityRange): string {
  const d = new Date(Date.now() - RANGE_DAYS[range] * 86400 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function buildCloseLookup(candles: CandlePoint[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of candles) {
    if (c.date && Number.isFinite(c.close) && c.close > 0) {
      m.set(c.date, c.close);
    }
  }
  return m;
}

/**
 * Reconstructs historical portfolio equity curve & benchmark % comparison from real
 * daily candles of each holding, carrying forward across non-overlapping exchange calendars
 * (e.g. EGX Sun-Thu vs Global Mon-Fri).
 */
export function buildPortfolioEquitySeries(params: {
  holdings: PortfolioHistoryHoldingInput[];
  convertToDisplayCurrency: (amount: number, fromCurrency: string) => number;
  range: EquityRange;
  goldCandles24k?: CandlePoint[];
  egx30Candles?: CandlePoint[];
}): PortfolioEquityPoint[] {
  const {
    holdings,
    convertToDisplayCurrency,
    range,
    goldCandles24k = [],
    egx30Candles = [],
  } = params;
  if (holdings.length === 0) return [];

  const cutoff = cutoffIsoDate(range);

  // Collect union of all trading dates across user holdings in the chosen window
  const dateSet = new Set<string>();
  const holdingLookups = holdings.map((h) => {
    const lookup = buildCloseLookup(h.candles);
    for (const d of lookup.keys()) {
      if (d >= cutoff) dateSet.add(d);
    }
    // Find latest known close on or before cutoff as initial carry-forward seed
    let seedPrice = h.currentPrice;
    const sorted = [...h.candles]
      .filter((c) => Number.isFinite(c.close) && c.close > 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (sorted.length > 0) {
      seedPrice = sorted[0].close;
      for (const c of sorted) {
        if (c.date <= cutoff) seedPrice = c.close;
        else break;
      }
    }
    return { holding: h, lookup, lastKnown: seedPrice };
  });

  if (dateSet.size < 2) return [];

  const dates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
  const goldLookup = buildCloseLookup(goldCandles24k);
  const egxLookup = buildCloseLookup(egx30Candles);

  let lastGold: number | null = null;
  let baseGold: number | null = null;
  for (const c of goldCandles24k) {
    if (c.date <= dates[0] && Number.isFinite(c.close) && c.close > 0) {
      lastGold = c.close;
    }
  }

  let lastEgx: number | null = null;
  let baseEgx: number | null = null;
  for (const c of egx30Candles) {
    if (c.date <= dates[0] && Number.isFinite(c.close) && c.close > 0) {
      lastEgx = c.close;
    }
  }

  const rawPoints: Array<{
    date: string;
    portfolioValue: number;
    stocksValue: number;
    goldValue: number;
    otherValue: number;
    goldClose: number | null;
    egxClose: number | null;
  }> = [];

  for (const date of dates) {
    let stocksValue = 0;
    let goldValue = 0;
    let otherValue = 0;

    for (const entry of holdingLookups) {
      const exact = entry.lookup.get(date);
      if (typeof exact === "number" && exact > 0) {
        entry.lastKnown = exact;
      }
      const price =
        entry.holding.assetClass === "fixed_income" ? entry.holding.currentPrice : entry.lastKnown;
      const nativeVal =
        entry.holding.assetClass === "fixed_income" ? price : entry.holding.quantity * price;
      const dispVal = convertToDisplayCurrency(nativeVal, entry.holding.currency);
      if (!Number.isFinite(dispVal)) continue;

      if (entry.holding.assetClass === "egx_stock" || entry.holding.assetClass === "global_stock") {
        stocksValue += dispVal;
      } else if (entry.holding.assetClass === "gold") {
        goldValue += dispVal;
      } else {
        otherValue += dispVal;
      }
    }

    const gExact = goldLookup.get(date);
    if (typeof gExact === "number" && gExact > 0) lastGold = gExact;
    if (baseGold === null && lastGold !== null) baseGold = lastGold;

    const eExact = egxLookup.get(date);
    if (typeof eExact === "number" && eExact > 0) lastEgx = eExact;
    if (baseEgx === null && lastEgx !== null) baseEgx = lastEgx;

    const portfolioValue = stocksValue + goldValue + otherValue;
    if (portfolioValue <= 0) continue;

    rawPoints.push({
      date,
      portfolioValue: Number(portfolioValue.toFixed(2)),
      stocksValue: Number(stocksValue.toFixed(2)),
      goldValue: Number(goldValue.toFixed(2)),
      otherValue: Number(otherValue.toFixed(2)),
      goldClose: lastGold,
      egxClose: lastEgx,
    });
  }

  if (rawPoints.length < 2) return [];
  const startVal = rawPoints[0].portfolioValue;

  return rawPoints.map((pt) => ({
    date: pt.date,
    portfolioValue: pt.portfolioValue,
    stocksValue: pt.stocksValue,
    goldValue: pt.goldValue,
    otherValue: pt.otherValue,
    portfolioPct:
      startVal > 0 ? Number((((pt.portfolioValue - startVal) / startVal) * 100).toFixed(2)) : 0,
    goldPct:
      baseGold && pt.goldClose
        ? Number((((pt.goldClose - baseGold) / baseGold) * 100).toFixed(2))
        : null,
    egx30Pct:
      baseEgx && pt.egxClose
        ? Number((((pt.egxClose - baseEgx) / baseEgx) * 100).toFixed(2))
        : null,
  }));
}
