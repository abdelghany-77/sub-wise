import type {
  AssetDecisionAnalysis,
  CandlePoint,
  FixedIncomeAnalysis,
  FixedIncomeDetails,
  RiskProfile,
  SignalVerdict,
  TechnicalMetrics,
} from "../types/investments";
import { parseLocalDate } from "./utils";

function roundPrice(v: number): number {
  if (!Number.isFinite(v)) return 0;
  if (v >= 1000) return Math.round(v * 100) / 100;
  if (v >= 1) return Math.round(v * 100) / 100;
  return Math.round(v * 10000) / 10000;
}

function calcSMA(values: number[], period: number): number | null {
  if (values.length < period || period <= 0) return null;
  let sum = 0;
  for (let i = values.length - period; i < values.length; i++) {
    sum += values[i];
  }
  return sum / period;
}

function calcEMASeries(values: number[], period: number): number[] {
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
function calcRSI(closes: number[], period = 14): number | null {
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

function calcMACD(closes: number[]) {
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

function calcBollinger(closes: number[], period = 20, mult = 2) {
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

function calcATR(candles: CandlePoint[], period = 14): number | null {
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

function calcMaxDrawdown(closes: number[]): number {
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

function detectSupportResistance(candles: CandlePoint[], currentPrice: number) {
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

export interface AnalyzeAssetParams {
  candles: CandlePoint[];
  currentPrice: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  riskProfile: RiskProfile;
  isOwned: boolean;
  avgCost?: number;
  portfolioWeightPct?: number;
  maxSingleAssetPct?: number;
  targetBuyPrice?: number;
  targetExitPrice?: number;
}

const RISK_PARAMS: Record<
  RiskProfile,
  {
    rsiOversold: number;
    rsiOverbought: number;
    atrStopMult: number;
    maxStopPct: number;
    tp1Mult: number;
    tp2Mult: number;
    profitTakeGainPct: number;
    strongBuyThreshold: number;
    accumulateThreshold: number;
    takeProfitThreshold: number;
    sellThreshold: number;
  }
> = {
  conservative: {
    rsiOversold: 32,
    rsiOverbought: 66,
    atrStopMult: 1.5,
    maxStopPct: 0.07,
    tp1Mult: 1.1,
    tp2Mult: 1.18,
    profitTakeGainPct: 16,
    strongBuyThreshold: 45,
    accumulateThreshold: 18,
    takeProfitThreshold: -15,
    sellThreshold: -38,
  },
  balanced: {
    rsiOversold: 35,
    rsiOverbought: 70,
    atrStopMult: 2.0,
    maxStopPct: 0.11,
    tp1Mult: 1.15,
    tp2Mult: 1.28,
    profitTakeGainPct: 25,
    strongBuyThreshold: 38,
    accumulateThreshold: 12,
    takeProfitThreshold: -20,
    sellThreshold: -45,
  },
  aggressive: {
    rsiOversold: 38,
    rsiOverbought: 75,
    atrStopMult: 2.5,
    maxStopPct: 0.16,
    tp1Mult: 1.22,
    tp2Mult: 1.4,
    profitTakeGainPct: 40,
    strongBuyThreshold: 32,
    accumulateThreshold: 8,
    takeProfitThreshold: -26,
    sellThreshold: -52,
  },
};

export const VERDICT_META: Record<
  SignalVerdict,
  { label: string; shortLabel: string; toneClass: string; badgeClass: string }
> = {
  strong_buy: {
    label: "Strong Buy",
    shortLabel: "Strong Buy",
    toneClass: "text-emerald-400",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  accumulate: {
    label: "Accumulate / DCA",
    shortLabel: "Accumulate",
    toneClass: "text-sky-400",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  hold: {
    label: "Hold / Wait",
    shortLabel: "Hold",
    toneClass: "text-amber-300",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  take_profit: {
    label: "Take Partial Profit",
    shortLabel: "Take Profit",
    toneClass: "text-orange-400",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  },
  sell: {
    label: "Trim / Sell",
    shortLabel: "Sell / Trim",
    toneClass: "text-rose-400",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
};

/**
 * 5-Factor Local Quantitative & Technical Decision Engine
 * Factors:
 *  1. Trend (SMA 20/50/200)
 *  2. Momentum (RSI-14 + MACD 12/26/9 + Histogram Slope)
 *  3. Value & Structure (Bollinger %B, Support/Resistance, 52-Week Position)
 *  4. Liquidity & Volume Confirmation (Volume vs 20D Avg)
 *  5. Personal Position & Risk Profile Calibration (AvgCost, Portfolio Weight, Target Entry)
 */
export function analyzeMarketAsset(
  params: AnalyzeAssetParams,
): AssetDecisionAnalysis {
  const {
    candles,
    currentPrice,
    riskProfile,
    isOwned,
    avgCost,
    portfolioWeightPct = 0,
    maxSingleAssetPct = 20,
    targetBuyPrice,
    targetExitPrice,
  } = params;

  const safeCandles = Array.isArray(candles) ? candles : [];
  const rp = RISK_PARAMS[riskProfile] ?? RISK_PARAMS.balanced;
  const price =
    currentPrice > 0 ? currentPrice : safeCandles[safeCandles.length - 1]?.close ?? 0;
  const closes = safeCandles.map((c) => c.close).filter((v) => v > 0);
  const hasEnoughHistory = closes.length >= 25;

  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const sma200 = calcSMA(closes, 200);
  const rsi14 = calcRSI(closes, 14);
  const macdData = calcMACD(closes);
  const bb = calcBollinger(closes, 20, 2);
  const atr14 = calcATR(safeCandles, 14);
  const atrPercent = atr14 && price > 0 ? (atr14 / price) * 100 : null;
  const maxDrawdownPct = calcMaxDrawdown(closes);

  // 20D Volume Ratio (skip if asset doesn't report volume like some spot indexes)
  const validVols = safeCandles
    .slice(-21)
    .map((c) => c.volume)
    .filter((v) => v > 0);
  let volumeRatio20: number | null = null;
  if (validVols.length >= 10) {
    const latestVol = validVols[validVols.length - 1];
    const avgVol =
      validVols.slice(0, -1).reduce((s, v) => s + v, 0) /
      Math.max(1, validVols.length - 1);
    if (avgVol > 0) volumeRatio20 = latestVol / avgVol;
  }

  const { support, resistance } = detectSupportResistance(safeCandles, price);
  const high52 =
    params.fiftyTwoWeekHigh && params.fiftyTwoWeekHigh > 0
      ? params.fiftyTwoWeekHigh
      : Math.max(price, ...safeCandles.map((c) => c.high));
  const low52 =
    params.fiftyTwoWeekLow && params.fiftyTwoWeekLow > 0
      ? params.fiftyTwoWeekLow
      : Math.min(price, ...safeCandles.map((c) => c.low).filter((v) => v > 0));
  const range52Position =
    high52 > low52
      ? Math.max(0, Math.min(100, ((price - low52) / (high52 - low52)) * 100))
      : 50;

  let trendDirection: TechnicalMetrics["trendDirection"] = "sideways";
  if (sma50 && sma200) {
    if (price > sma50 && sma50 >= sma200 * 0.99) trendDirection = "uptrend";
    else if (price < sma50 && sma50 <= sma200 * 1.01) trendDirection = "downtrend";
  } else if (sma20 && sma50) {
    if (price > sma20 && sma20 > sma50) trendDirection = "uptrend";
    else if (price < sma20 && sma20 < sma50) trendDirection = "downtrend";
  }

  const volatilityTier: TechnicalMetrics["volatilityTier"] =
    atrPercent == null
      ? "moderate"
      : atrPercent < 1.8
        ? "low"
        : atrPercent < 3.6
          ? "moderate"
          : "high";

  const bullishFactors: string[] = [];
  const bearishFactors: string[] = [];
  let score = 0;

  // --- FACTOR 1: TREND STRUCTURE (Weight ~25 pts) ---
  if (sma50 && sma200) {
    if (price > sma200 && sma50 > sma200) {
      score += 14;
      bullishFactors.push(
        `Primary uptrend active (price & SMA-50 above SMA-200 at ${roundPrice(sma200)}).`,
      );
    } else if (price < sma200 && sma50 < sma200) {
      score -= 14;
      bearishFactors.push(
        `Long-term downtrend (price & SMA-50 below SMA-200 at ${roundPrice(sma200)}).`,
      );
    }
  }
  if (sma20 && sma50) {
    const distFromSma50 = ((price - sma50) / sma50) * 100;
    if (price > sma50 && distFromSma50 <= 6) {
      score += 10;
      bullishFactors.push(
        `Healthy pullback near SMA-50 (${roundPrice(sma50)}) inside an active trend.`,
      );
    } else if (distFromSma50 > 18) {
      score -= 10;
      bearishFactors.push(
        `Price stretched +${distFromSma50.toFixed(1)}% above SMA-50 — pullback risk elevated.`,
      );
    } else if (price < sma20 && price < sma50) {
      score -= 6;
      bearishFactors.push(
        `Short-term weakness below both SMA-20 and SMA-50.`,
      );
    }
  }

  // --- FACTOR 2: MOMENTUM (RSI + MACD — Weight ~28 pts) ---
  if (rsi14 !== null) {
    if (rsi14 <= rp.rsiOversold) {
      score += 20;
      bullishFactors.push(
        `RSI(14) at ${rsi14.toFixed(1)} — oversold discount zone for your ${riskProfile} profile.`,
      );
    } else if (rsi14 <= 46) {
      score += 8;
      bullishFactors.push(
        `RSI(14) at ${rsi14.toFixed(1)} — cool momentum with room to rally.`,
      );
    } else if (rsi14 >= rp.rsiOverbought + 5) {
      score -= 22;
      bearishFactors.push(
        `RSI(14) at ${rsi14.toFixed(1)} — deeply overbought, high probability of profit-taking.`,
      );
    } else if (rsi14 >= rp.rsiOverbought) {
      score -= 13;
      bearishFactors.push(
        `RSI(14) at ${rsi14.toFixed(1)} — stretched momentum near overbought ceiling.`,
      );
    }
  }

  if (macdData.histogram !== null) {
    if (macdData.histogram > 0 && macdData.slopePositive) {
      score += 10;
      bullishFactors.push("MACD bullish crossover with accelerating positive momentum.");
    } else if (macdData.histogram < 0 && macdData.slopePositive) {
      score += 5;
      bullishFactors.push("MACD negative momentum is fading — early bottoming sign.");
    } else if (macdData.histogram < 0 && !macdData.slopePositive) {
      score -= 10;
      bearishFactors.push("MACD bearish divergence with expanding downward pressure.");
    } else if (macdData.histogram > 0 && !macdData.slopePositive) {
      score -= 4;
      bearishFactors.push("MACD upside momentum is losing steam.");
    }
  }

  // --- FACTOR 3: VALUE & SUPPORT / RESISTANCE (Weight ~22 pts) ---
  if (bb.percentB !== null) {
    if (bb.percentB <= 0.15) {
      score += 14;
      bullishFactors.push(
        `Price hugging lower Bollinger Band (${roundPrice(bb.lower ?? price)}) — statistical mean-reversion zone.`,
      );
    } else if (bb.percentB >= 0.92) {
      score -= 14;
      bearishFactors.push(
        `Price touching upper Bollinger Band (${roundPrice(bb.upper ?? price)}) — short-term overextension.`,
      );
    }
  }

  const distToSupportPct = support > 0 ? ((price - support) / support) * 100 : 10;
  const distToResistancePct =
    resistance > 0 ? ((resistance - price) / price) * 100 : 10;

  if (distToSupportPct >= 0 && distToSupportPct <= 4.5) {
    score += 10;
    bullishFactors.push(
      `Trading just ${distToSupportPct.toFixed(1)}% above key chart support (${roundPrice(support)}).`,
    );
  }
  if (distToResistancePct >= 0 && distToResistancePct <= 3.5 && range52Position > 80) {
    score -= 9;
    bearishFactors.push(
      `Approaching overhead resistance (${roundPrice(resistance)}) near 52-week high.`,
    );
  }

  if (range52Position <= 25 && hasEnoughHistory) {
    score += 7;
    bullishFactors.push(
      `Trading in the bottom ${Math.round(range52Position)}% of its 52-week price range.`,
    );
  } else if (range52Position >= 92 && hasEnoughHistory) {
    score -= 6;
    bearishFactors.push(
      `Near 52-week peak (${Math.round(range52Position)}% of annual range) — avoid chasing.`,
    );
  }

  // --- FACTOR 4: VOLUME / LIQUIDITY CONFIRMATION (Weight ~12 pts) ---
  const latestDayChange =
    safeCandles.length >= 2
      ? safeCandles[safeCandles.length - 1].close -
        safeCandles[safeCandles.length - 2].close
      : 0;
  if (volumeRatio20 !== null) {
    if (volumeRatio20 >= 1.35 && latestDayChange > 0) {
      score += 9;
      bullishFactors.push(
        `Strong buyer conviction: volume is ${volumeRatio20.toFixed(1)}x the 20-day average on an up session.`,
      );
    } else if (volumeRatio20 >= 1.4 && latestDayChange < 0) {
      score -= 10;
      bearishFactors.push(
        `Heavy distribution warning: volume surged ${volumeRatio20.toFixed(1)}x on a down session.`,
      );
    }
  }

  // --- FACTOR 5: PERSONAL POSITION & RISK GUARDRAILS (Weight ~15 pts) ---
  if (isOwned && avgCost && avgCost > 0) {
    const unrealizedPct = ((price - avgCost) / avgCost) * 100;
    if (unrealizedPct >= rp.profitTakeGainPct) {
      score -= 12;
      bearishFactors.push(
        `Up +${unrealizedPct.toFixed(1)}% above your avg cost — exceeds your ${riskProfile} profit-taking target (+${rp.profitTakeGainPct}%).`,
      );
    } else if (unrealizedPct <= -8 && rsi14 !== null && rsi14 < 42 && trendDirection !== "downtrend") {
      score += 6;
      bullishFactors.push(
        `Currently ${unrealizedPct.toFixed(1)}% below your avg cost — favorable DCA averaging opportunity.`,
      );
    }
    if (portfolioWeightPct > maxSingleAssetPct) {
      score -= 10;
      bearishFactors.push(
        `Position concentration alert: ${portfolioWeightPct.toFixed(1)}% of portfolio (above your ${maxSingleAssetPct}% cap).`,
      );
    }
    if (targetExitPrice && price >= targetExitPrice) {
      score -= 18;
      bearishFactors.push(
        `Reached your personal target exit price (${roundPrice(targetExitPrice)}).`,
      );
    }
  } else if (!isOwned && targetBuyPrice && targetBuyPrice > 0) {
    if (price <= targetBuyPrice) {
      score += 18;
      bullishFactors.push(
        `Hit your personal target entry price (${roundPrice(targetBuyPrice)}).`,
      );
    } else {
      const gap = ((price - targetBuyPrice) / targetBuyPrice) * 100;
      if (gap > 12) {
        bearishFactors.push(
          `Still +${gap.toFixed(1)}% above your target entry price (${roundPrice(targetBuyPrice)}).`,
        );
      }
    }
  }

  // Conservative profile penalizes high volatility assets slightly
  if (riskProfile === "conservative" && volatilityTier === "high") {
    score -= 8;
    bearishFactors.push(
      `High daily volatility (ATR ${atrPercent?.toFixed(1)}%) — size cautiously for a conservative profile.`,
    );
  }

  score = Math.max(-100, Math.min(100, Math.round(score)));

  // Determine explicit Verdict
  let verdict: SignalVerdict = "hold";
  if (score >= rp.strongBuyThreshold) verdict = "strong_buy";
  else if (score >= rp.accumulateThreshold) verdict = "accumulate";
  else if (score <= rp.sellThreshold) verdict = "sell";
  else if (score <= rp.takeProfitThreshold) verdict = "take_profit";
  else verdict = "hold";

  // Prevent recommending "Sell" on a watchlist item the user doesn't own (reframe as Wait / Overextended)
  const displayVerdictLabel =
    !isOwned && (verdict === "sell" || verdict === "take_profit")
      ? "Wait / Overextended"
      : VERDICT_META[verdict].label;

  // --- ACTIONABLE PRICE LADDER (Buy Zone, Targets, Stop-Loss, R:R) ---
  const atrVal = atr14 && atr14 > 0 ? atr14 : price * 0.025;

  // Buy zone anchored to support, lower BB, or SMA50 pullback
  const candidateAnchors = [support, bb.lower ?? support, sma50 ?? support].filter(
    (v) => v > 0 && v <= price * 1.04,
  );
  const anchorLow =
    targetBuyPrice && targetBuyPrice > 0 && targetBuyPrice < price * 1.05
      ? targetBuyPrice * 0.97
      : Math.min(price * 0.96, ...(candidateAnchors.length ? candidateAnchors : [price * 0.95]));
  const buyLow = roundPrice(Math.max(price * 0.78, Math.min(anchorLow, price * 0.985)));
  const buyHigh = roundPrice(
    verdict === "strong_buy" || verdict === "accumulate"
      ? Math.max(price * 1.015, buyLow * 1.035)
      : Math.min(price * 0.99, Math.max(buyLow * 1.04, support * 1.02)),
  );
  const buyZone: [number, number] = [
    Math.min(buyLow, buyHigh),
    Math.max(buyLow, buyHigh),
  ];

  // Stop-loss: ATR-based bounded by risk profile maxStopPct and support floor
  const atrStop = price - rp.atrStopMult * atrVal;
  const pctFloorStop = price * (1 - rp.maxStopPct);
  const supportStop = support * 0.975;
  const rawStop = Math.max(pctFloorStop, Math.min(atrStop, supportStop));
  const stopLoss = roundPrice(Math.min(price * 0.96, Math.max(price * 0.72, rawStop)));

  // Profit Targets
  const rawT1 = Math.max(
    price * rp.tp1Mult,
    resistance > price * 1.04 ? resistance : price * rp.tp1Mult,
    targetExitPrice && targetExitPrice > price * 1.03 ? targetExitPrice : 0,
  );
  const rawT2 = Math.max(rawT1 * 1.1, price * rp.tp2Mult, high52 > rawT1 ? high52 : rawT1 * 1.12);
  const target1 = roundPrice(rawT1);
  const target2 = roundPrice(rawT2);

  const riskPerUnit = Math.max(0.0001, price - stopLoss);
  const rewardPerUnit = Math.max(0, target1 - price);
  const riskRewardRatio = Number((rewardPerUnit / riskPerUnit).toFixed(2));

  const distanceToBuyZonePct =
    buyZone[1] > 0 ? Number((((price - buyZone[1]) / buyZone[1]) * 100).toFixed(1)) : 0;

  // Confidence based on history completeness + factor alignment
  const totalFactors = bullishFactors.length + bearishFactors.length;
  const dominantFactors = Math.max(bullishFactors.length, bearishFactors.length);
  const alignment = totalFactors > 0 ? dominantFactors / totalFactors : 0.5;
  const historyBoost = hasEnoughHistory ? 35 : 10;
  const confidence = Math.max(
    25,
    Math.min(96, Math.round(historyBoost + alignment * 42 + Math.abs(score) * 0.22)),
  );

  // Human decision summary + concrete next step
  let actionSummary = "";
  let suggestedPlan = "";

  if (verdict === "strong_buy") {
    actionSummary = isOwned
      ? "High-conviction accumulation zone — momentum and value indicators align in your favor."
      : "Attractive entry setup — price is inside the buy zone with favorable risk/reward.";
    suggestedPlan = `Consider staging entries between ${buyZone[0]} and ${buyZone[1]} (e.g. 2 tranches), with protective stop near ${stopLoss} and first profit target at ${target1}.`;
  } else if (verdict === "accumulate") {
    actionSummary = isOwned
      ? "Constructive trend and fair pricing — suitable for gradual dollar-cost averaging (DCA)."
      : "Reasonable starter entry — build a partial position now and keep cash for dips toward support.";
    suggestedPlan = `Accumulate gradually near ${buyZone[0]}–${buyZone[1]} while keeping total weight under ${maxSingleAssetPct}%. Watch ${target1} as first resistance.`;
  } else if (verdict === "hold") {
    actionSummary = isOwned
      ? "No urgent buy or sell trigger — hold your existing position and let the trend develop."
      : "Mid-range pricing — patience pays better than chasing right now.";
    suggestedPlan = isOwned
      ? `Hold position. Add only on dips toward ${buyZone[0]}–${buyZone[1]} or trim if price approaches ${target1}.`
      : `Wait for a pullback into ${buyZone[0]}–${buyZone[1]} to improve your risk/reward ratio.`;
  } else if (verdict === "take_profit") {
    actionSummary = isOwned
      ? "Price is extended or above your target gain — good window to lock in partial profits."
      : "Overextended short-term — avoid buying into strength right now.";
    suggestedPlan = isOwned
      ? `Consider trimming 25%–35% near ${roundPrice(price)} to lock gains and raise a trailing stop around ${stopLoss}.`
      : `Stay on the sidelines until momentum cools down toward ${buyZone[0]}–${buyZone[1]}.`;
  } else {
    actionSummary = isOwned
      ? "Multiple caution flags active (weak trend, overbought stretch, or risk cap exceeded)."
      : "Unfavorable entry — risk outweighs reward at current price.";
    suggestedPlan = isOwned
      ? `Consider reducing exposure by 40%–60% or tightening your stop-loss strictly to ${stopLoss}.`
      : `Do not enter yet. Re-evaluate only if trend stabilizes above support (${roundPrice(support)}).`;
  }

  if (bullishFactors.length === 0) {
    bullishFactors.push(
      hasEnoughHistory
        ? "Asset remains liquid with active historical price tracking."
        : "Limited historical candles available — tracking live price updates.",
    );
  }
  if (bearishFactors.length === 0) {
    bearishFactors.push("No major technical warning signals detected on current daily data.");
  }

  return {
    verdict,
    verdictLabel: displayVerdictLabel,
    score,
    confidence,
    hasEnoughHistory,
    dataPointsCount: closes.length,
    currentPrice: roundPrice(price),
    buyZone,
    target1,
    target2,
    stopLoss,
    riskRewardRatio,
    distanceToBuyZonePct,
    bullishFactors,
    bearishFactors,
    actionSummary,
    suggestedPlan,
    metrics: {
      rsi14: rsi14 !== null ? Number(rsi14.toFixed(1)) : null,
      sma20: sma20 !== null ? roundPrice(sma20) : null,
      sma50: sma50 !== null ? roundPrice(sma50) : null,
      sma200: sma200 !== null ? roundPrice(sma200) : null,
      ema12: macdData.ema12 !== null ? roundPrice(macdData.ema12) : null,
      ema26: macdData.ema26 !== null ? roundPrice(macdData.ema26) : null,
      macd: macdData.macd !== null ? Number(macdData.macd.toFixed(3)) : null,
      macdSignal: macdData.signal !== null ? Number(macdData.signal.toFixed(3)) : null,
      macdHistogram:
        macdData.histogram !== null ? Number(macdData.histogram.toFixed(3)) : null,
      macdSlopePositive: macdData.slopePositive,
      bbUpper: bb.upper !== null ? roundPrice(bb.upper) : null,
      bbMiddle: bb.middle !== null ? roundPrice(bb.middle) : null,
      bbLower: bb.lower !== null ? roundPrice(bb.lower) : null,
      bbPercentB: bb.percentB !== null ? Number((bb.percentB * 100).toFixed(0)) : null,
      atr14: atr14 !== null ? roundPrice(atr14) : null,
      atrPercent: atrPercent !== null ? Number(atrPercent.toFixed(2)) : null,
      volumeRatio20: volumeRatio20 !== null ? Number(volumeRatio20.toFixed(2)) : null,
      supportLevel: roundPrice(support),
      resistanceLevel: roundPrice(resistance),
      fiftyTwoWeekHigh: roundPrice(high52),
      fiftyTwoWeekLow: roundPrice(low52),
      range52Position: Math.round(range52Position),
      maxDrawdownPct: Number(maxDrawdownPct.toFixed(1)),
      trendDirection,
      volatilityTier,
    },
  };
}

/** Deterministic Bank CD / Deposit / Fixed-Income Engine */
export function analyzeFixedIncome(
  details: FixedIncomeDetails,
  inflationRatePct = 18,
): FixedIncomeAnalysis {
  const start = parseLocalDate(details.startDate);
  const maturity = new Date(
    start.getFullYear(),
    start.getMonth() + Math.max(1, details.termMonths),
    start.getDate(),
  );
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const msPerDay = 86_400_000;
  const totalDays = Math.max(
    1,
    Math.round((maturity.getTime() - start.getTime()) / msPerDay),
  );
  const daysElapsed = Math.max(
    0,
    Math.min(totalDays, Math.round((today.getTime() - start.getTime()) / msPerDay)),
  );
  const daysRemaining = Math.max(0, totalDays - daysElapsed);
  const progressPct = Math.min(100, Math.round((daysElapsed / totalDays) * 100));

  const annualInterest = details.principal * (details.annualYieldPct / 100);
  const monthlyIncome = annualInterest / 12;
  const totalInterestAtMaturity = annualInterest * (details.termMonths / 12);
  const accruedInterestToDate = totalInterestAtMaturity * (daysElapsed / totalDays);
  const realYieldPct = Number((details.annualYieldPct - inflationRatePct).toFixed(2));

  const isMatured = daysRemaining === 0;
  const isMaturingSoon = !isMatured && daysRemaining <= 30;

  const maturityDate = `${maturity.getFullYear()}-${String(maturity.getMonth() + 1).padStart(2, "0")}-${String(maturity.getDate()).padStart(2, "0")}`;

  const highlights: string[] = [
    `Generates ~${Math.round(monthlyIncome).toLocaleString()} / month equivalent (${details.annualYieldPct}% annual yield).`,
    `Total projected return at maturity: ${Math.round(totalInterestAtMaturity).toLocaleString()}.`,
  ];
  const cautions: string[] = [];

  if (realYieldPct >= 0) {
    highlights.push(
      `Beats your ${inflationRatePct}% inflation benchmark by +${realYieldPct}% real annual yield.`,
    );
  } else {
    cautions.push(
      `Yield trails your ${inflationRatePct}% inflation benchmark by ${realYieldPct}% — consider balancing with Gold or EGX equities at renewal.`,
    );
  }

  let verdictLabel = "Hold to Maturity";
  let actionSummary =
    "Keep earning locked-in fixed yield; breaking early usually forfeits a large share of earned interest.";

  if (isMatured) {
    verdictLabel = "Matured — Ready to Reinvest";
    actionSummary =
      "This certificate has reached maturity. Decide whether to renew at current bank rates or reallocate into undervalued holdings.";
    cautions.push("Principal is now unlocked — avoid leaving funds idle without yield.");
  } else if (isMaturingSoon) {
    verdictLabel = `Maturing in ${daysRemaining}d — Plan Rollover`;
    actionSummary =
      "Maturity is within 30 days. Compare new bank CD rates, Gold, and EGX buy-zone opportunities before automatic renewal.";
    cautions.push(`Check auto-renewal settings before ${maturityDate}.`);
  } else if (daysElapsed < 180) {
    cautions.push(
      "Most Egyptian bank CDs cannot be redeemed during the first 6 months from issuance.",
    );
  }

  if (cautions.length === 0) {
    cautions.push("Monitor Central Bank interest rate decisions ahead of maturity.");
  }

  return {
    principal: details.principal,
    annualYieldPct: details.annualYieldPct,
    monthlyIncome: Math.round(monthlyIncome),
    totalInterestAtMaturity: Math.round(totalInterestAtMaturity),
    accruedInterestToDate: Math.round(accruedInterestToDate),
    maturityDate,
    daysElapsed,
    daysRemaining,
    totalDays,
    progressPct,
    realYieldPct,
    isMatured,
    isMaturingSoon,
    verdictLabel,
    actionSummary,
    highlights,
    cautions,
  };
}
