import type { CandlePoint } from "../types/investments";

export function roundPrice(v: number): number {
  if (!Number.isFinite(v)) return 0;
  if (v >= 1000) return Math.round(v * 100) / 100;
  if (v >= 1) return Math.round(v * 100) / 100;
  return Math.round(v * 10000) / 10000;
}

export function calcSMA(values: number[], period: number): number | null {
  if (values.length < period || period <= 0) return null;
  let sum = 0;
  for (let i = values.length - period; i < values.length; i++) {
    sum += values[i];
  }
  return sum / period;
}

export function calcEMASeries(values: number[], period: number): number[] {
  if (values.length < period || period <= 0) return [];
  const k = 2 / (period + 1);
  let ema = 0;
  for (let i = 0; i < period; i++) ema += values[i];
  ema /= period;
  const series: number[] = [ema];
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    series.push(ema);
  }
  return series;
}

/** Wilder's RSI(14) */
export function calcRSI(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function calcMACD(closes: number[]) {
  if (closes.length < 35) {
    return {
      ema12: null,
      ema26: null,
      macd: null,
      signal: null,
      histogram: null,
      slopePositive: false,
    };
  }
  const ema12Series = calcEMASeries(closes, 12);
  const ema26Series = calcEMASeries(closes, 26);
  // Align tails: ema12 starts at index 11, ema26 starts at index 25 (offset = 14)
  const offset = 26 - 12;
  const macdSeries: number[] = [];
  for (let i = 0; i < ema26Series.length; i++) {
    macdSeries.push(ema12Series[i + offset] - ema26Series[i]);
  }
  const signalSeries = calcEMASeries(macdSeries, 9);
  if (signalSeries.length < 2) {
    return {
      ema12: ema12Series[ema12Series.length - 1] ?? null,
      ema26: ema26Series[ema26Series.length - 1] ?? null,
      macd: macdSeries[macdSeries.length - 1] ?? null,
      signal: null,
      histogram: null,
      slopePositive: false,
    };
  }
  const latestMacd = macdSeries[macdSeries.length - 1];
  const latestSignal = signalSeries[signalSeries.length - 1];
  const prevMacd = macdSeries[macdSeries.length - 2];
  const prevSignal = signalSeries[signalSeries.length - 2];
  const hist = latestMacd - latestSignal;
  const prevHist = prevMacd - prevSignal;

  return {
    ema12: ema12Series[ema12Series.length - 1],
    ema26: ema26Series[ema26Series.length - 1],
    macd: latestMacd,
    signal: latestSignal,
    histogram: hist,
    slopePositive: hist > prevHist,
  };
}

export function calcBollinger(closes: number[], period = 20, mult = 2) {
  if (closes.length < period) {
    return { upper: null, middle: null, lower: null, percentB: null };
  }
  const slice = closes.slice(-period);
  const middle = slice.reduce((s, v) => s + v, 0) / period;
  const variance =
    slice.reduce((s, v) => s + (v - middle) ** 2, 0) / period;
  const stdDev = Math.sqrt(variance);
  const upper = middle + mult * stdDev;
  const lower = middle - mult * stdDev;
  const latest = closes[closes.length - 1];
  const percentB = upper > lower ? (latest - lower) / (upper - lower) : 0.5;
  return { upper, middle, lower, percentB };
}

export function calcATR(candles: CandlePoint[], period = 14): number | null {
  if (candles.length < period + 1) return null;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const cur = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prevClose),
      Math.abs(cur.low - prevClose),
    );
    trs.push(tr);
  }
  let atr = trs.slice(0, period).reduce((s, v) => s + v, 0) / period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return atr;
}

export function calcMaxDrawdown(closes: number[]): number {
  if (closes.length < 2) return 0;
  let peak = closes[0];
  let maxDd = 0;
  for (const c of closes) {
    if (c > peak) peak = c;
    if (peak > 0) {
      const dd = ((peak - c) / peak) * 100;
      if (dd > maxDd) maxDd = dd;
    }
  }
  return maxDd;
}

export function detectSupportResistance(
  candles: CandlePoint[],
  currentPrice: number,
) {
  const recent = candles.slice(-65);
  if (recent.length < 5) {
    return {
      support: currentPrice * 0.93,
      resistance: currentPrice * 1.1,
    };
  }

  const swingLows: number[] = [];
  const swingHighs: number[] = [];

  for (let i = 2; i < recent.length - 2; i++) {
    const l = recent[i].low;
    const h = recent[i].high;
    if (
      l <= recent[i - 1].low &&
      l <= recent[i - 2].low &&
      l <= recent[i + 1].low &&
      l <= recent[i + 2].low
    ) {
      swingLows.push(l);
    }
    if (
      h >= recent[i - 1].high &&
      h >= recent[i - 2].high &&
      h >= recent[i + 1].high &&
      h >= recent[i + 2].high
    ) {
      swingHighs.push(h);
    }
  }

  const belowSupports = swingLows
    .filter((v) => v <= currentPrice * 0.995)
    .sort((a, b) => b - a);
  const aboveResistances = swingHighs
    .filter((v) => v >= currentPrice * 1.005)
    .sort((a, b) => a - b);

  const minRecent = Math.min(...recent.map((c) => c.low));
  const maxRecent = Math.max(...recent.map((c) => c.high));

  const support =
    belowSupports[0] ?? (minRecent < currentPrice ? minRecent : currentPrice * 0.94);
  const resistance =
    aboveResistances[0] ?? (maxRecent > currentPrice ? maxRecent : currentPrice * 1.1);

  return { support, resistance };
}
