import type { SignalVerdict } from "../types/investments";

export const VERDICT_META: Record<
  SignalVerdict,
  { label: string; shortLabel: string; toneClass: string; badgeClass: string }
> = {
  strong_buy: {
    label: "Strong Buy",
    shortLabel: "Strong Buy",
    toneClass: "text-emerald-400",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  accumulate: {
    label: "Accumulate / DCA",
    shortLabel: "Accumulate",
    toneClass: "text-sky-400",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  hold: {
    label: "Hold / Wait",
    shortLabel: "Hold",
    toneClass: "text-amber-300",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  take_profit: {
    label: "Take Partial Profit",
    shortLabel: "Take Profit",
    toneClass: "text-orange-400",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  },
  sell: {
    label: "Trim / Sell",
    shortLabel: "Sell / Trim",
    toneClass: "text-rose-400",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
};
