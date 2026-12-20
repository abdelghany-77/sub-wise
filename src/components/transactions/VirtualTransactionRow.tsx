import type { CSSProperties } from "react";
import { ChevronRight, Repeat } from "lucide-react";
import { cn, formatCurrency, formatDayLabel, getAccountBalanceCurrency } from "../../lib/utils";
import { translateCategory, useT } from "../../lib/i18n";
import type { Account, CustomCategory, Transaction } from "../../types";
import { MoneyValue } from "../ui/MoneyValue";
import { SwipeableRow } from "../ui/SwipeableRow";
import { TX_TYPE_META, getCategoryColor, getCategoryIcon } from "./transactionMeta";
import type { SortField } from "./TransactionFilterBar";

export type VirtualRow =
  | { kind: "header"; key: string; label: string; net: number }
  | { kind: "tx"; key: string; tx: Transaction; isLastInGroup: boolean };

interface VirtualTransactionRowProps {
  row: VirtualRow;
  index: number;
  style: CSSProperties;
  measureElement: (node: Element | null) => void;
  accountMap: Map<string, Account>;
  customCategories: CustomCategory[];
  sortField: SortField;
  privacyMode: boolean;
  onSelectTx: (tx: Transaction) => void;
  onEditTx?: (tx: Transaction) => void;
  onDeleteTx?: (tx: Transaction) => void;
}

export function VirtualTransactionRow({
  row,
  index,
  style,
  measureElement,
  accountMap,
  customCategories,
  sortField,
  privacyMode,
  onSelectTx,
  onEditTx,
  onDeleteTx,
}: VirtualTransactionRowProps) {
  const { tr, lang, isRtl } = useT();

  if (row.kind === "header") {
    return (
      <div data-index={index} ref={measureElement} style={style}>
        <div
          className={cn(
            "flex items-center justify-between px-4 py-1.5 bg-ink/[0.04] border-y border-border",
            index === 0 && "border-t-0",
          )}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            {row.label === "Today"
              ? tr("Today", "اليوم")
              : row.label === "Yesterday"
                ? tr("Yesterday", "أمس")
                : row.label}
          </span>
          <span
            className={cn(
              "text-[11px] font-mono tabular-nums ltr-nums",
              row.net > 0
                ? "text-emerald-400/80"
                : row.net < 0
                  ? "text-rose-400/80"
                  : "text-muted/60",
              privacyMode && "privacy-blur",
            )}
          >
            {row.net > 0 ? "+" : row.net < 0 ? "-" : ""}
            {formatCurrency(row.net, "EGP").replace("EGP ", "")}
          </span>
        </div>
      </div>
    );
  }

  const tx = row.tx;
  const fromAcc = accountMap.get(tx.accountId);
  const toAcc = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;
  const meta = TX_TYPE_META[tx.type];
  const catColor = getCategoryColor(tx, customCategories);
  const Icon = getCategoryIcon(tx.category, tx.type);
  const fromCur = getAccountBalanceCurrency(fromAcc);
  const toCur = getAccountBalanceCurrency(toAcc);
  const hasCrossCredit =
    tx.type === "transfer" &&
    tx.toAmount !== undefined &&
    (tx.toAmount !== tx.amount || fromCur !== toCur);
  const displayCat = translateCategory(tx.category, lang);

  return (
    <div
      data-index={index}
      ref={measureElement}
      style={style}
      data-testid="tx-row"
      className={cn(!row.isLastInGroup && "border-b border-border")}
    >
      <SwipeableRow
        isRtl={isRtl}
        editLabel={tr("Edit", "تعديل")}
        deleteLabel={tr("Delete", "حذف")}
        onEdit={onEditTx ? () => onEditTx(tx) : undefined}
        onDelete={onDeleteTx ? () => onDeleteTx(tx) : undefined}
      >
        <button
          onClick={() => onSelectTx(tx)}
          className="w-full flex items-center gap-3 px-3 sm:px-4 py-2.5 text-start hover:bg-ink/[0.06] focus-visible:bg-ink/[0.06] focus:outline-none transition-colors group"
          aria-label={tr(
            `View details for ${tx.note || tx.category}`,
            `عرض تفاصيل ${tx.note || displayCat}`,
          )}
        >
          <div
            className="w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center"
            style={{
              backgroundColor: `${catColor}1f`,
              color: catColor,
            }}
          >
            <Icon size={18} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-[13px] font-semibold text-ink truncate">{tx.note || displayCat}</p>
              {tx.isRecurring && <Repeat size={11} className="text-blue-400 flex-shrink-0" />}
            </div>
            <p className="text-[11px] text-muted truncate">
              <span style={{ color: catColor }} className="opacity-90">
                {displayCat}
              </span>
              <span className="mx-1 text-muted/60">•</span>
              {fromAcc?.name ?? tr("Account", "حساب")}
              {toAcc && (
                <span className="text-sky-400">
                  {" "}
                  {isRtl ? "←" : "→"} {toAcc.name}
                </span>
              )}
              {sortField !== "date" && (
                <>
                  <span className="mx-1 text-muted/60">•</span>
                  {formatDayLabel(tx.date)}
                </>
              )}
              {tx.tags && tx.tags.length > 0 && (
                <span className="inline-flex items-center gap-1 ms-1.5">
                  {tx.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="px-1.5 py-0.2 rounded bg-accent/10 text-accent text-[10px] font-medium"
                    >
                      #{tag}
                    </span>
                  ))}
                </span>
              )}
            </p>
          </div>

          <div className="text-end flex-shrink-0">
            <MoneyValue
              amount={tx.amount}
              currency={fromCur}
              sign={meta.sign === "+" ? "+" : meta.sign === "-" ? "-" : "none"}
              size="sm"
              privacyMode={privacyMode}
              className={cn("font-bold", meta.text)}
            />
            {hasCrossCredit && tx.toAmount !== undefined && (
              <p
                className={cn(
                  "text-[11px] text-sky-300/80 ltr-nums whitespace-nowrap mt-0.5",
                  privacyMode && "privacy-blur",
                )}
              >
                → {formatCurrency(tx.toAmount, toCur)}
              </p>
            )}
          </div>
          <ChevronRight
            size={14}
            className={cn(
              "text-muted/60 group-hover:text-muted transition-all flex-shrink-0 hidden sm:block",
              isRtl ? "rotate-180 group-hover:-translate-x-0.5" : "group-hover:translate-x-0.5",
            )}
          />
        </button>
      </SwipeableRow>
    </div>
  );
}
