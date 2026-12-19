import type {
  AssetDecisionAnalysis,
  CandlePoint,
  RiskProfile,
  SignalVerdict,
  TechnicalMetrics,
} from "../types/investments";
import { VERDICT_META } from "./taVerdictMeta";
import {
  roundPrice,
  calcSMA,
  calcRSI,
  calcMACD,
  calcBollinger,
  calcATR,
  calcMaxDrawdown,
  detectSupportResistance,
} from "./taIndicators";
export { VERDICT_META };
export { analyzeFixedIncome } from "./taFixedIncome";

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
