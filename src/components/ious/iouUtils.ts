import { parseLocalDate } from "../../lib/utils";
import type { Iou, IouType } from "../../types";

export type TypeFilter = "all" | IouType;
export type StatusFilter = "pending" | "settled" | "all";
export type DueTone = "overdue" | "soon" | "normal" | "settled";

export const MS_PER_DAY = 864e5;
export const SOON_THRESHOLD_DAYS = 7;

export const HIDE_SCROLLBAR =
  "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
export const FOCUS_RING =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60";

export const DUE_TONE_CLASS: Record<DueTone, string> = {
  overdue: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  soon: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  normal: "bg-white/[0.05] text-white/50 border-white/[0.08]",
  settled: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
};

export const personKey = (name?: string) => (name ?? "").trim().toLowerCase();

export function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round(
    (parseLocalDate(dateStr).getTime() - today.getTime()) / MS_PER_DAY,
  );
}

export function formatLocalDate(dateStr: string, lang: "en" | "ar"): string {
  const date = parseLocalDate(dateStr);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function getDueBadge(
  iou: Iou,
  tr: (en: string, ar: string) => string,
  lang: "en" | "ar",
): { label: string; tone: DueTone } | null {
  if (iou.status === "settled") {
    return {
      label: iou.settledDate
        ? tr(
            `Settled ${formatLocalDate(iou.settledDate, lang)}`,
            `تمت التسوية ${formatLocalDate(iou.settledDate, lang)}`,
          )
        : tr("Settled", "تمت التسوية"),
      tone: "settled",
    };
  }
  if (!iou.dueDate) return null;
  const days = daysUntil(iou.dueDate);
  if (days < 0) {
    return {
      label: tr(`Overdue ${Math.abs(days)}d`, `متأخر ${Math.abs(days)} يوم`),
      tone: "overdue",
    };
  }
  if (days === 0) return { label: tr("Due today", "مستحق اليوم"), tone: "soon" };
  if (days <= SOON_THRESHOLD_DAYS)
    return {
      label: tr(`Due in ${days}d`, `خلال ${days} أيام`),
      tone: "soon",
    };
  return {
    label: tr(
      `Due ${formatLocalDate(iou.dueDate, lang)}`,
      `الاستحقاق ${formatLocalDate(iou.dueDate, lang)}`,
    ),
    tone: "normal",
  };
}

export function compareIous(a: Iou, b: Iou): number {
  if (a.status !== b.status) return a.status === "pending" ? -1 : 1;
  if (a.status === "pending") {
    if (a.dueDate && b.dueDate) {
      const byDue = a.dueDate.localeCompare(b.dueDate);
      if (byDue !== 0) return byDue;
    } else if (a.dueDate) {
      return -1;
    } else if (b.dueDate) {
      return 1;
    }
    return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  }
  return (
    (b.settledDate ?? "").localeCompare(a.settledDate ?? "") ||
    (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
  );
}

export function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}
