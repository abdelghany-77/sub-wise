import { CheckCircle2, Pencil, Trash2, CalendarClock, CreditCard } from "lucide-react";
import { formatCurrency, formatDate, getAccountBalanceCurrency, cn } from "../../lib/utils";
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
      <span className="text-[9px] sm:text-[10px] font-medium text-muted">{currency}</span>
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

export function IouRowCard({ iou, account, blur, onSettle, onEdit, onDelete }: IouRowCardProps) {
  const { tr, lang } = useT();

  const cur = getAccountBalanceCurrency(account);
  const isSettled = iou.status === "settled";
  const isLent = iou.type === "lent";
  const due = getDueBadge(iou, tr, lang);
  const initial = iou.personName.trim().charAt(0).toUpperCase() || "?";
  const hasPartial =
    !isSettled && iou.originalAmount !== undefined && iou.originalAmount > iou.amount;
  const settledPct =
    hasPartial && iou.originalAmount
      ? Math.min(100, Math.round(((iou.originalAmount - iou.amount) / iou.originalAmount) * 100))
      : 0;

  return (
    <article
      title={tr(`Created ${formatDate(iou.createdAt)}`, `أُنشئ في ${formatDate(iou.createdAt)}`)}
      className={cn(
        "glass-card p-3.5 sm:p-4 flex flex-col gap-3 transition-colors duration-150 animate-fade-in",
        "hover:border-border-strong",
        isSettled
          ? "opacity-75 hover:opacity-100 border-up/25"
          : due?.tone === "overdue"
            ? "border-down/35"
            : isLent
              ? "border-border"
              : "border-down/25",
      )}
    >
      <div className="flex items-start gap-2.5">
        <div
          aria-hidden="true"
          className={cn(
            "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold border",
            isLent ? "bg-up/12 text-up border-up/25" : "bg-down/12 text-down border-down/25",
          )}
        >
          {initial}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center flex-wrap gap-1.5 min-w-0">
            <h4 className="text-sm font-semibold text-ink truncate max-w-full">{iou.personName}</h4>
            <span
              className={cn(
                "px-1.5 py-px rounded text-[9px] font-bold uppercase tracking-wide border flex-shrink-0",
                isLent ? "bg-up/12 text-up border-up/25" : "bg-down/12 text-down border-down/25",
              )}
            >
              {isLent ? tr("Lent", "أقرضت") : tr("Borrowed", "اقترضت")}
            </span>
            <span
              className={cn(
                "px-1.5 py-px rounded text-[9px] font-bold uppercase tracking-wide border flex-shrink-0",
                isSettled ? "bg-up/15 text-up border-up/30" : "bg-warn/15 text-warn border-warn/30",
              )}
            >
              {isSettled ? tr("✓ Paid / Settled", "✓ مسدّد") : tr("● Unpaid", "● معلّق")}
            </span>
          </div>
          <p
            className={cn(
              "text-xs truncate mt-0.5",
              iou.note ? "text-muted" : "text-muted/60 italic",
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
              isLent ? "text-up" : "text-down",
              blur,
            )}
          >
            {isLent ? "+" : "-"}
            <MoneyValue value={iou.amount} currency={cur} />
          </p>
          {hasPartial && iou.originalAmount && (
            <p className={cn("text-[10px] font-mono text-muted", blur)}>
              {tr("of", "من")}{" "}
              <span className="ltr-nums">{formatCurrency(iou.originalAmount, cur)}</span>
            </p>
          )}
        </div>
      </div>

      {hasPartial && (
        <div className="space-y-1">
          <div className="h-1.5 rounded-full bg-surface overflow-hidden">
            <div
              className="h-full rounded-full bg-up transition-all"
              style={{ width: `${settledPct}%` }}
            />
          </div>
          <p className="text-[10px] text-up font-mono">
            <span className="ltr-nums">{settledPct}%</span> {tr("partially settled", "مسدّد جزئياً")}
          </p>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-muted">
          {due && (
            <span
              className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap flex-shrink-0",
                DUE_TONE_CLASS[due.tone],
              )}
            >
              {due.tone !== "settled" && <CalendarClock size={10} aria-hidden="true" />}
              {due.tone === "settled" && <CheckCircle2 size={10} aria-hidden="true" />}
              {due.label}
            </span>
          )}
          <span
            className="flex items-center gap-1 min-w-0"
            title={
              account ? undefined : tr("This account no longer exists", "هذا الحساب لم يعد موجوداً")
            }
          >
            <CreditCard size={11} className="flex-shrink-0" aria-hidden="true" />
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
                  "px-2.5 min-h-[36px] rounded-lg bg-accent/12 hover:bg-accent hover:text-on-accent text-accent border border-accent/30 text-xs font-semibold flex items-center gap-1 transition-colors",
                  FOCUS_RING,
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
                  "w-9 h-9 flex items-center justify-center rounded-lg text-muted hover:bg-card-elevated hover:text-ink transition-colors",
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
            aria-label={tr(`Delete IOU with ${iou.personName}`, `حذف الدين مع ${iou.personName}`)}
            title={tr("Delete record", "حذف السجل")}
            className={cn(
              "w-9 h-9 flex items-center justify-center rounded-lg text-muted hover:bg-down/15 hover:text-down transition-colors",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-down/50",
            )}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
