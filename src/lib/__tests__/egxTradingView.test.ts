import { describe, expect, it } from "vitest";
import {
  buildEgxQuoteFromTradingView,
  buildStockAnalysisEgxHistoryUrl,
  buildTradingViewEgxScanBody,
  extractEgxCode,
  isEgxSymbol,
  parseStockAnalysisCandles,
  searchTradingViewEgxCatalog,
  type StockAnalysisHistoryResponse,
  type TradingViewScanRow,
} from "../egxTradingView";

describe("egxTradingView live EGX pricing", () => {
  it("detects EGX symbols and extracts official ticker codes including legacy ISINs", () => {
    expect(isEgxSymbol("AMES.CA")).toBe(true);
    expect(isEgxSymbol("EGX:COMI")).toBe(true);
    expect(isEgxSymbol("AAPL")).toBe(false);
    expect(isEgxSymbol("BTC-USD")).toBe(false);

    expect(extractEgxCode("AMES.CA")).toBe("AMES");
    expect(extractEgxCode("egx:tmgh")).toBe("TMGH");
    expect(extractEgxCode("EGS540S1C014.CA")).toBe("GOUR");
  });

  it("builds valid TradingView scan payload and StockAnalysis 1Y history URL", () => {
    const body = buildTradingViewEgxScanBody(["AMES.CA", "EGS540S1C014.CA"]);
    expect(body.symbols.tickers).toEqual(["EGX:AMES", "EGX:GOUR"]);
    expect(body.columns).toContain("close");
    expect(body.columns).toContain("currency");

    expect(buildStockAnalysisEgxHistoryUrl("AMES.CA")).toBe(
      "https://stockanalysis.com/api/symbol/a/EGX-AMES/history?range=1Y",
    );
  });

  it("sorts StockAnalysis candles chronologically and merges today's live candle", () => {
    const raw: StockAnalysisHistoryResponse = {
      status: 200,
      data: [
        { t: "2026-12-10", o: 34.0, h: 34.5, l: 33.8, c: 34.18, v: 50000 },
        { t: "2026-12-09", o: 33.5, h: 34.2, l: 33.4, c: 34.0, v: 42000 },
        { t: "2026-12-08", o: 33.0, h: 33.6, l: 32.9, c: 33.5, v: 39000 },
      ],
    };

    const candles = parseStockAnalysisCandles(raw, "1y", {
      date: "2026-12-13",
      open: 34.0,
      high: 34.1,
      low: 33.0,
      close: 33.2,
      volume: 61000,
    });

    expect(candles).toHaveLength(4);
    expect(candles[0].date).toBe("2026-12-08");
    expect(candles[2].date).toBe("2026-12-10");
    expect(candles[3].date).toBe("2026-12-13");
    expect(candles[3].close).toBe(33.2);
  });

  it("builds an accurate MarketQuoteCache from TradingView row + StockAnalysis candles", () => {
    const tvRow: TradingViewScanRow = {
      s: "EGX:AMES",
      d: [
        "AMES",
        "Alexandria New Medical Center",
        33.2,
        -2.8672,
        -0.98,
        34.0,
        34.1,
        33.0,
        75000,
        42.5,
        21.0,
        "EGP",
      ],
    };

    const saHistory: StockAnalysisHistoryResponse = {
      status: 200,
      data: [
        { t: "2026-12-10", o: 34.0, h: 34.5, l: 33.9, c: 34.18, v: 50000 },
        { t: "2026-12-09", o: 33.5, h: 34.2, l: 33.4, c: 34.0, v: 42000 },
      ],
    };

    const quote = buildEgxQuoteFromTradingView({
      tvRow,
      saHistory,
      requestedSymbol: "AMES.CA",
      range: "1y",
    });

    expect(quote.symbol).toBe("AMES.CA");
    expect(quote.exchange).toBe("EGX");
    expect(quote.currency).toBe("EGP");
    expect(quote.price).toBe(33.2);
    expect(quote.previousClose).toBeCloseTo(34.18, 2);
    expect(quote.change).toBeCloseTo(-0.98, 2);
    expect(quote.changePercent).toBeCloseTo(-2.8672, 3);
    expect(quote.fiftyTwoWeekHigh).toBeGreaterThanOrEqual(42.5);
    expect(quote.fiftyTwoWeekLow).toBeLessThanOrEqual(21.0);
    expect(quote.candles.length).toBeGreaterThanOrEqual(3);
  });

  it("searches the live TradingView EGX catalog by ticker code or company description", () => {
    const catalog: TradingViewScanRow[] = [
      { s: "EGX:AMES", d: ["AMES", "Alexandria New Medical Center", "EGP", 33.2, 75000] },
      { s: "EGX:EGAL", d: ["EGAL", "Egypt Aluminum", "EGP", 287.0, 210000] },
      { s: "EGX:GOUR", d: ["GOUR", "Gourmet Egypt.com Food", "EGP", 13.57, 450000] },
    ];

    const byCode = searchTradingViewEgxCatalog(catalog, "AMES");
    expect(byCode[0]?.symbol).toBe("AMES.CA");
    expect(byCode[0]?.egxCode).toBe("AMES");
    expect(byCode[0]?.assetClass).toBe("egx_stock");

    const byName = searchTradingViewEgxCatalog(catalog, "gourmet");
    expect(byName[0]?.egxCode).toBe("GOUR");
  });
});
