import { Repeat, StopCircle } from "lucide-react";
import { Card } from "../ui/Card";
import { formatCurrency, getAccountBalanceCurrency, cn } from "../../lib/utils";
import type { Account, Transaction } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";

interface RecurringTxTemplatesCardProps {
  templates: Transaction[];
  accounts: Account[];
  blur: string | false;
  onStop: (id: string) => void;
}

export function RecurringTxTemplatesCard({
  templates,
  accounts,
  blur,
  onStop,
}: RecurringTxTemplatesCardProps) {
  const { tr, lang } = useT();

  return (
    <Card padding="sm" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center flex-shrink-0">
            <Repeat size={14} />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-semibold text-white truncate">
              {tr(
                `Auto-Recurring Transactions (${templates.length})`,
                `المعاملات المتكررة تلقائياً (${templates.length})`,
              )}
            </h3>
            <p className="text-[11px] text-white/45 truncate">
              {tr(
                "Transactions set to auto-log periodically",
                "معاملات مضبوطة للتسجيل التلقائي دورياً",
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="divide-y divide-white/[0.06]">
        {templates.map((tx) => {
          const acc = accounts.find((a) => a.id === tx.accountId);
          const cur = getAccountBalanceCurrency(acc);
          const freqLabel =
            tx.recurrenceFrequency === "daily"
              ? tr("Daily", "يومي")
              : tx.recurrenceFrequency === "weekly"
                ? tr("Weekly", "أسبوعي")
                : tx.recurrenceFrequency === "yearly"
                  ? tr("Yearly", "سنوي")
                  : tr("Monthly", "شهري");
          return (
            <div
              key={tx.id}
              className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-semibold text-white truncate">
                  {tx.note || translateCategory(tx.category, lang)}
                </p>
                <p className="text-[11px] text-white/45 truncate">
                  <span>{freqLabel}</span>
                  {" · "}
                  {acc?.name ?? tr("Account", "حساب")}
                  {tx.recurrenceEndDate ? ` · ${tr("until", "حتى")} ${tx.recurrenceEndDate}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span
                  className={cn(
                    "text-xs sm:text-sm font-bold font-mono tabular-nums ltr-nums",
                    tx.type === "income" ? "text-emerald-400" : "text-white",
                    blur,
                  )}
                >
                  {tx.type === "income" ? "+" : "-"}
                  {formatCurrency(tx.amount, cur)}
                </span>
                <button
                  type="button"
                  onClick={() => onStop(tx.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 transition-colors"
                  title={tr(
                    "Stop auto-repeating this transaction",
                    "إيقاف تكرار هذه المعاملة تلقائياً",
                  )}
                >
                  <StopCircle size={13} />
                  <span>{tr("Stop", "إيقاف")}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
