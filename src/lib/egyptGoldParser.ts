import type {
  EgyptGoldMarketData,
  EgyptGoldProductQuote,
} from "../types/investments";

function parseNumber(text: string): number {
  const cleaned = text.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  if (!cleaned) return Number.NaN;
  const n = Number(cleaned[0]);
  return Number.isFinite(n) ? n : Number.NaN;
}

function parseAllNumbers(text: string): number[] {
  const matches = text.replace(/,/g, "").match(/\d+(?:\.\d+)?/g) ?? [];
  return matches.map(Number).filter((n) => Number.isFinite(n));
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#8595;|&#8593;|&amp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractGramsFromName(name: string, kind: "bar" | "coin"): number {
  // Prefer number immediately before "جرام" (e.g. "جنيه ذهب (8 جرام)", "2.5 جنيه ذهب (20 جرام)", "31.1 جرام (أونصة)")
  const gramMatch = name.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*جرام/);
  if (gramMatch) {
    const g = Number(gramMatch[1]);
    if (Number.isFinite(g) && g > 0) return g;
  }
  if (kind === "coin") {
    if (name.includes("ربع")) return 2;
    if (name.includes("نصف")) return 4;
    if (name.includes("جنيه")) return 8;
  }
  const fallback = parseNumber(name);
  return Number.isFinite(fallback) && fallback > 0 ? fallback : 0;
}

export function buildEgyptGoldProductId(kind: "bar" | "coin", grams: number): string {
  const cleanGrams = Number.isInteger(grams) ? String(grams) : String(grams);
  return `${kind}_${cleanGrams}g`;
}

/**
 * Resolve an Egypt gold product ID (e.g. "coin_8g", "bar_10g") from either
 * an explicit goldProductId or a standard holding symbol like GOLD_21K_POUND / GOLD_24K_BAR_10G.
 */
export function resolveEgyptGoldProductId(
  symbol: string,
  goldProductId?: string,
): string | null {
  if (goldProductId && /^(bar|coin)_[\d.]+g$/.test(goldProductId)) {
    return goldProductId;
  }
  const s = (symbol || "").trim().toUpperCase();
  if (s === "GOLD_21K_POUND") return "coin_8g";
  if (s === "GOLD_21K_HALF") return "coin_4g";
  if (s === "GOLD_21K_QUARTER") return "coin_2g";
  if (s === "GOLD_21K_2_5POUND") return "coin_20g";
  if (s === "GOLD_21K_5POUND") return "coin_40g";
  if (s === "GOLD_21K_10POUND") return "coin_80g";

  const barMatch = s.match(/^GOLD_24K_BAR_([\d_]+)G$/);
  if (barMatch) {
    const grams = Number(barMatch[1].replace(/_/g, "."));
    if (Number.isFinite(grams) && grams > 0) {
      return buildEgyptGoldProductId("bar", grams);
    }
  }
  return null;
}

/**
 * Parse live Egypt Gold Market tables from https://www.sabayekegypt.com/ HTML.
 * Extracts real Egyptian Sagha sell/buy prices per karat (24K, 22K, 21K, 18K),
 * Egypt Gold Dollar, and full breakdown for every 24K bullion bar and 21K coin
 * (buy price, gram sell/buy, making charge, cashback, sealed resale, unsealed resale).
 */
export function parseSabayekEgyptHtml(html: string): EgyptGoldMarketData | null {
  if (!html || typeof html !== "string") return null;

  const tables = html.match(/<table[\s\S]*?<\/table>/gi) ?? [];
  if (tables.length === 0) return null;

  const products: Record<string, EgyptGoldProductQuote> = {};
  let k24: { sell: number; buy: number } | null = null;
  let k22: { sell: number; buy: number } | undefined;
  let k21: { sell: number; buy: number } | null = null;
  let k18: { sell: number; buy: number } | null = null;
  let goldDollarEgp: number | undefined;
  let bankDollarEgp: number | undefined;

  for (const table of tables) {
    const rowMatches = [...table.matchAll(/<tr[\s\S]*?<\/tr>/gi)];
    const rows = rowMatches.map((m) => {
      const cells = [...m[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(
        (c) => stripTags(c[1]),
      );
      return cells;
    });

    if (rows.length < 2) continue;

    // 1. Check if it's a Gold Bar or Gold Coin detail table
    const firstRowLabel = rows[0]?.[0] ?? "";
    if (
      firstRowLabel.includes("اسم السبيكة") ||
      firstRowLabel.includes("اسم العملة")
    ) {
      const kind: "bar" | "coin" = firstRowLabel.includes("اسم العملة")
        ? "coin"
        : "bar";
      const karat: 24 | 21 = kind === "coin" ? 21 : 24;
      const kv = new Map<string, string>();
      for (const r of rows) {
        if (r.length >= 2) {
          kv.set(r[0], r[1]);
        }
      }

      const nameAr =
        kv.get("اسم العملة") || kv.get("اسم السبيكة") || rows[0]?.[1] || "";
      const grams = extractGramsFromName(nameAr, kind);
      const buyPrice = parseNumber(
        kv.get("سعر العملة") || kv.get("سعر السبيكة") || "",
      );
      const gramNums = parseAllNumbers(kv.get("سعر الجرام") || "");
      const gramSellPrice = gramNums[0] ?? Number.NaN;
      const gramBuyPrice = gramNums[1] ?? gramNums[0] ?? Number.NaN;
      const makingChargePerGram = parseNumber(kv.get("سعر المصنعية للجرام") || "");
      const cashbackPerGram = parseNumber(kv.get("الكاش باك") || "");
      const resaleSealedPrice = parseNumber(kv.get("سعر إعادة البيع") || "");
      const resaleUnsealedPrice = parseNumber(
        kv.get("سعر إعادة البيع بدون غلاف") || "",
      );

      if (
        grams > 0 &&
        Number.isFinite(buyPrice) &&
        buyPrice > 0 &&
        Number.isFinite(gramSellPrice) &&
        gramSellPrice > 0 &&
        Number.isFinite(gramBuyPrice) &&
        gramBuyPrice > 0
      ) {
        const id = buildEgyptGoldProductId(kind, grams);
        products[id] = {
          id,
          kind,
          karat,
          grams,
          nameAr:
            kind === "bar" && !nameAr.includes("سبيكة")
              ? `سبيكة ذهب ${nameAr}`
              : nameAr,
          buyPrice,
          gramSellPrice,
          gramBuyPrice,
          makingChargePerGram: Number.isFinite(makingChargePerGram)
            ? makingChargePerGram
            : 0,
          cashbackPerGram: Number.isFinite(cashbackPerGram)
            ? cashbackPerGram
            : 0,
          resaleSealedPrice: Number.isFinite(resaleSealedPrice)
            ? resaleSealedPrice
            : Number(
                (
                  grams *
                  (gramBuyPrice +
                    (Number.isFinite(cashbackPerGram) ? cashbackPerGram : 0))
                ).toFixed(2),
              ),
          resaleUnsealedPrice: Number.isFinite(resaleUnsealedPrice)
            ? resaleUnsealedPrice
            : Number((grams * gramBuyPrice).toFixed(2)),
        };

        if (karat === 24 && !k24) {
          k24 = { sell: gramSellPrice, buy: gramBuyPrice };
        }
        if (karat === 21 && !k21) {
          k21 = { sell: gramSellPrice, buy: gramBuyPrice };
        }
      }
      continue;
    }

    // 2. Check if it's the Egypt Sagha Karat Summary Table ("سعر البيع" / "سعر الشراء")
    const headerText = rows[0]?.join(" ") ?? "";
    if (headerText.includes("سعر البيع") && headerText.includes("سعر الشراء")) {
      for (const r of rows.slice(1)) {
        if (r.length < 2) continue;
        const unit = r[0] ?? "";
        const sell = parseNumber(r[1] ?? "");
        const buy = parseNumber(r[2] ?? "");

        if (unit.includes("عيار 24") && Number.isFinite(sell) && sell > 0) {
          k24 = {
            sell,
            buy: Number.isFinite(buy) && buy > 0 ? buy : sell,
          };
        } else if (
          unit.includes("عيار 22") &&
          Number.isFinite(sell) &&
          sell > 0
        ) {
          k22 = {
            sell,
            buy: Number.isFinite(buy) && buy > 0 ? buy : sell,
          };
        } else if (
          unit.includes("عيار 21") &&
          Number.isFinite(sell) &&
          sell > 0
        ) {
          k21 = {
            sell,
            buy: Number.isFinite(buy) && buy > 0 ? buy : sell,
          };
        } else if (
          unit.includes("عيار 18") &&
          Number.isFinite(sell) &&
          sell > 0
        ) {
          k18 = {
            sell,
            buy: Number.isFinite(buy) && buy > 0 ? buy : sell,
          };
        } else if (
          unit.includes("دولار الذهب") &&
          Number.isFinite(sell) &&
          sell > 0
        ) {
          goldDollarEgp = sell;
        } else if (
          unit.includes("سعر الدولار") &&
          !unit.includes("الذهب") &&
          Number.isFinite(sell) &&
          sell > 0
        ) {
          bankDollarEgp = sell;
        }
      }
    }
  }

  // Must have valid local 24K and 21K prices to trust this snapshot
  if (!k24 && k21) {
    k24 = {
      sell: Number(((k21.sell * 24) / 21).toFixed(2)),
      buy: Number(((k21.buy * 24) / 21).toFixed(2)),
    };
  }
  if (!k21 && k24) {
    k21 = {
      sell: Number(((k24.sell * 21) / 24).toFixed(2)),
      buy: Number(((k24.buy * 21) / 24).toFixed(2)),
    };
  }
  if (!k24 || !k21 || k24.sell <= 0 || k21.sell <= 0) {
    return null;
  }
  if (!k18) {
    k18 = {
      sell: Number(((k24.sell * 18) / 24).toFixed(2)),
      buy: Number(((k24.buy * 18) / 24).toFixed(2)),
    };
  }

  return {
    source: "sabayekegypt",
    karats: {
      k24,
      k22,
      k21,
      k18,
    },
    goldDollarEgp,
    bankDollarEgp,
    products,
    updatedAt: new Date().toISOString(),
  };
}
