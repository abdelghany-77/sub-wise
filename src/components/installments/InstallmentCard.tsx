import { CreditCard, CheckCircle2, Pencil, Trash2, AlertCircle } from "lucide-react";
import { cn, formatCurrency, getAccountBalanceCurrency } from "../../lib/utils";
import type { Account, Installment } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";
import { formatDueDate, getDueBadge } from "./installmentUtils";

interface InstallmentCardProps {
  plan: Installment;
  account: Account | undefined;
  today: Date;
  privacyMode: boolean;
  onPay: (id: string) => void;
  onEdit: (plan: Installment) => void;
  onDelete: (plan: Installment) => void;
}

export function InstallmentCard({
  plan,
  account: acc,
  today,
  privacyMode,
  onPay,
  onEdit,
  onDelete,
}: InstallmentCardProps) {
  const { t, tr, lang } = useT();
  const blur = privacyMode && "privacy-blur";

  const currency = getAccountBalanceCurrency(acc);
  const remainingMonths = Math.max(0, plan.totalMonths - plan.paidMonths);
  const remainingAmount = remainingMonths * plan.monthlyAmount;
  const pct =
    plan.totalMonths > 0 ? Math.min(100, (plan.paidMonths / plan.totalMonths) * 100) : 100;
  const isDone = plan.status === "completed";
  const due = getDueBadge(plan, today, tr, lang);

  return (
    <div
      className={cn(
        "glass-card rounded-2xl p-3.5 flex flex-col gap-3 border transition-colors",
        isDone
          ? "border-emerald-500/20 opacity-75"
          : due.isOverdue
            ? "border-rose-500/35 bg-rose-500/[0.04]"
            : due.urgent
              ? "border-amber-500/30"
              : "border-border hover:border-ink/20",
      )}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h4 className="text-sm font-semibold text-ink truncate">{plan.name}</h4>
            {plan.provider && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-violet-500/15 text-violet-300 border border-violet-500/25 flex-shrink-0">
                {plan.provider}
              </span>
            )}
          </div>
          <p className="text-[11px] text-muted mt-0.5 flex items-center gap-1 truncate">
            <CreditCard size={10} className="flex-shrink-0 text-muted/60" />
            <span className="truncate">{acc?.name ?? tr("No account", "بدون حساب")}</span>
            <span>·</span>
            <span className="truncate">{translateCategory(plan.category, lang)}</span>
          </p>
        </div>

        <div className="text-end flex-shrink-0">
          <p
            className={cn("text-sm sm:text-base font-bold font-mono tabular-nums text-ink", blur)}
          >
            <span className="ltr-nums">{formatCurrency(plan.monthlyAmount, currency)}</span>
            <span className="text-[10px] font-normal text-muted">{tr("/mo", "/شهر")}</span>
          </p>
          <p className={cn("text-[10px] font-mono text-muted", blur)}>
            {isDone ? (
              t("common.completed")
            ) : (
              <>
                <span className="ltr-nums">{formatCurrency(remainingAmount, currency)}</span>{" "}
                {tr("left", "متبقي")}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted font-mono">
            <span className="ltr-nums">
              {plan.paidMonths} / {plan.totalMonths}
            </span>{" "}
            {tr("months paid", "شهر مدفوع")}
          </span>
          <span className="text-muted font-mono ltr-nums">{Math.round(pct)}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-ink/[0.04] overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              isDone ? "bg-emerald-500" : "bg-violet-500",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span
            className={cn(
              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap",
              due.tone,
            )}
          >
            {due.isOverdue && <AlertCircle size={10} />}
            {due.label}
          </span>
          {!isDone && (
            <span className="text-[11px] text-muted font-mono truncate">
              {formatDueDate(plan.nextDueDate, lang)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0 ms-auto">
          {!isDone && (
            <button
              type="button"
              onClick={() => onPay(plan.id)}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg text-xs font-semibold border transition-all active:scale-95",
                due.isPaidThisCycle
                  ? "bg-ink/[0.04] hover:bg-ink/[0.06] text-muted hover:text-ink border-border"
                  : "bg-violet-600/25 hover:bg-violet-600/40 text-violet-200 border-violet-400/35",
              )}
            >
              <CheckCircle2 size={14} />
              <span>
                {due.isPaidThisCycle
                  ? tr("Pay Next", "دفع القسط التالي")
                  : tr("Mark Paid", "تسجيل كمدفوع")}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(plan)}
            aria-label={tr(`Edit ${plan.name}`, `تعديل ${plan.name}`)}
            className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg bg-ink/[0.04] hover:bg-ink/[0.06] text-muted hover:text-ink border border-border transition-colors"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(plan)}
            aria-label={tr(`Delete ${plan.name}`, `حذف ${plan.name}`)}
            className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg bg-ink/[0.04] hover:bg-rose-500/20 text-muted hover:text-rose-400 border border-border transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
