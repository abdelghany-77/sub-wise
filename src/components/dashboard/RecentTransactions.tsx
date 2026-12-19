import { useMemo, useState } from "react";
import { ArrowRight, ReceiptText, Repeat } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { ListRow } from "../ui/ListRow";
import { SectionTitle } from "../ui/SectionTitle";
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
    useStore(
      useShallow((s) => ({
        transactions: s.transactions,
        getAccountById: s.getAccountById,
        privacyMode: s.privacyMode,
        customCategories: s.customCategories,
      })),
    );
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
    <div className={cn("flex flex-col gap-3 h-full min-w-0", className)}>
      <SectionTitle
        action={
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-accent/80 transition-colors min-h-[36px] px-2 rounded-lg"
          >
            <span>{tr("View all", "عرض الكل")}</span>
            <ArrowRight size={13} className={cn(isRtl && "rotate-180")} />
          </button>
        }
      >
        {tr("Recent Activity", "أحدث المعاملات")}
      </SectionTitle>

      {recent.length === 0 ? (
        <Card className="flex-1 flex flex-col items-center justify-center text-center py-8">
          <ReceiptText size={26} className="text-muted mb-2" />
          <p className="text-xs text-muted">
            {tr("No transactions recorded yet.", "لا توجد معاملات مسجّلة بعد.")}
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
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
              <ListRow
                key={tx.id}
                onClick={() => setSelectedTx(tx)}
                ariaLabel={tr(
                  `View details for ${displayTitle}`,
                  `عرض تفاصيل ${displayTitle}`,
                )}
                leading={
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center border border-border bg-bg"
                    style={{ color: catColor }}
                  >
                    <Icon size={16} />
                  </div>
                }
                title={
                  <span className="inline-flex items-center gap-1.5 max-w-full">
                    <span className="truncate">{displayTitle}</span>
                    {tx.isRecurring && (
                      <Repeat size={12} className="text-accent flex-shrink-0" />
                    )}
                  </span>
                }
                subtitle={
                  <span>
                    {fromAcc?.name || tr("Account", "حساب")}
                    {toAcc && (
                      <span className="text-accent">
                        {" "}
                        {isRtl ? "←" : "→"} {toAcc.name}
                      </span>
                    )}
                    <span className="mx-1">·</span>
                    <span className="ltr-nums">{formatDayLabel(tx.date)}</span>
                  </span>
                }
                value={
                  <MoneyValue
                    amount={tx.amount}
                    currency={fromCur}
                    sign={
                      meta.sign === "+"
                        ? "+"
                        : meta.sign === "-"
                          ? "-"
                          : "none"
                    }
                    size="sm"
                    privacyMode={privacyMode}
                    className={cn("font-bold", meta.text)}
                  />
                }
              />
            );
          })}
        </div>
      )}

      <TransactionDetailModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </div>
  );
}
