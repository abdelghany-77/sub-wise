import { describe, it, expect } from "vitest";
import { getEgxMarketStatus } from "../marketHours";
import { calculateEgxNetMetrics, DEFAULT_EGX_FEE_RATE_PCT } from "../egxFees";
import { buildPortfolioEquitySeries } from "../portfolioHistory";
import type { CandlePoint } from "../../types/investments";

function makeCandles(daysAgoStart: number, closes: number[]): CandlePoint[] {
  const now = Date.now();
  return closes.map((close, idx) => {
    const d = new Date(now - (daysAgoStart - idx) * 86400 * 1000);
    const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    return {
      date: iso,
      open: close,
      high: close * 1.01,
      low: close * 0.99,
      close,
      volume: 1000,
    };
  });
}

describe("EGX market session indicator", () => {
  it("reports EGX Open during Sunday 11:30 Cairo time (UTC+2 in December)", () => {
    // 2026-12-13 is Sunday; 09:30 UTC = 11:30 AM Cairo time (CLT)
    const status = getEgxMarketStatus(new Date("2026-12-13T09:30:00Z"));
    expect(status.isOpen).toBe(true);
    expect(status.label).toBe("EGX Open");
    expect(status.detail).toContain("Closes 2:30 PM");
  });

  it("reports EGX Closed on Friday afternoon Cairo time", () => {
    // 2026-12-11 is Friday; 10:00 UTC = 12:00 PM Cairo time
    const status = getEgxMarketStatus(new Date("2026-12-11T10:00:00Z"));
    expect(status.isOpen).toBe(false);
    expect(status.label).toBe("EGX Closed");
    expect(status.detail).toContain("Opens Sun 10:00 AM CLT");
  });

  it("reports EGX Closed after 2:30 PM Thursday Cairo time", () => {
    // 2026-12-10 is Thursday; 13:00 UTC = 3:00 PM Cairo time
    const status = getEgxMarketStatus(new Date("2026-12-10T13:00:00Z"));
    expect(status.isOpen).toBe(false);
    expect(status.detail).toContain("Opens Sun 10:00 AM CLT");
  });
});

describe("EGX brokerage & clearing fees calculator", () => {
  it("computes buy+sell fees and break-even price accurately at 0.30% per side", () => {
    const res = calculateEgxNetMetrics({
      quantity: 100,
      avgCost: 100,
      livePrice: 110,
      feeRatePct: DEFAULT_EGX_FEE_RATE_PCT,
      includeFees: true,
    });
    expect(res.feesApplied).toBe(true);
    expect(res.grossCost).toBe(10000);
    expect(res.grossValue).toBe(11000);
    expect(res.buyFee).toBeCloseTo(30, 5);
    expect(res.estSellFee).toBeCloseTo(33, 5);
    expect(res.netPnl).toBeCloseTo(1000 - 63, 5);
    // Break-even: 100 * 1.003 / 0.997 ≈ 100.6018
    expect(res.effectiveBreakEvenPerShare).toBeCloseTo(100.6018, 3);
  });

  it("returns gross metrics untouched when fees are disabled", () => {
    const res = calculateEgxNetMetrics({
      quantity: 50,
      avgCost: 80,
      livePrice: 80,
      feeRatePct: 0.3,
      includeFees: false,
    });
    expect(res.feesApplied).toBe(false);
    expect(res.totalFees).toBe(0);
    expect(res.netPnl).toBe(0);
    expect(res.effectiveBreakEvenPerShare).toBe(80);
  });
});

describe("Portfolio equity curve & benchmarks", () => {
  it("combines Stocks & Gold holdings and computes % vs Gold 24K & EGX30", () => {
    const stockCandles = makeCandles(10, [100, 105, 110, 120]);
    const goldCandles = makeCandles(10, [5000, 5100, 5200, 5500]);
    const egxCandles = makeCandles(10, [30000, 30300, 30900, 31500]);

    const series = buildPortfolioEquitySeries({
      holdings: [
        {
          id: "h-stock",
          assetClass: "egx_stock",
          quantity: 100,
          currency: "EGP",
          currentPrice: 120,
          candles: stockCandles,
        },
        {
          id: "h-gold",
          assetClass: "gold",
          quantity: 2,
          currency: "EGP",
          currentPrice: 5500,
          candles: goldCandles,
        },
      ],
      convertToDisplayCurrency: (a) => a,
      range: "1M",
      goldCandles24k: goldCandles,
      egx30Candles: egxCandles,
    });

    expect(series.length).toBe(4);
    expect(series[0].stocksValue).toBe(10000);
    expect(series[0].goldValue).toBe(10000);
    expect(series[0].portfolioValue).toBe(20000);
    expect(series[0].portfolioPct).toBe(0);

    const last = series[series.length - 1];
    expect(last.stocksValue).toBe(12000);
    expect(last.goldValue).toBe(11000);
    expect(last.portfolioValue).toBe(23000);
    expect(last.portfolioPct).toBeCloseTo(15, 2);
    expect(last.goldPct).toBeCloseTo(10, 2);
    expect(last.egx30Pct).toBeCloseTo(5, 2);
  });
});
