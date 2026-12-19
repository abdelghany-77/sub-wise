import { parseLocalDate } from "../../lib/utils";
import type { Installment } from "../../types";

export const DAY_MS = 864e5;
export const QUICK_PROVIDERS = ["ValU", "CIB", "NBE", "Sympl", "Suhoola", "Contact", "Bank"];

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

export function getDueBadge(
  plan: Installment,
  today: Date,
  tr: (en: string, ar: string) => string,
  lang: "en" | "ar",
) {
  if (plan.status === "completed") {
    return {
      label: tr("✓ Paid Off", "✓ مسدّد بالكامل"),
      tone: "bg-emerald-500/20 text-emerald-300 border-emerald-400/35",
      isOverdue: false,
      urgent: false,
      isPaidThisCycle: true,
    };
  }
  const days = Math.round(
    (parseLocalDate(plan.nextDueDate).getTime() - today.getTime()) / DAY_MS,
  );
  const daysSincePaid = plan.lastPaidDate
    ? Math.round(
        (today.getTime() - parseLocalDate(plan.lastPaidDate).getTime()) / DAY_MS,
      )
    : Infinity;
  const isPaidThisCycle = days > 7 && daysSincePaid >= 0 && daysSincePaid <= 31;

  if (days < 0) {
    return {
      label: tr(`Unpaid · Overdue ${Math.abs(days)}d`, `غير مدفوع · متأخر ${Math.abs(days)} يوم`),
      tone: "bg-rose-500/20 text-rose-300 border-rose-500/35",
      isOverdue: true,
      urgent: true,
      isPaidThisCycle: false,
    };
  }
  if (days === 0) {
    return {
      label: tr("Unpaid · Due today", "غير مدفوع · مستحق اليوم"),
      tone: "bg-amber-500/20 text-amber-300 border-amber-500/35",
      isOverdue: false,
      urgent: true,
      isPaidThisCycle: false,
    };
  }
  if (isPaidThisCycle && plan.lastPaidDate) {
    return {
      label: tr(
        `✓ Paid · ${formatDueDate(plan.lastPaidDate, lang)}`,
        `✓ مدفوع · ${formatDueDate(plan.lastPaidDate, lang)}`,
      ),
      tone: "bg-emerald-500/20 text-emerald-300 border-emerald-400/35",
      isOverdue: false,
      urgent: false,
      isPaidThisCycle: true,
    };
  }
  if (days <= 7) {
    return {
      label: tr(`Unpaid · In ${days}d`, `غير مدفوع · خلال ${days} أيام`),
      tone: "bg-amber-500/15 text-amber-300 border-amber-500/25",
      isOverdue: false,
      urgent: days <= 2,
      isPaidThisCycle: false,
    };
  }
  return {
    label: tr(`Unpaid · In ${days}d`, `غير مدفوع · خلال ${days} يوم`),
    tone: "bg-white/[0.06] text-white/65 border-white/15",
    isOverdue: false,
    urgent: false,
    isPaidThisCycle: false,
  };
}
