import type {
  EgyptGoldMarketData,
  EgyptGoldProductQuote,
  GoldSubtype,
} from "../types/investments";
import { buildEgyptGoldProductId } from "./egyptGoldParser";

export type GoldFormId =
  | "gold_pound"
  | "half_pound"
  | "quarter_pound"
  | "bullion_24k"
  | "grams_24k"
  | "grams_21k"
  | "grams_18k"
  | "gold_fund";

export interface GoldFormPreset {
  id: GoldFormId;
  labelEn: string;
  labelAr: string;
  shortSpec: string;
  goldSubtype: GoldSubtype;
  /** Fixed weight in grams per piece for coins; null for selectable bar/custom grams/fund */
  fixedGramsPerPiece: number | null;
  isBullionBar?: boolean;
  isCustomGrams?: boolean;
  isFund?: boolean;
  defaultSymbol: string;
}

export const EGYPT_BULLION_WEIGHTS_G = [
  { grams: 1, label: "1g" },
  { grams: 2.5, label: "2.5g" },
  { grams: 5, label: "5g" },
  { grams: 10, label: "10g" },
  { grams: 20, label: "20g" },
  { grams: 31.1, label: "31.1g (أونصة)" },
  { grams: 50, label: "50g" },
  { grams: 100, label: "100g" },
  { grams: 250, label: "250g" },
  { grams: 500, label: "500g" },
  { grams: 1000, label: "1kg" },
] as const;

export const GOLD_FORM_PRESETS: GoldFormPreset[] = [
  {
    id: "gold_pound",
    labelEn: "Gold Pound",
    labelAr: "جنيه ذهب",
    shortSpec: "8g · 21K",
    goldSubtype: "gold_21k",
    fixedGramsPerPiece: 8,
    defaultSymbol: "GOLD_21K_POUND",
  },
  {
    id: "half_pound",
    labelEn: "Half Pound",
    labelAr: "نصف جنيه ذهب",
    shortSpec: "4g · 21K",
    goldSubtype: "gold_21k",
    fixedGramsPerPiece: 4,
    defaultSymbol: "GOLD_21K_HALF",
  },
  {
    id: "quarter_pound",
    labelEn: "Quarter Pound",
    labelAr: "ربع جنيه ذهب",
    shortSpec: "2g · 21K",
    goldSubtype: "gold_21k",
    fixedGramsPerPiece: 2,
    defaultSymbol: "GOLD_21K_QUARTER",
  },
  {
    id: "bullion_24k",
    labelEn: "24K Gold Bar",
    labelAr: "سبيكة ذهب 24",
    shortSpec: "1g – 1kg · 24K",
    goldSubtype: "gold_24k",
    fixedGramsPerPiece: null,
    isBullionBar: true,
    defaultSymbol: "GOLD_24K_BAR",
  },
  {
    id: "grams_21k",
    labelEn: "Gold 21K Grams",
    labelAr: "ذهب عيار 21",
    shortSpec: "Custom g · 21K",
    goldSubtype: "gold_21k",
    fixedGramsPerPiece: null,
    isCustomGrams: true,
    defaultSymbol: "GOLD_21K",
  },
  {
    id: "grams_24k",
    labelEn: "Gold 24K Grams",
    labelAr: "ذهب عيار 24",
    shortSpec: "Custom g · 24K",
    goldSubtype: "gold_24k",
    fixedGramsPerPiece: null,
    isCustomGrams: true,
    defaultSymbol: "GOLD_24K",
  },
  {
    id: "grams_18k",
    labelEn: "Gold 18K Grams",
    labelAr: "ذهب عيار 18",
    shortSpec: "Custom g · 18K",
    goldSubtype: "gold_18k",
    fixedGramsPerPiece: null,
    isCustomGrams: true,
    defaultSymbol: "GOLD_18K",
  },
  {
    id: "gold_fund",
    labelEn: "Gold Fund / ETF",
    labelAr: "صندوق ذهب",
    shortSpec: "AZ-Gold / GLD",
    goldSubtype: "gold_fund",
    fixedGramsPerPiece: null,
    isFund: true,
    defaultSymbol: "AZ_GOLD",
  },
];

export function getGoldFormPreset(id: GoldFormId): GoldFormPreset {
  return GOLD_FORM_PRESETS.find((p) => p.id === id) ?? GOLD_FORM_PRESETS[0];
}

export function computeGoldHoldingMetrics(params: {
  formId: GoldFormId;
  pieceCount: number;
  barWeightGrams: number;
  customGrams: number;
  liveGramPriceEgp: number | null;
  egyptMarket?: EgyptGoldMarketData | null;
}): {
  totalGrams: number;
  gramsPerUnit: number;
  productId: string | null;
  egyptProduct: EgyptGoldProductQuote | null;
  /** Exact per-piece buy price incl. making charge when Egypt market data exists, else raw spot * grams */
  liveUnitPriceEgp: number | null;
  /** Exact total buy price for count pieces (incl. making charge for coins/bars) */
  liveTotalValueEgp: number | null;
  /** Exact per-gram effective purchase cost (buyPrice / grams) for storing in holding.avgCost */
  effectiveBuyCostPerGram: number | null;
  /** Exact total sealed resale value (resaleSealedPrice * count) */
  liveTotalResaleSealedEgp: number | null;
  /** Exact total unsealed resale value (resaleUnsealedPrice * count) */
  liveTotalResaleUnsealedEgp: number | null;
  defaultDisplayName: string;
  defaultSymbol: string;
} {
  const preset = getGoldFormPreset(params.formId);
  const count =
    Number.isFinite(params.pieceCount) && params.pieceCount > 0
      ? params.pieceCount
      : 0;
  const barW =
    Number.isFinite(params.barWeightGrams) && params.barWeightGrams > 0
      ? params.barWeightGrams
      : 5;
  const customG =
    Number.isFinite(params.customGrams) && params.customGrams > 0
      ? params.customGrams
      : 0;

  let gramsPerUnit = 1;
  let totalGrams = 0;
  let defaultDisplayName = `${preset.labelAr} (${preset.labelEn})`;
  let defaultSymbol = preset.defaultSymbol;
  let productId: string | null = null;

  if (preset.fixedGramsPerPiece !== null) {
    gramsPerUnit = preset.fixedGramsPerPiece;
    totalGrams = Number((count * gramsPerUnit).toFixed(4));
    productId = buildEgyptGoldProductId("coin", gramsPerUnit);
    defaultDisplayName = `${preset.labelAr} (${gramsPerUnit} جرام) عيار 21`;
  } else if (preset.isBullionBar) {
    gramsPerUnit = barW;
    totalGrams = Number((count * barW).toFixed(4));
    productId = buildEgyptGoldProductId("bar", barW);
    const barTag = String(barW).replace(".", "_");
    defaultSymbol = `GOLD_24K_BAR_${barTag}G`;
    defaultDisplayName = `سبيكة ذهب ${barW} جرام عيار 24`;
  } else if (preset.isCustomGrams) {
    gramsPerUnit = 1;
    totalGrams = Number(customG.toFixed(4));
    defaultDisplayName = `${preset.labelAr} · ${preset.labelEn}`;
  } else {
    gramsPerUnit = 1;
    totalGrams = Number(customG.toFixed(6));
    defaultDisplayName = "AZ-Gold Fund";
  }

  const egyptProduct =
    productId && params.egyptMarket?.products
      ? params.egyptMarket.products[productId] ?? null
      : null;

  const gramPrice =
    params.liveGramPriceEgp &&
    Number.isFinite(params.liveGramPriceEgp) &&
    params.liveGramPriceEgp > 0
      ? params.liveGramPriceEgp
      : null;

  if (egyptProduct && !preset.isFund) {
    const liveUnitPriceEgp = Number(egyptProduct.buyPrice.toFixed(2));
    const liveTotalValueEgp =
      count > 0 ? Number((egyptProduct.buyPrice * count).toFixed(2)) : null;
    const effectiveBuyCostPerGram = Number(
      (egyptProduct.buyPrice / egyptProduct.grams).toFixed(4),
    );
    const liveTotalResaleSealedEgp =
      count > 0
        ? Number((egyptProduct.resaleSealedPrice * count).toFixed(2))
        : null;
    const liveTotalResaleUnsealedEgp =
      count > 0
        ? Number((egyptProduct.resaleUnsealedPrice * count).toFixed(2))
        : null;

    return {
      totalGrams,
      gramsPerUnit,
      productId,
      egyptProduct,
      liveUnitPriceEgp,
      liveTotalValueEgp,
      effectiveBuyCostPerGram,
      liveTotalResaleSealedEgp,
      liveTotalResaleUnsealedEgp,
      defaultDisplayName,
      defaultSymbol,
    };
  }

  const liveUnitPriceEgp =
    gramPrice !== null && !preset.isFund
      ? Number((gramPrice * gramsPerUnit).toFixed(2))
      : null;

  const liveTotalValueEgp =
    gramPrice !== null && !preset.isFund && totalGrams > 0
      ? Number((gramPrice * totalGrams).toFixed(2))
      : null;

  return {
    totalGrams,
    gramsPerUnit,
    productId,
    egyptProduct: null,
    liveUnitPriceEgp,
    liveTotalValueEgp,
    effectiveBuyCostPerGram: gramPrice,
    liveTotalResaleSealedEgp: null,
    liveTotalResaleUnsealedEgp: null,
    defaultDisplayName,
    defaultSymbol,
  };
}
