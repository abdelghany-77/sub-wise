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
import {
  formatCurrency,
  getAccountBalanceCurrency,
  cn,
} from "../../lib/utils";
import type { Account, RecurringBill } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";
import {
  ICON_BTN,
  formatDueDate,
  getDueInfo,
  type BillStatus,
} from "./subscriptionUtils";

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
          ? "border-white/[0.05] opacity-65"
          : due.isPaidThisCycle
            ? "border-emerald-500/25"
            : due.isOverdue
              ? "border-rose-500/30"
              : due.urgent
                ? "border-amber-500/25"
                : "hover:border-white/[0.14]",
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 border",
            isPaused
              ? "bg-white/[0.05] text-white/40 border-white/10"
              : isIncome
                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                : due.isOverdue
                  ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                  : "bg-blue-500/15 text-blue-400 border-blue-500/25",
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
          <h4
            className="text-sm font-semibold text-white truncate"
            title={bill.name}
          >
            {bill.name}
          </h4>
          <p className="text-[11px] text-white/45 truncate flex items-center gap-1">
            <span className="truncate">{translateCategory(bill.category, lang)}</span>
            <span aria-hidden>·</span>
            <span className="flex-shrink-0">
              {bill.frequency === "monthly"
                ? tr("Monthly", "شهري")
                : tr("Yearly", "سنوي")}
            </span>
            <span aria-hidden>·</span>
            <CreditCard
              size={10}
              className="text-white/35 flex-shrink-0"
              aria-hidden
            />
            <span className="truncate">
              {account?.name || tr("No account", "بدون حساب")}
            </span>
          </p>
        </div>

        <div className="text-end flex-shrink-0">
          <p
            className={cn(
              "text-base sm:text-lg font-bold tabular-nums ltr-nums leading-tight",
              isPaused
                ? "text-white/40"
                : isIncome
                  ? "text-emerald-300"
                  : "text-[#F5F7FA]",
              blur,
            )}
          >
            {isIncome ? "+" : "-"}
            {formatCurrency(bill.amount, currency)}
          </p>
          {bill.frequency === "yearly" && (
            <p
              className={cn(
                "text-[10px] text-white/40",
                blur,
              )}
            >
              ≈{" "}
              <span className="font-mono tabular-nums ltr-nums">
                {formatCurrency(bill.amount / 12, currency)}
              </span>{" "}
              {tr("/ mo", "/ شهر")}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.06] flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap flex-shrink-0",
              due.badgeClass,
            )}
          >
            {due.label}
          </span>
          <span className="text-[11px] text-white/45 whitespace-nowrap">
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
              "inline-flex h-9 sm:h-8 items-center justify-center rounded-lg border px-2.5 gap-1.5 text-xs font-semibold whitespace-nowrap transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
              isPaused
                ? "opacity-40 cursor-not-allowed bg-white/[0.03] text-white/40 border-white/5"
                : due.isPaidThisCycle
                  ? "bg-white/[0.05] hover:bg-white/[0.1] text-white/65 hover:text-white border-white/15"
                  : "bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border-blue-500/35",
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
              "bg-white/[0.05] hover:bg-white/[0.1] text-white/60 hover:text-white border-white/10",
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
                ? "bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/30"
                : "bg-white/[0.05] hover:bg-white/[0.1] text-white/60 hover:text-white border-white/10",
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
              "bg-white/[0.05] hover:bg-rose-500/20 text-white/40 hover:text-rose-400 border-white/10",
            )}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
