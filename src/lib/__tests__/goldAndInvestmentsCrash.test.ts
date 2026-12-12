import { describe, expect, it, beforeEach } from "vitest";
import { computeGoldHoldingMetrics } from "../goldPresets";
import {
  parseSabayekEgyptHtml,
  resolveEgyptGoldProductId,
} from "../egyptGoldParser";
import { isValidGoldFxSnapshot, isValidMarketQuote } from "../marketClient";
import { analyzeMarketAsset } from "../technicalAnalysis";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import type { GoldFxSnapshot, MarketQuoteCache } from "../../types/investments";

const SAMPLE_SABAYEK_HTML = `
<table>
  <tr><td>اسم السبيكة</td><td>10 جرام</td></tr>
  <tr><td>سعر السبيكة</td><td>68,380.00</td></tr>
  <tr><td>سعر الجرام</td><td>6,754.00 بيع - 6,697.00 شراء</td></tr>
  <tr><td>سعر المصنعية للجرام</td><td>84.00</td></tr>
  <tr><td>الكاش باك</td><td>28.50</td></tr>
  <tr><td>سعر إعادة البيع</td><td>67,255.00</td></tr>
  <tr><td>سعر إعادة البيع بدون غلاف</td><td>66,970.00</td></tr>
</table>
<table>
  <tr><td>اسم العملة</td><td>جنيه ذهب (8 جرام)</td></tr>
  <tr><td>سعر العملة</td><td>47,896.00</td></tr>
  <tr><td>سعر الجرام</td><td>5,910.00 بيع - 5,860.00 شراء</td></tr>
  <tr><td>سعر المصنعية للجرام</td><td>77.00</td></tr>
  <tr><td>الكاش باك</td><td>24.00</td></tr>
  <tr><td>سعر إعادة البيع</td><td>47,072.00</td></tr>
  <tr><td>سعر إعادة البيع بدون غلاف</td><td>46,880.00</td></tr>
</table>
<table>
  <tr><th>وحدة</th><th>سعر البيع</th><th>سعر الشراء</th><th>التغير</th></tr>
  <tr><td>جرام عيار 24 (ج.م)</td><td>6,755</td><td>6,695</td><td>-11</td></tr>
  <tr><td>جرام عيار 21 (ج.م)</td><td>5,910</td><td>5,860</td><td>-10</td></tr>
  <tr><td>جرام عيار 18 (ج.م)</td><td>5,065</td><td>5,025</td><td>-9</td></tr>
  <tr><td>سعر الدولار (ج.م)</td><td>54.24</td><td>54.14</td><td>0</td></tr>
  <tr><td>سعر دولار الذهب (ج.م)</td><td>56.32</td><td>-0.1</td></tr>
</table>
`;

describe("Gold presets & crash-proof valuation", () => {
  beforeEach(() => {
    useInvestmentsStore.getState().resetPortfolio();
    useInvestmentsStore.setState({ goldFx: null, quotes: {} });
  });

  it("parses exact Egypt Sagha coin, bullion bar, making charge, cashback, and resale prices from Sabayek Egypt HTML", () => {
    const parsed = parseSabayekEgyptHtml(SAMPLE_SABAYEK_HTML);
    expect(parsed).not.toBeNull();
    expect(parsed!.karats.k24).toEqual({ sell: 6755, buy: 6695 });
    expect(parsed!.karats.k21).toEqual({ sell: 5910, buy: 5860 });
    expect(parsed!.karats.k18).toEqual({ sell: 5065, buy: 5025 });
    expect(parsed!.goldDollarEgp).toBe(56.32);
    expect(parsed!.bankDollarEgp).toBe(54.24);

    const pound = parsed!.products["coin_8g"];
    expect(pound).toBeDefined();
    expect(pound.buyPrice).toBe(47896);
    expect(pound.gramSellPrice).toBe(5910);
    expect(pound.gramBuyPrice).toBe(5860);
    expect(pound.makingChargePerGram).toBe(77);
    expect(pound.cashbackPerGram).toBe(24);
    expect(pound.resaleSealedPrice).toBe(47072);
    expect(pound.resaleUnsealedPrice).toBe(46880);

    const bar10 = parsed!.products["bar_10g"];
    expect(bar10).toBeDefined();
    expect(bar10.buyPrice).toBe(68380);
    expect(bar10.resaleSealedPrice).toBe(67255);
    expect(bar10.resaleUnsealedPrice).toBe(66970);

    expect(resolveEgyptGoldProductId("GOLD_21K_POUND")).toBe("coin_8g");
    expect(resolveEgyptGoldProductId("GOLD_24K_BAR_10G")).toBe("bar_10g");
    expect(resolveEgyptGoldProductId("GOLD_24K_BAR_2_5G")).toBe("bar_2.5g");
  });

  it("uses exact Egypt Sabayek coin buy & resale prices in computeGoldHoldingMetrics and store valuation", () => {
    const egyptMarket = parseSabayekEgyptHtml(SAMPLE_SABAYEK_HTML)!;
    const metrics = computeGoldHoldingMetrics({
      formId: "gold_pound",
      pieceCount: 1,
      barWeightGrams: 5,
      customGrams: 0,
      liveGramPriceEgp: 5910,
      egyptMarket,
    });
    expect(metrics.totalGrams).toBe(8);
    expect(metrics.liveUnitPriceEgp).toBe(47896);
    expect(metrics.liveTotalValueEgp).toBe(47896);
    expect(metrics.liveTotalResaleSealedEgp).toBe(47072);
    expect(metrics.liveTotalResaleUnsealedEgp).toBe(46880);
    expect(metrics.effectiveBuyCostPerGram).toBe(5987);

    const snap: GoldFxSnapshot = {
      usdEgp: 54.24,
      eurEgp: 58.54,
      sarEgp: 14.46,
      goldOunceUsd: 3740,
      goldChangePercent: -0.1,
      gold24kEgp: 6755,
      gold21kEgp: 5910,
      gold18kEgp: 5065,
      fiftyTwoWeekHigh24k: 7000,
      fiftyTwoWeekLow24k: 5500,
      candles24kEgp: [],
      egyptMarket,
      updatedAt: new Date().toISOString(),
    };
    useInvestmentsStore.getState().setGoldFxSnapshot(snap);

    const live = useInvestmentsStore.getState().getLiveAssetPriceAndCandles({
      assetClass: "gold",
      symbol: "GOLD_21K_POUND",
      currency: "EGP",
      goldSubtype: "gold_21k",
      goldProductId: "coin_8g",
      avgCost: 5987,
    });
    // Live sealed resale value for 1 Gold Pound = 47,072 / 8 = 5,884 EGP/g
    expect(live.price).toBe(5884);
    expect(live.price * 8).toBe(47072);
  });

  it("computes exact grams and live values for Egyptian Gold Coins (Pound, Half, Quarter)", () => {
    const live21kGram = 4200;
    const twoPounds = computeGoldHoldingMetrics({
      formId: "gold_pound",
      pieceCount: 2,
      barWeightGrams: 5,
      customGrams: 0,
      liveGramPriceEgp: live21kGram,
    });
    expect(twoPounds.gramsPerUnit).toBe(8);
    expect(twoPounds.totalGrams).toBe(16);
    expect(twoPounds.liveUnitPriceEgp).toBe(33600);
    expect(twoPounds.liveTotalValueEgp).toBe(67200);

    const halfPound = computeGoldHoldingMetrics({
      formId: "half_pound",
      pieceCount: 1,
      barWeightGrams: 5,
      customGrams: 0,
      liveGramPriceEgp: live21kGram,
    });
    expect(halfPound.totalGrams).toBe(4);
    expect(halfPound.liveTotalValueEgp).toBe(16800);

    const quarterPound = computeGoldHoldingMetrics({
      formId: "quarter_pound",
      pieceCount: 3,
      barWeightGrams: 5,
      customGrams: 0,
      liveGramPriceEgp: live21kGram,
    });
    expect(quarterPound.totalGrams).toBe(6);
    expect(quarterPound.liveTotalValueEgp).toBe(25200);
  });

  it("computes exact grams and live values for 24K Bullion Bars (e.g. 3 x 10g)", () => {
    const live24kGram = 4800;
    const bars = computeGoldHoldingMetrics({
      formId: "bullion_24k",
      pieceCount: 3,
      barWeightGrams: 10,
      customGrams: 0,
      liveGramPriceEgp: live24kGram,
    });
    expect(bars.gramsPerUnit).toBe(10);
    expect(bars.totalGrams).toBe(30);
    expect(bars.defaultSymbol).toBe("GOLD_24K_BAR_10G");
    expect(bars.liveUnitPriceEgp).toBe(48000);
    expect(bars.liveTotalValueEgp).toBe(144000);
  });

  it("rejects empty/malformed goldFx and market quote objects from HTML responses", () => {
    expect(isValidGoldFxSnapshot({})).toBe(false);
    expect(isValidGoldFxSnapshot(null)).toBe(false);
    expect(
      isValidGoldFxSnapshot({
        usdEgp: 50,
        gold24kEgp: 4800,
        gold21kEgp: 4200,
        gold18kEgp: 3600,
        // missing candles24kEgp
      }),
    ).toBe(false);

    expect(isValidMarketQuote({})).toBe(false);
    expect(isValidMarketQuote({ symbol: "COMI.CA", price: 80 })).toBe(false);
  });

  it("NEVER throws Cannot read properties of undefined (reading 'map') when goldFx is corrupted or missing candles24kEgp", () => {
    // Simulate corrupted persisted goldFx (e.g. from static HTML response prior to fix)
    useInvestmentsStore.setState({
      goldFx: {} as unknown as GoldFxSnapshot,
      quotes: { "TMGH.CA": {} as unknown as MarketQuoteCache },
    });

    const goldRes = useInvestmentsStore.getState().getLiveAssetPriceAndCandles({
      assetClass: "gold",
      symbol: "GOLD_21K_POUND",
      currency: "EGP",
      goldSubtype: "gold_21k",
      avgCost: 4200,
    });
    expect(goldRes.price).toBe(4200);
    expect(goldRes.candles).toEqual([]);
    expect(goldRes.isLive).toBe(false);

    const stockRes = useInvestmentsStore.getState().getLiveAssetPriceAndCandles({
      assetClass: "egx_stock",
      symbol: "TMGH.CA",
      currency: "EGP",
      avgCost: 60,
    });
    expect(stockRes.price).toBe(60);
    expect(stockRes.candles).toEqual([]);
  });

  it("computes live 21K gold price cleanly from valid goldFx even when candles24kEgp is empty", () => {
    const snap: GoldFxSnapshot = {
      usdEgp: 50,
      eurEgp: 54,
      gbpEgp: 63,
      sarEgp: 13.33,
      aedEgp: 13.61,
      goldOunceUsd: 3000,
      goldChangePercent: 1.25,
      gold24kEgp: 4822.61,
      gold21kEgp: 4219.78,
      gold18kEgp: 3616.96,
      fiftyTwoWeekHigh24k: 4900,
      fiftyTwoWeekLow24k: 4100,
      candles24kEgp: [],
      updatedAt: new Date().toISOString(),
    };
    useInvestmentsStore.getState().setGoldFxSnapshot(snap);

    const live21k = useInvestmentsStore.getState().getLiveAssetPriceAndCandles({
      assetClass: "gold",
      symbol: "GOLD_21K_POUND",
      currency: "EGP",
      goldSubtype: "gold_21k",
      avgCost: 4000,
    });
    expect(live21k.isLive).toBe(true);
    expect(live21k.price).toBeCloseTo(4822.61 * (21 / 24), 1);
    expect(live21k.candles).toEqual([]);

    // Technical analyzer must also handle undefined/empty candles cleanly
    const analysis = analyzeMarketAsset({
      candles: undefined as unknown as [],
      currentPrice: live21k.price,
      riskProfile: "balanced",
      isOwned: true,
      avgCost: 4000,
    });
    expect(analysis.currentPrice).toBeGreaterThan(0);
  });
});
