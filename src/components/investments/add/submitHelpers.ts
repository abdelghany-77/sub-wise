import { fetchSymbolChart } from "../../../lib/marketClient";
import {
  computeGoldHoldingMetrics,
  type GoldFormId,
  type GoldFormPreset,
} from "../../../lib/goldPresets";
import type { GoldHoldingMetrics } from "./types";
import { formatCurrency } from "../../../lib/utils";
import type {
  GoldFxSnapshot,
  GoldSubtype,
  InvestmentAssetClass,
  MarketQuoteCache,
  PayoutFrequency,
} from "../../../types/investments";

type ToastFn = (toast: { type: "success" | "error" | "info" | "warning"; message: string }) => void;

export interface FixedIncomeSubmitArgs {
  institution: string;
  name: string;
  principal: string;
  annualYieldPct: string;
  termMonths: string;
  currency: string;
  payoutFrequency: PayoutFrequency;
  cdStartDate: string;
  notes: string;
  addHolding: (payload: {
    assetClass: InvestmentAssetClass;
    symbol: string;
    name: string;
    currency: string;
    quantity: number;
    avgCost: number;
    date: string;
    fixedIncome: {
      institution: string;
      principal: number;
      annualYieldPct: number;
      payoutFrequency: PayoutFrequency;
      startDate: string;
      termMonths: number;
    };
    notes: string;
  }) => void;
  addToast: ToastFn;
  onClose: () => void;
}

export function submitFixedIncomeHolding(args: FixedIncomeSubmitArgs): void {
  const {
    institution,
    name,
    principal,
    annualYieldPct,
    termMonths,
    currency,
    payoutFrequency,
    cdStartDate,
    notes,
    addHolding,
    addToast,
    onClose,
  } = args;

  const pNum = parseFloat(principal);
  const yNum = parseFloat(annualYieldPct);
  const mNum = parseInt(termMonths, 10);
  if (!institution.trim() || !name.trim()) {
    addToast({
      type: "error",
      message: "Enter certificate name and bank/institution.",
    });
    return;
  }
  if (!Number.isFinite(pNum) || pNum <= 0) {
    addToast({ type: "error", message: "Enter a valid principal amount." });
    return;
  }
  if (!Number.isFinite(yNum) || yNum <= 0 || yNum > 100) {
    addToast({
      type: "error",
      message: "Enter a valid annual yield percentage.",
    });
    return;
  }
  if (!Number.isFinite(mNum) || mNum < 1) {
    addToast({
      type: "error",
      message: "Enter a valid duration in months.",
    });
    return;
  }

  const cdCode = `CD_${institution
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6)}_${mNum}M`;

  addHolding({
    assetClass: "fixed_income",
    symbol: cdCode,
    name: name.trim(),
    currency,
    quantity: 1,
    avgCost: pNum,
    date: cdStartDate,
    fixedIncome: {
      institution: institution.trim(),
      principal: pNum,
      annualYieldPct: yNum,
      payoutFrequency,
      startDate: cdStartDate,
      termMonths: mNum,
    },
    notes,
  });
  addToast({
    type: "success",
    message: `Added ${name.trim()} to your investment portfolio.`,
  });
  onClose();
}

export interface MarketOrGoldSubmitArgs {
  mode: "holding" | "watchlist";
  assetClass: InvestmentAssetClass;
  symbol: string;
  name: string;
  currency: string;
  quantity: string;
  avgCost: string;
  manualPrice: string;
  targetBuyPrice: string;
  targetExitPrice: string;
  date: string;
  notes: string;
  goldFormId: GoldFormId;
  goldSubtype: GoldSubtype;
  goldPreset: GoldFormPreset;
  goldMetrics: GoldHoldingMetrics;
  isPieceBasedGold: boolean;
  pieceCount: string;
  barWeightGrams: number;
  liveHintPrice: number | null;
  loadGoldPriceHint: (
    subtype: GoldSubtype,
    forceRefresh?: boolean,
  ) => Promise<{
    gramPrice: number | null;
    egyptMarket: GoldFxSnapshot["egyptMarket"];
  }>;
  setQuoteCache: (q: MarketQuoteCache) => void;
  setLiveHintPrice: (p: number | null) => void;
  setShowCustomPrice: (v: boolean) => void;
  setSubmitting: (v: boolean) => void;
  addHolding: (payload: {
    assetClass: InvestmentAssetClass;
    symbol: string;
    name: string;
    currency: string;
    quantity: number;
    avgCost: number;
    date: string;
    goldSubtype?: GoldSubtype;
    goldProductId?: string;
    manualPrice?: number;
    targetExitPrice?: number;
    notes?: string;
  }) => void;
  addToWatchlist: (payload: {
    assetClass: Exclude<InvestmentAssetClass, "fixed_income">;
    symbol: string;
    name: string;
    currency: string;
    goldSubtype?: GoldSubtype;
    goldProductId?: string;
    targetBuyPrice?: number;
    notes?: string;
  }) => void;
  addToast: ToastFn;
  onClose: () => void;
}

export async function submitMarketOrGoldAsset(
  args: MarketOrGoldSubmitArgs,
): Promise<void> {
  const {
    mode,
    assetClass,
    symbol,
    name,
    currency,
    quantity,
    avgCost,
    manualPrice,
    targetBuyPrice,
    targetExitPrice,
    date,
    notes,
    goldFormId,
    goldSubtype,
    goldPreset,
    goldMetrics,
    isPieceBasedGold,
    pieceCount,
    barWeightGrams,
    liveHintPrice,
    loadGoldPriceHint,
    setQuoteCache,
    setLiveHintPrice,
    setShowCustomPrice,
    setSubmitting,
    addHolding,
    addToWatchlist,
    addToast,
    onClose,
  } = args;

  // Market assets & Gold
  let cleanSymbol = symbol.trim().toUpperCase();
  if (!cleanSymbol && assetClass !== "gold") {
    addToast({
      type: "error",
      message: "Search and select a stock/asset first.",
    });
    return;
  }
  if (assetClass === "gold" && !cleanSymbol) {
    cleanSymbol = goldMetrics.defaultSymbol;
  }
  if (assetClass === "egx_stock" && !cleanSymbol.endsWith(".CA")) {
    cleanSymbol = `${cleanSymbol}.CA`;
  }
  if (assetClass === "crypto" && !cleanSymbol.includes("-")) {
    cleanSymbol = `${cleanSymbol}-USD`;
  }
  const cleanName =
    name.trim() ||
    (assetClass === "gold" ? goldMetrics.defaultDisplayName : cleanSymbol);

  if (mode === "watchlist" && assetClass !== "fixed_income") {
    const targetNum = parseFloat(targetBuyPrice);
    addToWatchlist({
      assetClass,
      symbol: cleanSymbol,
      name: cleanName,
      currency,
      goldSubtype: assetClass === "gold" ? goldSubtype : undefined,
      goldProductId:
        assetClass === "gold" ? (goldMetrics.productId ?? undefined) : undefined,
      targetBuyPrice:
        Number.isFinite(targetNum) && targetNum > 0 ? targetNum : undefined,
      notes: notes.trim() || undefined,
    });
    addToast({
      type: "success",
      message: `Added ${cleanName} to your Watchlist.`,
    });
    onClose();
    return;
  }

  // Owned Holding — Quantity check
  const qtyNum =
    assetClass === "gold" && !goldPreset.isFund
      ? goldMetrics.totalGrams
      : parseFloat(quantity);

  if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
    addToast({
      type: "error",
      message: isPieceBasedGold
        ? "Enter how many coins or bars you own."
        : assetClass === "gold" && !goldPreset.isFund
          ? "Enter the gold weight in grams."
          : "Enter a valid quantity owned.",
    });
    return;
  }

  // Resolve purchase price automatically from live market price unless user explicitly typed a custom buy price
  const rawCustomPrice = parseFloat(avgCost);
  let resolvedAvgCostPerUnit =
    Number.isFinite(rawCustomPrice) && rawCustomPrice > 0
      ? isPieceBasedGold
        ? Number((rawCustomPrice / goldMetrics.gramsPerUnit).toFixed(4))
        : rawCustomPrice
      : 0;

  setSubmitting(true);
  try {
    if (resolvedAvgCostPerUnit <= 0) {
      // For Egypt coins/bars, prefer exact buyPrice/grams (includes making charge)
      let livePriceToUse =
        assetClass === "gold" && !goldPreset.isFund
          ? goldMetrics.effectiveBuyCostPerGram ?? liveHintPrice
          : liveHintPrice;

      if (!livePriceToUse || livePriceToUse <= 0) {
        if (assetClass === "gold" && goldSubtype !== "gold_fund") {
          const loaded = await loadGoldPriceHint(goldSubtype, false);
          const recomputed = computeGoldHoldingMetrics({
            formId: goldFormId,
            pieceCount: parseFloat(pieceCount) || 1,
            barWeightGrams,
            customGrams: parseFloat(quantity) || 0,
            liveGramPriceEgp: loaded.gramPrice,
            egyptMarket: loaded.egyptMarket ?? null,
          });
          livePriceToUse =
            recomputed.effectiveBuyCostPerGram ?? loaded.gramPrice;
        } else if (
          assetClass === "egx_stock" ||
          assetClass === "global_stock" ||
          assetClass === "crypto" ||
          (assetClass === "gold" &&
            goldSubtype === "gold_fund" &&
            !cleanSymbol.startsWith("GOLD_") &&
            cleanSymbol !== "AZ_GOLD")
        ) {
          try {
            const chart = await fetchSymbolChart(cleanSymbol, "1y");
            setQuoteCache(chart);
            livePriceToUse = chart.price;
            setLiveHintPrice(chart.price);
          } catch {
            livePriceToUse = null;
          }
        }
      }

      if (livePriceToUse && livePriceToUse > 0) {
        resolvedAvgCostPerUnit = Number(livePriceToUse.toFixed(4));
      } else {
        // Only fallback to manualPrice (for local gold fund NAV) or ask user if completely offline
        const navNum = parseFloat(manualPrice);
        if (Number.isFinite(navNum) && navNum > 0) {
          resolvedAvgCostPerUnit = navNum;
        } else {
          setShowCustomPrice(true);
          addToast({
            type: "error",
            message:
              "Could not fetch live price right now. Check connection and retry, or enter a custom price.",
          });
          return;
        }
      }
    }

    const manualNum = parseFloat(manualPrice);
    const exitNum = parseFloat(targetExitPrice);

    // Build helpful piece description note for coins/bars
    const autoNote = isPieceBasedGold
      ? `${parseFloat(pieceCount) || 1} × ${goldMetrics.gramsPerUnit}g = ${qtyNum}g`
      : "";
    const finalNotes = [autoNote, notes.trim()].filter(Boolean).join(" · ") || undefined;

    addHolding({
      assetClass,
      symbol: cleanSymbol,
      name: cleanName,
      currency,
      quantity: qtyNum,
      avgCost: resolvedAvgCostPerUnit,
      date,
      goldSubtype: assetClass === "gold" ? goldSubtype : undefined,
      goldProductId:
        assetClass === "gold" ? (goldMetrics.productId ?? undefined) : undefined,
      manualPrice:
        Number.isFinite(manualNum) && manualNum > 0 ? manualNum : undefined,
      targetExitPrice:
        Number.isFinite(exitNum) && exitNum > 0 ? exitNum : undefined,
      notes: finalNotes,
    });

    addToast({
      type: "success",
      message: `Added ${cleanName} (${formatCurrency(resolvedAvgCostPerUnit * qtyNum, currency)}) to your portfolio.`,
    });
    onClose();
  } finally {
    setSubmitting(false);
  }
}
