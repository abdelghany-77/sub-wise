import { parseLocalDate } from "../../lib/utils";

export type TypeFilter = "all" | "expense" | "income";
export type StatusFilter = "all" | "unpaid" | "paid" | "paused";
export type BillStatus = "active" | "paused";

export const DAY_MS = 864e5;

export const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export const formatDueDate = (dateStr: string, lang: "en" | "ar") => {
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== new Date().getFullYear()
      ? { year: "numeric" }
      : {}),
  });
};

export const ICON_BTN =
  "inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg border transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50";

export const CHIP_BASE =
  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50";

export interface DueInfo {
  label: string;
  badgeClass: string;
  days: number;
  urgent: boolean;
  isOverdue: boolean;
  isPaidThisCycle: boolean;
}

export function getDueInfo(
  dueDate: string,
  status: BillStatus,
  today: Date,
  frequency: "monthly" | "yearly",
  lastPaidDate: string | undefined,
  isIncome: boolean,
  tr: (en: string, ar: string) => string,
  lang: "en" | "ar",
): DueInfo {
  const days = Math.round(
    (parseLocalDate(dueDate).getTime() - today.getTime()) / DAY_MS,
  );

  if (status === "paused") {
    return {
      label: tr("Paused", "متوقف"),
      badgeClass: "bg-white/[0.06] text-white/50 border-white/10",
      days,
      urgent: false,
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }

  const daysSincePaid = lastPaidDate
    ? Math.round((today.getTime() - parseLocalDate(lastPaidDate).getTime()) / DAY_MS)
    : Infinity;
  const maxPaidWindow = frequency === "monthly" ? 31 : 365;
  const isPaidThisCycle =
    days > 7 && daysSincePaid >= 0 && daysSincePaid <= maxPaidWindow;

  if (days < 0) {
    return {
      label: tr(`Unpaid · Overdue ${Math.abs(days)}d`, `غير مدفوع · متأخر ${Math.abs(days)} يوم`),
      badgeClass: "bg-rose-500/20 text-rose-300 border-rose-500/35",
      days,
      urgent: true,
      isOverdue: true,
      isPaidThisCycle: false,
    };
  }
  if (days === 0) {
    return {
      label: tr("Unpaid · Due today", "غير مدفوع · مستحق اليوم"),
      badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/35",
      days,
      urgent: true,
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }
  if (days === 1) {
    return {
      label: tr("Unpaid · Tomorrow", "غير مدفوع · غداً"),
      badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      days,
      urgent: true,
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }
  if (isPaidThisCycle && lastPaidDate) {
    return {
      label: `${isIncome ? tr("✓ Received", "✓ تم الاستلام") : tr("✓ Paid", "✓ مدفوع")} · ${formatDueDate(lastPaidDate, lang)}`,
      badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-400/35",
      days,
      urgent: false,
      isOverdue: false,
      isPaidThisCycle: true,
    };
  }
  if (days <= 7) {
    return {
      label: tr(`Unpaid · Due in ${days}d`, `غير مدفوع · خلال ${days} أيام`),
      badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/25",
      days,
      urgent: false,
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }
  return {
    label: tr(`Unpaid · In ${days}d`, `غير مدفوع · خلال ${days} يوم`),
    badgeClass: "bg-white/[0.06] text-white/65 border-white/15",
    days,
    urgent: false,
    isOverdue: false,
    isPaidThisCycle: false,
  };
}
