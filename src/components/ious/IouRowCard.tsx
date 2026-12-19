import {
  CheckCircle2,
  Pencil,
  Trash2,
  CalendarClock,
  CreditCard,
} from "lucide-react";
import {
  formatCurrency,
  formatDate,
  getAccountBalanceCurrency,
  cn,
} from "../../lib/utils";
import type { Account, Iou } from "../../types";
import { useT } from "../../lib/i18n";
import { DUE_TONE_CLASS, FOCUS_RING, getDueBadge } from "./iouUtils";

export function MoneyValue({
  value,
  currency = "EGP",
  className,
}: {
  value: number;
  currency?: string;
  className?: string;
}) {
  return (
    <span className={cn("ltr-nums inline-flex items-baseline gap-1", className)}>
      <span className="text-[9px] sm:text-[10px] font-medium text-white/40">
        {currency}
      </span>
      <span>{formatCurrency(value, "").trim()}</span>
    </span>
  );
}

interface IouRowCardProps {
  iou: Iou;
  account: Account | undefined;
  blur: string | false;
  onSettle: (iou: Iou) => void;
  onEdit: (iou: Iou) => void;
  onDelete: (iouId: string) => void;
}

export function IouRowCard({
  iou,
  account,
  blur,
  onSettle,
  onEdit,
  onDelete,
}: IouRowCardProps) {
  const { tr, lang } = useT();

  const cur = getAccountBalanceCurrency(account);
  const isSettled = iou.status === "settled";
  const isLent = iou.type === "lent";
  const due = getDueBadge(iou, tr, lang);
  const initial = iou.personName.trim().charAt(0).toUpperCase() || "?";
  const hasPartial =
    !isSettled &&
    iou.originalAmount !== undefined &&
    iou.originalAmount > iou.amount;
  const settledPct =
    hasPartial && iou.originalAmount
      ? Math.min(
          100,
          Math.round(
            ((iou.originalAmount - iou.amount) / iou.originalAmount) * 100,
          ),
        )
      : 0;

  return (
    <article
      title={tr(
        `Created ${formatDate(iou.createdAt)}`,
        `أُنشئ في ${formatDate(iou.createdAt)}`,
      )}
      className={cn(
        "glass-card p-3.5 sm:p-4 flex flex-col gap-3 transition-colors duration-150 animate-fade-in",
        "hover:border-white/[0.14]",
        isSettled
          ? "opacity-70 hover:opacity-100 border-emerald-500/20"
          : due?.tone === "overdue"
            ? "border-rose-500/30"
            : isLent
              ? "border-white/[0.08]"
              : "border-rose-500/20",
      )}
    >
      <div className="flex items-start gap-2.5">
        <div
          aria-hidden="true"
          className={cn(
            "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold border",
            isLent
              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
              : "bg-rose-500/15 text-rose-300 border-rose-500/30",
          )}
        >
          {initial}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center flex-wrap gap-1.5 min-w-0">
            <h4 className="text-sm font-semibold text-white truncate max-w-full">
              {iou.personName}
            </h4>
            <span
              className={cn(
                "px-1.5 py-px rounded text-[9px] font-bold uppercase tracking-wide border flex-shrink-0",
                isLent
                  ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                  : "bg-rose-500/10 text-rose-300 border-rose-500/25",
              )}
            >
              {isLent ? tr("Lent", "أقرضت") : tr("Borrowed", "اقترضت")}
            </span>
            <span
              className={cn(
                "px-1.5 py-px rounded text-[9px] font-bold uppercase tracking-wide border flex-shrink-0",
                isSettled
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/35"
                  : "bg-amber-500/20 text-amber-300 border-amber-400/35",
              )}
            >
              {isSettled
                ? tr("✓ Paid / Settled", "✓ مسدّد")
                : tr("● Unpaid", "● معلّق")}
            </span>
          </div>
          <p
            className={cn(
              "text-xs truncate mt-0.5",
              iou.note ? "text-white/50" : "text-white/25 italic",
            )}
            title={iou.note}
          >
            {iou.note || tr("No note", "بدون ملاحظة")}
          </p>
        </div>

        <div className="text-end flex-shrink-0">
          <p
            className={cn(
              "text-sm sm:text-[15px] font-bold font-mono tabular-nums ltr-nums",
              isLent ? "text-emerald-400" : "text-rose-400",
              blur,
            )}
          >
            {isLent ? "+" : "-"}
            <MoneyValue value={iou.amount} currency={cur} />
          </p>
          {hasPartial && iou.originalAmount && (
            <p className={cn("text-[10px] font-mono text-white/40", blur)}>
              {tr("of", "من")}{" "}
              <span className="ltr-nums">
                {formatCurrency(iou.originalAmount, cur)}
              </span>
            </p>
          )}
        </div>
      </div>

      {hasPartial && (
        <div className="space-y-1">
          <div className="h-1 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${settledPct}%` }}
            />
          </div>
          <p className="text-[10px] text-emerald-300/80 font-mono">
            <span className="ltr-nums">{settledPct}%</span>{" "}
            {tr("partially settled", "مسدّد جزئياً")}
          </p>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-white/40">
          {due && (
            <span
              className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap flex-shrink-0",
                DUE_TONE_CLASS[due.tone],
              )}
            >
              {due.tone !== "settled" && (
                <CalendarClock size={10} aria-hidden="true" />
              )}
              {due.tone === "settled" && (
                <CheckCircle2 size={10} aria-hidden="true" />
              )}
              {due.label}
            </span>
          )}
          <span
            className="flex items-center gap-1 min-w-0"
            title={
              account
                ? undefined
                : tr("This account no longer exists", "هذا الحساب لم يعد موجوداً")
            }
          >
            <CreditCard
              size={11}
              className="flex-shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">
              {account?.name || tr("Unknown account", "حساب غير معروف")}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0 ms-auto">
          {!isSettled && (
            <>
              <button
                type="button"
                onClick={() => onSettle(iou)}
                aria-label={tr(
                  `Settle IOU with ${iou.personName}`,
                  `تسوية الدين مع ${iou.personName}`,
                )}
                className={cn(
                  "px-2.5 min-h-[36px] rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 active:bg-indigo-500/35 text-indigo-200 border border-indigo-400/35 text-xs font-semibold flex items-center gap-1 transition-all",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60",
                )}
              >
                <CheckCircle2 size={13} aria-hidden="true" />
                <span>{tr("Settle", "تسوية")}</span>
              </button>
              <button
                type="button"
                onClick={() => onEdit(iou)}
                aria-label={tr(
                  `Edit IOU with ${iou.personName}`,
                  `تعديل الدين مع ${iou.personName}`,
                )}
                title={tr("Edit IOU", "تعديل الدين")}
                className={cn(
                  "w-9 h-9 flex items-center justify-center rounded-lg text-white/45 hover:bg-white/10 hover:text-white transition-colors",
                  FOCUS_RING,
                )}
              >
                <Pencil size={14} aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onDelete(iou.id)}
            aria-label={tr(
              `Delete IOU with ${iou.personName}`,
              `حذف الدين مع ${iou.personName}`,
            )}
            title={tr("Delete record", "حذف السجل")}
            className={cn(
              "w-9 h-9 flex items-center justify-center rounded-lg text-white/40 hover:bg-rose-500/15 hover:text-rose-400 active:bg-rose-500/25 transition-colors",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60",
            )}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
