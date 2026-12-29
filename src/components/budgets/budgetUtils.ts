export const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "SAR", "AED"];

export type SortKey = "risk" | "limit" | "name";
export type Tone = "ok" | "warn" | "over";

export interface BudgetFormState {
  category: string;
  limit: string;
  currency: string;
  deductFromNetWorth: boolean;
}

export const TONES: Record<Tone, { stroke: string; text: string; bar: string; badge: string }> = {
  ok: {
    stroke: "stroke-up",
    text: "text-up",
    bar: "bg-up",
    badge: "bg-up/12 text-up border-up/25",
  },
  warn: {
    stroke: "stroke-warn",
    text: "text-warn",
    bar: "bg-warn",
    badge: "bg-warn/12 text-warn border-warn/25",
  },
  over: {
    stroke: "stroke-down",
    text: "text-down",
    bar: "bg-down",
    badge: "bg-down/12 text-down border-down/25",
  },
};

export const getTone = (pct: number): Tone => (pct >= 100 ? "over" : pct >= 80 ? "warn" : "ok");

export const RING_RADIUS = 16;
export const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
