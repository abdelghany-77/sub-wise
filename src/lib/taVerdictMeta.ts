import type { SignalVerdict } from "../types/investments";

export const VERDICT_META: Record<
  SignalVerdict,
  {
    label: string;
    labelAr: string;
    shortLabel: string;
    shortLabelAr: string;
    toneClass: string;
    badgeClass: string;
  }
> = {
  strong_buy: {
    label: "Strong Buy",
    labelAr: "شراء قوي",
    shortLabel: "Strong Buy",
    shortLabelAr: "شراء قوي",
    toneClass: "text-up",
    badgeClass: "bg-up/15 text-up border-up/30",
  },
  accumulate: {
    label: "Accumulate / DCA",
    labelAr: "تجميع / تعزيز",
    shortLabel: "Accumulate",
    shortLabelAr: "تجميع",
    toneClass: "text-accent",
    badgeClass: "bg-accent/15 text-accent border-accent/30",
  },
  hold: {
    label: "Hold / Wait",
    labelAr: "احتفظ / انتظار",
    shortLabel: "Hold",
    shortLabelAr: "احتفظ",
    toneClass: "text-amber-600 dark:text-amber-300",
    badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  take_profit: {
    label: "Take Partial Profit",
    labelAr: "جني أرباح جزئي",
    shortLabel: "Take Profit",
    shortLabelAr: "جني أرباح",
    toneClass: "text-orange-600 dark:text-orange-300",
    badgeClass: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  },
  sell: {
    label: "Trim / Sell",
    labelAr: "تخفيف / بيع",
    shortLabel: "Sell / Trim",
    shortLabelAr: "تخفيف / بيع",
    toneClass: "text-down",
    badgeClass: "bg-down/15 text-down border-down/30",
  },
};

export function getLocalizedVerdictLabel(
  verdict: SignalVerdict,
  isOwned: boolean,
  isRtl: boolean,
  short = false,
): string {
  if (!isOwned && (verdict === "sell" || verdict === "take_profit")) {
    return isRtl ? "انتظار / متضخم" : "Wait / Overextended";
  }
  const meta = VERDICT_META[verdict];
  if (isRtl) return short ? meta.shortLabelAr : meta.labelAr;
  return short ? meta.shortLabel : meta.label;
}
