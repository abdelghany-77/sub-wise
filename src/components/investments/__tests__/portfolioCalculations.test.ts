import { describe, expect, it, beforeEach } from "vitest";
import {
  buildPrelimSnapshot,
  buildRadarAlerts,
  evaluateHoldingsAndTotals,
} from "../panel/portfolioCalculations";
import { useInvestmentsStore } from "../../../store/useInvestmentsStore";
import { DEFAULT_PROFILE } from "../../../store/investments/types";
import { getLocalizedVerdictLabel } from "../../../lib/taVerdictMeta";
import { calculateEgxNetMetrics } from "../../../lib/egxFees";
import type { InvestmentHolding } from "../../../types/investments";

const trEn = (en: string, _ar: string) => en;
const trAr = (_en: string, ar: string) => ar;

function isoDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

describe("Investments portfolio calculations & lot accounting", () => {
  beforeEach(() => {
    useInvestmentsStore.getState().resetPortfolio();
  });

  it("handles unknown currency safely without NaN poisoning totals", () => {
    const holding: InvestmentHolding = {
      id: "h-unknown",
      assetClass: "global_stock",
      symbol: "XYZ",
      name: "Unknown Currency Stock",
      currency: "ZZZ",
      quantity: 10,
      avgCost: 100,
      lots: [],
      realizedPnl: 0,
      dividendsReceived: 0,
      createdAt: new Date().toISOString(),
    };

    const prelim = buildPrelimSnapshot({
      holdings: [holding],
      watchlist: [],
      profile: DEFAULT_PROFILE,
      getLiveAssetPriceAndCandles: () => ({
        price: 120,
        changePercent: 2,
        candles: [],
        isLive: true,
      }),
      convertToDisplayCurrency: () => Number.NaN,
    });

    const { totals } = evaluateHoldingsAndTotals({
      prelimHoldings: prelim.prelimHoldings,
      holdingTotalValue: prelim.holdingTotalValue,
      holdings: [holding],
      analysisMap: {},
      convertToDisplayCurrency: () => Number.NaN,
    });

    expect(Number.isFinite(totals.totalValue)).toBe(true);
    expect(totals.totalValue).toBe(0);
    expect(Number.isFinite(totals.totalReturn)).toBe(true);
  });

  it("computes EGX net P/L and break-even price accurately after fees", () => {
    const res = calculateEgxNetMetrics({
      quantity: 100,
      avgCost: 50,
      livePrice: 50,
      feeRatePct: 0.3,
      includeFees: true,
    });

    expect(res.feesApplied).toBe(true);
    expect(res.netPnl).toBeLessThan(0);
    expect(res.effectiveBreakEvenPerShare).toBeGreaterThan(50);
    expect(res.effectiveBreakEvenPerShare).toBeCloseTo((50 * 1.003) / 0.997, 3);
  });

  it("distinguishes at-maturity CD accrual vs periodic payout CD without double-counting coupons", () => {
    const startDate = isoDaysAgo(180);

    const cumulativeCd: InvestmentHolding = {
      id: "cd-mat",
      assetClass: "fixed_income",
      symbol: "CD_MAT",
      name: "Cumulative CD",
      currency: "EGP",
      quantity: 1,
      avgCost: 100000,
      fixedIncome: {
        institution: "NBE",
        principal: 100000,
        annualYieldPct: 24,
        payoutFrequency: "maturity",
        termMonths: 12,
        startDate,
      },
      lots: [],
      realizedPnl: 0,
      dividendsReceived: 0,
      createdAt: new Date().toISOString(),
    };

    const monthlyCd: InvestmentHolding = {
      id: "cd-mo",
      assetClass: "fixed_income",
      symbol: "CD_MO",
      name: "Monthly CD",
      currency: "EGP",
      quantity: 1,
      avgCost: 100000,
      fixedIncome: {
        institution: "Banque Misr",
        principal: 100000,
        annualYieldPct: 24,
        payoutFrequency: "monthly",
        termMonths: 12,
        startDate,
      },
      lots: [],
      realizedPnl: 0,
      dividendsReceived: 5000, // already logged 5,000 in coupons
      createdAt: new Date().toISOString(),
    };

    const prelim = buildPrelimSnapshot({
      holdings: [cumulativeCd, monthlyCd],
      watchlist: [],
      profile: DEFAULT_PROFILE,
      getLiveAssetPriceAndCandles: () => ({
        price: 100000,
        changePercent: 0,
        candles: [],
        isLive: true,
      }),
      convertToDisplayCurrency: (amount) => amount,
    });

    const { evaluatedHoldings, totals } = evaluateHoldingsAndTotals({
      prelimHoldings: prelim.prelimHoldings,
      holdingTotalValue: prelim.holdingTotalValue,
      holdings: [cumulativeCd, monthlyCd],
      analysisMap: {},
      convertToDisplayCurrency: (amount) => amount,
      isRtl: true,
    });

    const matEval = evaluatedHoldings.find((e) => e.holding.id === "cd-mat")!;
    const moEval = evaluatedHoldings.find((e) => e.holding.id === "cd-mo")!;

    // Cumulative CD reflects accrued interest inside current value & unrealized P/L
    expect(matEval.valueNative).toBeGreaterThan(100000);
    expect(matEval.pnlNative).toBeGreaterThan(10000);
    expect(matEval.accruedInterestDisplay).toBe(0);

    // Monthly CD keeps principal intact and only counts unlogged accrued interest above logged 5,000
    expect(moEval.valueNative).toBe(100000);
    expect(moEval.accruedInterestDisplay).toBeCloseTo(
      Math.max(0, moEval.cdAnalysis!.accruedInterestToDate - 5000),
      0,
    );

    // Total Return includes unrealized + dividends + unlogged accrued interest
    expect(totals.totalReturn).toBeCloseTo(
      totals.totalUnrealized +
        totals.totalRealized +
        totals.totalDividends +
        totals.totalAccruedInterest,
      2,
    );
    expect(moEval.cdAnalysis?.verdictLabel).toContain("احتفظ");
  });

  it("replays trade lots deterministically on recordTrade and deleteTradeLot", () => {
    const store = useInvestmentsStore.getState();
    const id = store.addHolding({
      assetClass: "egx_stock",
      symbol: "COMI.CA",
      name: "CIB Egypt",
      currency: "EGP",
      quantity: 100,
      avgCost: 80,
      date: "2026-01-01",
    });

    store.recordTrade(id, {
      type: "buy",
      quantity: 100,
      price: 100,
      date: "2026-01-10",
      note: "Add tranche",
    });

    let h = useInvestmentsStore.getState().holdings.find((x) => x.id === id)!;
    expect(h.quantity).toBe(200);
    expect(h.avgCost).toBeCloseTo(90, 2);

    store.recordTrade(id, {
      type: "sell",
      quantity: 50,
      price: 110,
      date: "2026-01-20",
      note: "Trim",
    });

    h = useInvestmentsStore.getState().holdings.find((x) => x.id === id)!;
    expect(h.quantity).toBe(150);
    expect(h.realizedPnl).toBeCloseTo(1000, 2);

    // Delete the mistaken sell lot -> should restore 200 shares & 0 realized P/L
    const sellLot = h.lots.find((l) => l.type === "sell")!;
    store.deleteTradeLot(id, sellLot.id);

    h = useInvestmentsStore.getState().holdings.find((x) => x.id === id)!;
    expect(h.quantity).toBe(200);
    expect(h.avgCost).toBeCloseTo(90, 2);
    expect(h.realizedPnl).toBe(0);
  });

  it("localizes verdict labels and radar alerts in Arabic and English", () => {
    expect(getLocalizedVerdictLabel("strong_buy", true, false, true)).toBe("Strong Buy");
    expect(getLocalizedVerdictLabel("strong_buy", true, true, true)).toBe("شراء قوي");
    expect(getLocalizedVerdictLabel("sell", false, true, true)).toBe("انتظار / متضخم");

    const holding: InvestmentHolding = {
      id: "h-heavy",
      assetClass: "egx_stock",
      symbol: "TMGH.CA",
      name: "TMG",
      currency: "EGP",
      quantity: 100,
      avgCost: 50,
      lots: [],
      realizedPnl: 0,
      dividendsReceived: 0,
      createdAt: new Date().toISOString(),
    };

    const alertsAr = buildRadarAlerts(
      [
        {
          holding,
          livePrice: 55,
          changePercent: 1,
          candles: [],
          isLive: true,
          valueNative: 5500,
          costNative: 5000,
          pnlNative: 500,
          pnlPct: 10,
          feesApplied: false,
          valueDisplay: 5500,
          costDisplay: 5000,
          pnlDisplay: 500,
          todayChangeDisplay: 50,
          accruedInterestDisplay: 0,
          isClosed: false,
          weightPct: 45,
          marketAnalysis: {
            verdict: "hold",
            verdictLabel: "Hold",
            score: 0,
            confidence: 70,
            hasEnoughHistory: true,
            dataPointsCount: 100,
            currentPrice: 55,
            buyZone: [48, 52],
            target1: 65,
            target2: 72,
            stopLoss: 45,
            riskRewardRatio: 1.5,
            distanceToBuyZonePct: 5,
            bullishFactors: [],
            bearishFactors: [],
            actionSummary: "Hold",
            suggestedPlan: "Hold",
            metrics: {} as never,
          },
          cdAnalysis: null,
        },
      ],
      [],
      25,
      trAr,
      true,
    );

    expect(alertsAr[0].badge).toBe("تركّز مرتفع");
    expect(alertsAr[0].reason).toContain("45.0%");

    const alertsEn = buildRadarAlerts(
      [],
      [
        {
          item: {
            id: "w-1",
            assetClass: "egx_stock",
            symbol: "FWRY.CA",
            name: "Fawry",
            currency: "EGP",
            targetBuyPrice: 8,
            createdAt: new Date().toISOString(),
          },
          livePrice: 7.5,
          changePercent: -1,
          candles: [],
          isLive: true,
          analysis: null,
          hitTargetEntry: true,
        },
      ],
      25,
      trEn,
      false,
    );

    expect(alertsEn[0].badge).toBe("Target Entry Hit");
  });
});
