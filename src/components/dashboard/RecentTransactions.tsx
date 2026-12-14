import { useMemo, useState } from "react";
import { ArrowRight, ReceiptText, Repeat } from "lucide-react";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { MoneyValue } from "../ui/MoneyValue";
import {
  formatDayLabel,
  getAccountBalanceCurrency,
  cn,
} from "../../lib/utils";
import type { Transaction } from "../../types";
import { TransactionDetailModal } from "../transactions/TransactionDetailModal";
import {
  TX_TYPE_META,
  getCategoryColor,
  getCategoryIcon,
} from "../transactions/transactionMeta";
import { useT, translateCategory } from "../../lib/i18n";

interface RecentTransactionsProps {
  onViewAll: () => void;
  limit?: number;
  className?: string;
}

export function RecentTransactions({
  onViewAll,
  limit = 5,
  className,
}: RecentTransactionsProps) {
  const { transactions, getAccountById, privacyMode, customCategories } =
    useStore();
  const { tr, lang, isRtl } = useT();
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const recent = useMemo(
    () =>
      [...transactions]
        .sort(
          (a, b) =>
            (b.date ?? "").localeCompare(a.date ?? "") ||
            (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
        )
        .slice(0, limit),
    [transactions, limit],
  );

  return (
    <Card
      padding="sm"
      className={cn("flex flex-col h-full relative overflow-hidden", className)}
    >
      <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-white/[0.06]">
        <div>
          <h3 className="text-sm font-semibold text-white">
            {tr("Recent Activity", "أحدث المعاملات")}
          </h3>
          <p className="text-[11px] text-white/40">
            {tr("Tap a row for full details", "اضغط على أي عملية لعرض التفاصيل")}
          </p>
        </div>
        <button
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors min-h-[36px] px-2.5 rounded-lg hover:bg-blue-500/10"
        >
          <span>{tr("View all", "عرض الكل")}</span>
          <ArrowRight size={13} className={cn(isRtl && "rotate-180")} />
        </button>
      </div>

      <div className="flex-1 min-h-0 mt-1.5">
        {recent.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8">
            <ReceiptText size={28} className="text-white/20 mb-2" />
            <p className="text-xs text-white/40">
              {tr("No transactions recorded yet.", "لا توجد معاملات مسجّلة بعد.")}
            </p>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {recent.map((tx) => {
              const fromAcc = getAccountById(tx.accountId);
              const toAcc = tx.toAccountId
                ? getAccountById(tx.toAccountId)
                : undefined;
              const fromCur = getAccountBalanceCurrency(fromAcc);
              const meta = TX_TYPE_META[tx.type];
              const catColor = getCategoryColor(tx, customCategories);
              const Icon = getCategoryIcon(tx.category, tx.type);
              const displayTitle = tx.note || translateCategory(tx.category, lang);

              return (
                <li key={tx.id}>
                  <button
                    onClick={() => setSelectedTx(tx)}
                    className="w-full min-h-[48px] flex items-center gap-2.5 py-1.5 px-2 rounded-xl text-start hover:bg-white/[0.05] focus-visible:bg-white/[0.06] focus:outline-none transition-colors"
                    aria-label={tr(
                      `View details for ${displayTitle}`,
                      `عرض تفاصيل ${displayTitle}`,
                    )}
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex-shrink-0 flex items-center justify-center"
                      style={{
                        backgroundColor: `${catColor}1f`,
                        color: catColor,
                      }}
                    >
                      <Icon size={16} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-semibold text-white truncate">
                          {displayTitle}
                        </p>
                        {tx.isRecurring && (
                          <Repeat
                            size={10}
                            className="text-blue-400 flex-shrink-0"
                          />
                        )}
                      </div>
                      <p className="text-[10px] text-white/40 truncate">
                        {fromAcc?.name || tr("Account", "حساب")}
                        {toAcc && (
                          <span className="text-sky-400">
                            {" "}
                            {isRtl ? "←" : "→"} {toAcc.name}
                          </span>
                        )}
                        <span className="mx-1 text-white/20">•</span>
                        <span className="ltr-nums">{formatDayLabel(tx.date)}</span>
                      </p>
                    </div>

                    <div className="flex-shrink-0 text-end">
                      <MoneyValue
                        amount={tx.amount}
                        currency={fromCur}
                        sign={meta.sign === "+" ? "+" : meta.sign === "-" ? "-" : "none"}
                        size="xs"
                        privacyMode={privacyMode}
                        className={cn("font-bold", meta.text)}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <TransactionDetailModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </Card>
  );
}
