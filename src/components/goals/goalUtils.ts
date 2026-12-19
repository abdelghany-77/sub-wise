import { parseLocalDate } from "../../lib/utils";

export const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "SAR", "AED"];
export const QUICK_AMOUNTS = [100, 500, 1000];
export const DAYS_PER_MONTH = 30.44;

export const RING_RADIUS = 16;
export const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export interface GoalFormState {
  name: string;
  targetAmount: string;
  currency: string;
  deadline: string;
  accountId: string;
  color: string;
}

export const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export const daysUntil = (dateStr?: string) => {
  if (!dateStr) return null;
  return Math.round(
    (parseLocalDate(dateStr).getTime() - startOfToday().getTime()) / 864e5,
  );
};

export function describeDays(
  days: number,
  tr: (en: string, ar: string) => string,
): { text: string; tone: string } {
  if (days < 0)
    return {
      text: tr(`Overdue ${Math.abs(days)}d`, `متأخر ${Math.abs(days)} يوم`),
      tone: "bg-rose-500/15 text-rose-400 border-rose-500/25",
    };
  if (days === 0)
    return {
      text: tr("Due today", "مستحق اليوم"),
      tone: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    };
  const monthsLeft = Math.round(days / DAYS_PER_MONTH);
  const text =
    days > 90
      ? tr(`${monthsLeft} mo left`, `متبقي ${monthsLeft} شهر`)
      : tr(`${days}d left`, `متبقي ${days} يوم`);
  return {
    text,
    tone:
      days <= 30
        ? "bg-amber-500/15 text-amber-400 border-amber-500/25"
        : "bg-white/[0.05] text-white/50 border-white/[0.08]",
  };
}
