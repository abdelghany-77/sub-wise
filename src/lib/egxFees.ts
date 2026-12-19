export const DEFAULT_EGX_FEE_RATE_PCT = 0.3;

export interface EgxNetMetrics {
  grossValue: number;
  grossCost: number;
  grossPnl: number;
  buyFee: number;
  estSellFee: number;
  totalFees: number;
  netCost: number;
  netProceeds: number;
  netPnl: number;
  netPnlPct: number;
  effectiveBreakEvenPerShare: number;
  feesApplied: boolean;
}

/**
 * Calculates EGX net P/L and effective break-even price factoring in Egyptian Exchange
 * trading fees (Thndr / Brokerage + EGX + FRA + MCDR clearing, typically ~0.30% per side).
 */
export function calculateEgxNetMetrics(params: {
  quantity: number;
  avgCost: number;
  livePrice: number;
  feeRatePct?: number;
  includeFees: boolean;
}): EgxNetMetrics {
  const qty = Number.isFinite(params.quantity) && params.quantity > 0 ? params.quantity : 0;
  const avg = Number.isFinite(params.avgCost) && params.avgCost > 0 ? params.avgCost : 0;
  const live = Number.isFinite(params.livePrice) && params.livePrice > 0 ? params.livePrice : 0;
  const ratePct =
    typeof params.feeRatePct === "number" &&
    Number.isFinite(params.feeRatePct) &&
    params.feeRatePct >= 0
      ? Math.min(5, params.feeRatePct)
      : DEFAULT_EGX_FEE_RATE_PCT;
  const r = params.includeFees ? ratePct / 100 : 0;

  const grossValue = qty * live;
  const grossCost = qty * avg;
  const grossPnl = grossValue - grossCost;

  const buyFee = grossCost * r;
  const estSellFee = grossValue * r;
  const totalFees = buyFee + estSellFee;

  const netCost = grossCost + buyFee;
  const netProceeds = Math.max(0, grossValue - estSellFee);
  const netPnl = netProceeds - netCost;
  const netPnlPct = netCost > 0 ? (netPnl / netCost) * 100 : 0;

  // Break-even sell price S satisfies: S * (1 - r) = avg * (1 + r)
  const effectiveBreakEvenPerShare =
    avg > 0 && r < 0.99 ? Number(((avg * (1 + r)) / (1 - r)).toFixed(4)) : avg;

  return {
    grossValue,
    grossCost,
    grossPnl,
    buyFee,
    estSellFee,
    totalFees,
    netCost,
    netProceeds,
    netPnl,
    netPnlPct,
    effectiveBreakEvenPerShare,
    feesApplied: params.includeFees && r > 0,
  };
}
