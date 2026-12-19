export const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "SAR", "AED"];

export type SortKey = "risk" | "limit" | "name";
export type Tone = "ok" | "warn" | "over";

export interface BudgetFormState {
  category: string;
  limit: string;
  currency: string;
  deductFromNetWorth: boolean;
}

export const TONES: Record<
  Tone,
  { stroke: string; text: string; bar: string; badge: string }
> = {
  ok: {
    stroke: "stroke-emerald-400",
    text: "text-emerald-400",
    bar: "bg-emerald-500",
    badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
  },
  warn: {
    stroke: "stroke-amber-400",
    text: "text-amber-400",
    bar: "bg-amber-500",
    badge: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  },
  over: {
    stroke: "stroke-rose-400",
    text: "text-rose-400",
    bar: "bg-rose-500",
    badge: "bg-rose-500/15 text-rose-400 border-rose-500/25",
  },
};

export const getTone = (pct: number): Tone =>
  pct >= 100 ? "over" : pct >= 80 ? "warn" : "ok";

export const RING_RADIUS = 16;
export const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
