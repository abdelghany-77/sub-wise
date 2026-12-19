import type { computeGoldHoldingMetrics } from "../../../lib/goldPresets";
import type {
  InvestmentAssetClass,
  PayoutFrequency,
} from "../../../types/investments";

export type GoldHoldingMetrics = ReturnType<typeof computeGoldHoldingMetrics>;

export type TranslateFn = (en: string, ar: string) => string;

export function getAssetShortLabel(
  cls: InvestmentAssetClass,
  tr: TranslateFn,
): string {
  return cls === "egx_stock"
    ? tr("EGX", "البورصة")
    : cls === "global_stock"
      ? tr("Global", "عالمي")
      : cls === "gold"
        ? tr("Gold", "الذهب")
        : cls === "fixed_income"
          ? tr("CDs / Fixed", "شهادات")
          : tr("Crypto", "كريبتو");
}

export function getPayoutOptions(
  tr: TranslateFn,
): Array<{ value: PayoutFrequency; label: string }> {
  return [
    { value: "monthly", label: tr("Monthly Payout", "عائد شهري") },
    { value: "quarterly", label: tr("Quarterly Payout", "عائد ربع سنوي") },
    { value: "semiannual", label: tr("Semi-Annual Payout", "عائد نصف سنوي") },
    { value: "maturity", label: tr("Cumulative (At Maturity)", "تراكمي عند الاستحقاق") },
  ];
}
