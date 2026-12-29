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
    ...(date.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}),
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
      tone: "bg-up/15 text-up border-up/30",
      isOverdue: false,
      urgent: false,
      isPaidThisCycle: true,
    };
  }
  const days = Math.round((parseLocalDate(plan.nextDueDate).getTime() - today.getTime()) / DAY_MS);
  const daysSincePaid = plan.lastPaidDate
    ? Math.round((today.getTime() - parseLocalDate(plan.lastPaidDate).getTime()) / DAY_MS)
    : Infinity;
  const isPaidThisCycle = days > 7 && daysSincePaid >= 0 && daysSincePaid <= 31;

  if (days < 0) {
    return {
      label: tr(`Unpaid · Overdue ${Math.abs(days)}d`, `غير مدفوع · متأخر ${Math.abs(days)} يوم`),
      tone: "bg-down/15 text-down border-down/30",
      isOverdue: true,
      urgent: true,
      isPaidThisCycle: false,
    };
  }
  if (days === 0) {
    return {
      label: tr("Unpaid · Due today", "غير مدفوع · مستحق اليوم"),
      tone: "bg-warn/15 text-warn border-warn/30",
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
      tone: "bg-up/15 text-up border-up/30",
      isOverdue: false,
      urgent: false,
      isPaidThisCycle: true,
    };
  }
  if (days <= 7) {
    return {
      label: tr(`Unpaid · In ${days}d`, `غير مدفوع · خلال ${days} أيام`),
      tone: "bg-warn/12 text-warn border-warn/25",
      isOverdue: false,
      urgent: days <= 2,
      isPaidThisCycle: false,
    };
  }
  return {
    label: tr(`Unpaid · In ${days}d`, `غير مدفوع · خلال ${days} يوم`),
    tone: "bg-surface text-muted border-border",
    isOverdue: false,
    urgent: false,
    isPaidThisCycle: false,
  };
}
