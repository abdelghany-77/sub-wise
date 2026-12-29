import {
  CheckCircle2,
  Trash2,
  CreditCard,
  TrendingUp,
  Pencil,
  Pause,
  Play,
  AlertCircle,
  Repeat,
} from "lucide-react";
import { formatCurrency, getAccountBalanceCurrency, cn } from "../../lib/utils";
import type { Account, RecurringBill } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";
import { ICON_BTN, formatDueDate, getDueInfo, type BillStatus } from "./subscriptionUtils";

interface RecurringBillCardProps {
  bill: RecurringBill;
  account: Account | undefined;
  today: Date;
  lastPaidDate: string | undefined;
  blur: string | false;
  onMarkPaid: (id: string) => void;
  onEdit: (bill: RecurringBill) => void;
  onToggleStatus: (id: string) => void;
  onDelete: (bill: RecurringBill) => void;
}

export function RecurringBillCard({
  bill,
  account,
  today,
  lastPaidDate,
  blur,
  onMarkPaid,
  onEdit,
  onToggleStatus,
  onDelete,
}: RecurringBillCardProps) {
  const { t, tr, lang } = useT();

  const currency = getAccountBalanceCurrency(account);
  const billStatus: BillStatus = bill.status ?? "active";
  const isPaused = billStatus === "paused";
  const isIncome = bill.type === "income";
  const due = getDueInfo(
    bill.nextDueDate,
    billStatus,
    today,
    bill.frequency,
    lastPaidDate,
    isIncome,
    tr,
    lang,
  );

  return (
    <div
      className={cn(
        "glass-card p-3.5 sm:p-4 flex flex-col gap-3 transition-colors duration-150 animate-fade-in",
        isPaused
          ? "border-border opacity-65"
          : due.isPaidThisCycle
            ? "border-up/30"
            : due.isOverdue
              ? "border-down/35"
              : due.urgent
                ? "border-warn/30"
                : "hover:border-border-strong",
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 border",
            isPaused
              ? "bg-surface text-muted border-border"
              : isIncome
                ? "bg-up/12 text-up border-up/25"
                : due.isOverdue
                  ? "bg-down/12 text-down border-down/25"
                  : "bg-accent/12 text-accent border-accent/25",
          )}
        >
          {isIncome ? (
            <TrendingUp size={16} />
          ) : due.isOverdue ? (
            <AlertCircle size={16} />
          ) : (
            <Repeat size={16} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-semibold text-ink truncate" title={bill.name}>
            {bill.name}
          </h4>
          <p className="text-[11px] text-muted truncate flex items-center gap-1">
            <span className="truncate">{translateCategory(bill.category, lang)}</span>
            <span aria-hidden>·</span>
            <span className="flex-shrink-0">
              {bill.frequency === "monthly" ? tr("Monthly", "شهري") : tr("Yearly", "سنوي")}
            </span>
            <span aria-hidden>·</span>
            <CreditCard size={10} className="text-muted/60 flex-shrink-0" aria-hidden />
            <span className="truncate">{account?.name || tr("No account", "بدون حساب")}</span>
          </p>
        </div>

        <div className="text-end flex-shrink-0">
          <p
            className={cn(
              "text-base sm:text-lg font-bold tabular-nums ltr-nums leading-tight",
              isPaused ? "text-muted" : isIncome ? "text-up" : "text-ink",
              blur,
            )}
          >
            {isIncome ? "+" : "-"}
            {formatCurrency(bill.amount, currency)}
          </p>
          {bill.frequency === "yearly" && (
            <p className={cn("text-[10px] text-muted", blur)}>
              ≈{" "}
              <span className="font-mono tabular-nums ltr-nums">
                {formatCurrency(bill.amount / 12, currency)}
              </span>{" "}
              {tr("/ mo", "/ شهر")}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap flex-shrink-0",
              due.badgeClass,
            )}
          >
            {due.label}
          </span>
          <span className="text-[11px] text-muted whitespace-nowrap">
            {due.isPaidThisCycle
              ? `${tr("Next", "القادم")} ${formatDueDate(bill.nextDueDate, lang)}`
              : formatDueDate(bill.nextDueDate, lang)}
          </span>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0 ms-auto">
          <button
            type="button"
            onClick={() => onMarkPaid(bill.id)}
            disabled={isPaused}
            aria-label={
              isIncome
                ? tr(`Mark ${bill.name} as received`, `تسجيل استلام ${bill.name}`)
                : tr(`Mark ${bill.name} as paid`, `تسجيل دفع ${bill.name}`)
            }
            title={
              isPaused
                ? tr("Resume to log a payment", "استأنف لتسجيل الدفعة")
                : tr(
                    "Log the transaction and move the due date to the next cycle",
                    "تسجيل المعاملة وترحيل موعد الاستحقاق للدورة القادمة",
                  )
            }
            className={cn(
              "inline-flex h-9 sm:h-8 items-center justify-center rounded-lg border px-2.5 gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
              isPaused
                ? "opacity-40 cursor-not-allowed bg-surface text-muted border-border"
                : due.isPaidThisCycle
                  ? "bg-surface hover:bg-card-elevated text-muted hover:text-ink border-border"
                  : "bg-accent/12 hover:bg-accent hover:text-on-accent text-accent border-accent/30",
            )}
          >
            <CheckCircle2 size={14} className="flex-shrink-0" />
            <span>
              {due.isPaidThisCycle
                ? tr("Pay next", "دفع التالي")
                : isIncome
                  ? tr("Mark Received", "تم الاستلام")
                  : tr("Mark Paid", "تسجيل كمدفوع")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(bill)}
            aria-label={tr(`Edit ${bill.name}`, `تعديل ${bill.name}`)}
            title={t("common.edit")}
            className={cn(
              ICON_BTN,
              "bg-surface hover:bg-card-elevated text-muted hover:text-ink border-border",
            )}
          >
            <Pencil size={14} />
          </button>

          <button
            type="button"
            onClick={() => onToggleStatus(bill.id)}
            aria-label={
              isPaused
                ? tr(`Resume ${bill.name}`, `استئناف ${bill.name}`)
                : tr(`Pause ${bill.name}`, `إيقاف ${bill.name} مؤقتاً`)
            }
            title={isPaused ? tr("Resume", "استئناف") : tr("Pause", "إيقاف مؤقت")}
            className={cn(
              ICON_BTN,
              isPaused
                ? "bg-warn/15 hover:bg-warn/25 text-warn border-warn/30"
                : "bg-surface hover:bg-card-elevated text-muted hover:text-ink border-border",
            )}
          >
            {isPaused ? <Play size={14} /> : <Pause size={14} />}
          </button>

          <button
            type="button"
            onClick={() => onDelete(bill)}
            aria-label={tr(`Delete ${bill.name}`, `حذف ${bill.name}`)}
            title={t("common.delete")}
            className={cn(
              ICON_BTN,
              "bg-surface hover:bg-down/15 text-muted hover:text-down border-border",
            )}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
