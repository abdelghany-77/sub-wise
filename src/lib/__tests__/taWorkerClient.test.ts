import { describe, expect, it } from "vitest";
import { analyzeFixedIncome, analyzeMarketAsset } from "../technicalAnalysis";
import { runTA } from "../taWorkerClient";
import type { CandlePoint, FixedIncomeDetails } from "../../types/investments";

const candles: CandlePoint[] = Array.from({ length: 60 }, (_, i) => {
  const base = 100 + Math.sin(i / 5) * 8 + i * 0.2;
  return {
    date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
    open: base - 0.5,
    high: base + 1.5,
    low: base - 1.5,
    close: base,
    volume: 100000 + i * 1000,
  };
});

const fixedIncome: FixedIncomeDetails = {
  institution: "NBE",
  principal: 100000,
  annualYieldPct: 27,
  termMonths: 12,
  payoutFrequency: "maturity",
  startDate: "2026-01-01",
};

describe("taWorkerClient fallback parity", () => {
  it("matches direct analyzeMarketAsset output", async () => {
    const input = {
      candles,
      currentPrice: 112,
      fiftyTwoWeekHigh: 120,
      fiftyTwoWeekLow: 90,
      riskProfile: "balanced" as const,
      isOwned: true,
      avgCost: 102,
      portfolioWeightPct: 15,
      maxSingleAssetPct: 25,
    };
    const expected = analyzeMarketAsset(input);
    const actual = await runTA("analyzeMarketAsset", input);
    expect(actual).toEqual(expected);
  });

  it("matches direct analyzeFixedIncome output", async () => {
    const expected = analyzeFixedIncome(fixedIncome, 20);
    const actual = await runTA("analyzeFixedIncome", fixedIncome, 20);
    expect(actual).toEqual(expected);
  });

  it("computes analyzeBatch with mixed market and fixed jobs", async () => {
    const marketInput = {
      candles,
      currentPrice: 112,
      fiftyTwoWeekHigh: 120,
      fiftyTwoWeekLow: 90,
      riskProfile: "balanced" as const,
      isOwned: false,
    };
    const result = await runTA("analyzeBatch", [
      { key: "h:1", kind: "fixed", fixedIncome, inflationRatePct: 20 },
      { key: "w:1", kind: "market", input: marketInput },
    ]);
    expect(result["h:1"]).toEqual(analyzeFixedIncome(fixedIncome, 20));
    expect(result["w:1"]).toEqual(analyzeMarketAsset(marketInput));
  });
});
