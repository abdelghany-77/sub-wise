import { describe, expect, it } from "vitest";
import {
  normalizeSearchText,
  resolveDirectorySymbolAlias,
  searchMarketDirectory,
} from "../marketDirectory";

describe("Bilingual EGX & global market search", () => {
  it("normalizes Arabic spelling variants and diacritics cleanly", () => {
    expect(normalizeSearchText("طلعت مُصْطَفَى")).toBe("طلعت مصطفي");
    expect(normalizeSearchText("أبو قير للأسمدة")).toBe("ابو قير للاسمده");
    expect(normalizeSearchText("إعمار مصر")).toBe("اعمار مصر");
  });

  it("matches Arabic queries even with transposed-letter typos like 'طلعت مصفطي'", () => {
    const hits = searchMarketDirectory("طلعت مصفطي", "egx");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].symbol).toBe("TMGH.CA");
    expect(hits[0].egxCode).toBe("TMGH");
    expect(hits[0].nameAr).toContain("طلعت مصطفى");
  });

  it("finds all EGX stocks from the user's Thndr portfolio by code OR Arabic name", () => {
    const cases: Array<[string, string]> = [
      ["AMES", "AMES.CA"],
      ["المركز الطبي الجديد", "AMES.CA"],
      ["EGAL", "EGAL.CA"],
      ["مصر للألومنيوم", "EGAL.CA"],
      ["مصر للالومنيوم", "EGAL.CA"],
      ["ETEL", "ETEL.CA"],
      ["المصرية للاتصالات", "ETEL.CA"],
      ["وي", "ETEL.CA"],
      ["FWRY", "FWRY.CA"],
      ["فوري", "FWRY.CA"],
      ["SVCE", "SVCE.CA"],
      ["جنوب الوادي", "SVCE.CA"],
      ["GOUR", "EGS540S1C014.CA"],
      ["جورميه", "EGS540S1C014.CA"],
      ["EGCH", "EGCH.CA"],
      ["كيما", "EGCH.CA"],
      ["ALUM", "ALUM.CA"],
      ["العربية للألومنيوم", "ALUM.CA"],
      ["المصرف المتحد", "EGS600M1C017.CA"],
      ["طاقة عربية", "EGS490S1C014.CA"],
    ];

    for (const [query, expectedSymbol] of cases) {
      const hits = searchMarketDirectory(query, "egx");
      expect(hits[0]?.symbol, `Query "${query}" should rank ${expectedSymbol} #1`).toBe(
        expectedSymbol,
      );
    }
  });

  it("resolves short EGX codes for ISIN-indexed IPOs like GOUR, TAQA, UBEE, ACTF, BONY", () => {
    expect(resolveDirectorySymbolAlias("GOUR")?.symbol).toBe("EGS540S1C014.CA");
    expect(resolveDirectorySymbolAlias("GOUR.CA")?.symbol).toBe("EGS540S1C014.CA");
    expect(resolveDirectorySymbolAlias("TAQA.CA")?.symbol).toBe("EGS490S1C014.CA");
    expect(resolveDirectorySymbolAlias("UBEE")?.symbol).toBe("EGS600M1C017.CA");
    expect(resolveDirectorySymbolAlias("ACTF.CA")?.symbol).toBe("EGS7D5P1C019.CA");
    expect(resolveDirectorySymbolAlias("BONY")?.symbol).toBe("EGS656M1C010.CA");
  });

  it("matches Arabic queries for global stocks and crypto", () => {
    expect(searchMarketDirectory("أبل", "global")[0]?.symbol).toBe("AAPL");
    expect(searchMarketDirectory("تسلا", "global")[0]?.symbol).toBe("TSLA");
    expect(searchMarketDirectory("بيتكوين", "crypto")[0]?.symbol).toBe("BTC-USD");
    expect(searchMarketDirectory("ايثيريوم", "crypto")[0]?.symbol).toBe("ETH-USD");
  });
});
