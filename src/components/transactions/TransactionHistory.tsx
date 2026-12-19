import { useState, useMemo, useRef, useLayoutEffect } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  RotateCcw,
  ReceiptText,
  ArrowDownLeft,
  ArrowUpRight,
  Scale,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import {
  tryAmountInBase,
  cn,
  formatDayLabel,
  getAccountBalanceCurrency,
  shareOrDownloadFile,
  todayISO,
} from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type { Transaction } from "../../types";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../types";
import { TransactionDetailModal } from "./TransactionDetailModal";
import { MoneyValue } from "../ui/MoneyValue";
import {
  TransactionFilterBar,
  type SortDir,
  type SortField,
  type TypeFilter,
} from "./TransactionFilterBar";
import {
  VirtualTransactionRow,
  type VirtualRow,
} from "./VirtualTransactionRow";

const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function TransactionHistory() {
  const {
    transactions,
    accounts,
    customCategories,
    exchangeRates,
    recordBackup,
    privacyMode,
  } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      accounts: s.accounts,
      customCategories: s.customCategories,
      exchangeRates: s.exchangeRates,
      recordBackup: s.recordBackup,
      privacyMode: s.privacyMode,
    })),
  );
  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );
  const addToast = useToastStore((s) => s.addToast);
  const { tr } = useT();

  const allCategoryOptions = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set([
          ...EXPENSE_CATEGORIES,
          ...INCOME_CATEGORIES,
          ...customCategories.map((c) => c.name),
        ]),
      ),
      "Transfer",
    ],
    [customCategories],
  );

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [filterAccount, setFilterAccount] = useState("all");
  const [filterType, setFilterType] = useState<TypeFilter>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fallbackScrollRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  const [useFallbackScroll, setUseFallbackScroll] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result = transactions.filter((tx) => {
      if (filterType !== "all" && tx.type !== filterType) return false;
      if (filterCategory !== "All") {
        if (filterCategory === "Transfer" && tx.type !== "transfer")
          return false;
        if (filterCategory !== "Transfer" && tx.category !== filterCategory)
          return false;
      }
      if (
        filterAccount !== "all" &&
        tx.accountId !== filterAccount &&
        tx.toAccountId !== filterAccount
      )
        return false;
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;
      if (q) {
        const acc = accountMap.get(tx.accountId);
        return (
          tx.note.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          !!acc?.name.toLowerCase().includes(q) ||
          String(tx.amount).includes(q)
        );
      }
      return true;
    });

    result.sort((a, b) => {
      let cmp = 0;
      if (sortField === "date")
        cmp =
          (a.date ?? "").localeCompare(b.date ?? "") ||
          (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
      else if (sortField === "amount") cmp = a.amount - b.amount;
      else cmp = (a.category ?? "").localeCompare(b.category ?? "");
      return sortDir === "asc" ? cmp : -cmp;
    });

    return result;
  }, [
    transactions,
    filterType,
    filterCategory,
    filterAccount,
    dateFrom,
    dateTo,
    search,
    sortField,
    sortDir,
    accountMap,
  ]);

  // Summary of the filtered set in base EGP (excludes neutral transfers, IOUs, and reconciliations)
  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.isIou || tx.isReconciliation) continue;
      const baseAmt = tryAmountInBase(
        tx.amount,
        accountMap.get(tx.accountId),
        exchangeRates,
      );
      if (baseAmt === null) continue;
      if (tx.type === "income") income += baseAmt;
      else if (tx.type === "expense") expense += baseAmt;
    }
    return { income, expense, net: income - expense };
  }, [filtered, accountMap, exchangeRates]);

  // Flatten all filtered transactions (grouped by day when sorted by date) for virtualization
  const virtualRows = useMemo<VirtualRow[]>(() => {
    if (filtered.length === 0) return [];
    const rows: VirtualRow[] = [];
    if (sortField !== "date") {
      for (let i = 0; i < filtered.length; i++) {
        const tx = filtered[i];
        rows.push({
          kind: "tx",
          key: `tx:${tx.id}`,
          tx,
          isLastInGroup: i === filtered.length - 1,
        });
      }
      return rows;
    }

    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const list = map.get(tx.date);
      if (list) list.push(tx);
      else map.set(tx.date, [tx]);
    }
    for (const [date, items] of map.entries()) {
      let net = 0;
      for (const t of items) {
        if (t.isIou || t.isReconciliation) continue;
        const baseAmt = tryAmountInBase(
          t.amount,
          accountMap.get(t.accountId),
          exchangeRates,
        );
        if (baseAmt === null) continue;
        if (t.type === "income") net += baseAmt;
        else if (t.type === "expense") net -= baseAmt;
      }
      rows.push({
        kind: "header",
        key: `hdr:${date}`,
        label: formatDayLabel(date),
        net,
      });
      for (let i = 0; i < items.length; i++) {
        const tx = items[i];
        rows.push({
          kind: "tx",
          key: `tx:${tx.id}`,
          tx,
          isLastInGroup: i === items.length - 1,
        });
      }
    }
    return rows;
  }, [filtered, sortField, accountMap, exchangeRates]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const main = el.closest("main");
    if (!main) {
      setUseFallbackScroll(true);
      setScrollMargin(0);
      return;
    }
    setUseFallbackScroll(false);
    const measure = () => {
      if (!listRef.current) return;
      const top =
        listRef.current.getBoundingClientRect().top -
        main.getBoundingClientRect().top +
        main.scrollTop;
      setScrollMargin(Math.max(0, Math.round(top)));
    };
    measure();
    if (typeof ResizeObserver !== "undefined" && el.parentElement) {
      const ro = new ResizeObserver(measure);
      ro.observe(el.parentElement);
      return () => ro.disconnect();
    }
  }, [showFilters, filtered.length]);

  const virtualizer = useVirtualizer({
    count: virtualRows.length,
    getScrollElement: () =>
      listRef.current?.closest("main") ?? fallbackScrollRef.current,
    estimateSize: (index) => (virtualRows[index]?.kind === "header" ? 36 : 64),
    overscan: 8,
    scrollMargin,
    initialRect: { width: 800, height: 600 },
  });

  const activeFilterCount =
    (filterCategory !== "All" ? 1 : 0) +
    (filterAccount !== "all" ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0) +
    (sortField !== "date" || sortDir !== "desc" ? 1 : 0);
  const hasAnyFilter =
    activeFilterCount > 0 || filterType !== "all" || !!search;

  const resetFilters = () => {
    setSearch("");
    setFilterCategory("All");
    setFilterAccount("all");
    setFilterType("all");
    setDateFrom("");
    setDateTo("");
    setSortField("date");
    setSortDir("desc");
  };

  const applyPreset = (preset: "month" | "30d" | "all") => {
    const now = new Date();
    if (preset === "all") {
      setDateFrom("");
      setDateTo("");
    } else if (preset === "month") {
      setDateFrom(toISO(new Date(now.getFullYear(), now.getMonth(), 1)));
      setDateTo(toISO(now));
    } else {
      setDateFrom(toISO(new Date(now.getTime() - 30 * 864e5)));
      setDateTo(toISO(now));
    }
  };

  const handleExportCSV = async () => {
    if (filtered.length === 0) {
      addToast({
        type: "warning",
        message: tr("No transactions to export", "لا توجد معاملات للتصدير"),
      });
      return;
    }
    const headers = [
      "ID",
      "Date",
      "Type",
      "Amount",
      "Currency",
      "Category",
      "Account",
      "ToAccount",
      "ToAmount",
      "Note",
      "IsRecurring",
    ];
    const rows = filtered.map((tx) => {
      const fromAcc = accountMap.get(tx.accountId);
      const toAcc = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;
      return [
        `"${tx.id}"`,
        `"${tx.date}"`,
        `"${tx.type}"`,
        tx.amount,
        `"${getAccountBalanceCurrency(fromAcc)}"`,
        `"${tx.category || ""}"`,
        `"${fromAcc?.name || ""}"`,
        `"${toAcc?.name || ""}"`,
        tx.toAmount ?? "",
        `"${(tx.note || "").replace(/"/g, '""')}"`,
        `"${tx.isRecurring ? "yes" : "no"}"`,
      ].join(",");
    });
    const csvContent = [headers.join(","), ...rows].join("\n");
    const filename = `subwise_transactions_${todayISO()}.csv`;
    const result = await shareOrDownloadFile(
      csvContent,
      filename,
      "text/csv;charset=utf-8;",
    );
    recordBackup();
    addToast({
      type: "success",
      message:
        result === "shared"
          ? tr(
              `Shared ${filtered.length} transactions as CSV`,
              `تمت مشاركة ${filtered.length} معاملة كملف CSV`,
            )
          : tr(
              `Exported ${filtered.length} transactions to CSV`,
              `تم تصدير ${filtered.length} معاملة إلى ملف CSV`,
            ),
    });
  };

  return (
    <div className="space-y-3.5">
      {/* Summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            key: "income",
            label: tr("Income", "الدخل"),
            value: summary.income,
            sign: "+" as const,
            icon: <ArrowDownLeft size={15} />,
            tone: "text-emerald-400 bg-emerald-500/12 border-emerald-500/20",
            valueTone: "text-emerald-400",
          },
          {
            key: "expense",
            label: tr("Expenses", "المصاريف"),
            value: summary.expense,
            sign: "-" as const,
            icon: <ArrowUpRight size={15} />,
            tone: "text-rose-400 bg-rose-500/12 border-rose-500/20",
            valueTone: "text-rose-400",
          },
          {
            key: "net",
            label: tr("Net", "الصافي"),
            value: Math.abs(summary.net),
            sign: (summary.net >= 0 ? "+" : "-") as "+" | "-",
            icon: <Scale size={15} />,
            tone: "text-blue-400 bg-blue-500/12 border-blue-500/20",
            valueTone: summary.net >= 0 ? "text-white" : "text-rose-300",
          },
        ].map((s) => (
          <div
            key={s.key}
            className="glass-card px-4 py-4 flex items-center gap-3 min-w-0"
          >
            <div
              className={cn(
                "w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0",
                s.tone,
              )}
            >
              {s.icon}
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs text-white/55 font-medium">{s.label}</p>
              <MoneyValue
                amount={s.value}
                currency="EGP"
                sign={s.sign}
                size="lg"
                privacyMode={privacyMode}
                className={cn("font-bold", s.valueTone)}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <TransactionFilterBar
        search={search}
        onSearchChange={setSearch}
        filterType={filterType}
        onFilterTypeChange={setFilterType}
        showFilters={showFilters}
        onToggleFilters={() => setShowFilters((v) => !v)}
        activeFilterCount={activeFilterCount}
        hasAnyFilter={hasAnyFilter}
        filterAccount={filterAccount}
        onFilterAccountChange={setFilterAccount}
        filterCategory={filterCategory}
        onFilterCategoryChange={setFilterCategory}
        dateFrom={dateFrom}
        onDateFromChange={setDateFrom}
        dateTo={dateTo}
        onDateToChange={setDateTo}
        sortField={sortField}
        onSortFieldChange={setSortField}
        sortDir={sortDir}
        onToggleSortDir={() =>
          setSortDir((d) => (d === "asc" ? "desc" : "asc"))
        }
        accounts={accounts}
        allCategoryOptions={allCategoryOptions}
        onApplyPreset={applyPreset}
        onResetFilters={resetFilters}
        onExportCSV={handleExportCSV}
      />

      {/* Ledger */}
      {filtered.length === 0 ? (
        <div className="glass-card text-center py-14 px-6">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-white/[0.05] flex items-center justify-center mb-3">
            <ReceiptText size={22} className="text-white/30" />
          </div>
          <h3 className="text-sm font-semibold text-white">
            {tr("No transactions found", "لا توجد معاملات")}
          </h3>
          <p className="text-white/40 text-xs mt-1 mb-4 max-w-sm mx-auto">
            {transactions.length === 0
              ? tr(
                  "Add your first transaction with the + button.",
                  "أضف أول معاملة باستخدام زر +.",
                )
              : tr(
                  "Nothing matches your current search and filters.",
                  "لا توجد معاملات تطابق البحث أو التصفية الحالية.",
                )}
          </p>
          {hasAnyFilter && (
            <button
              onClick={resetFilters}
              className="px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white border border-white/10 transition-colors inline-flex items-center gap-1.5"
            >
              <RotateCcw size={13} />
              {tr("Reset filters", "إعادة ضبط التصفية")}
            </button>
          )}
        </div>
      ) : (
        <div
          ref={fallbackScrollRef}
          className={cn(
            "glass-card overflow-hidden",
            useFallbackScroll && "max-h-[70vh] overflow-y-auto",
          )}
        >
          <div
            ref={listRef}
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((vItem) => {
              const row = virtualRows[vItem.index];
              if (!row) return null;
              return (
                <VirtualTransactionRow
                  key={row.key}
                  row={row}
                  index={vItem.index}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    transform: `translateY(${vItem.start - virtualizer.options.scrollMargin}px)`,
                  }}
                  measureElement={virtualizer.measureElement}
                  accountMap={accountMap}
                  customCategories={customCategories}
                  sortField={sortField}
                  privacyMode={privacyMode}
                  onSelectTx={setSelectedTx}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Footer Count */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between text-xs text-white/45 px-1">
          <p className="font-mono ltr-nums">
            {filtered.length === transactions.length
              ? tr(
                  `Showing ${filtered.length} transactions`,
                  `عرض ${filtered.length} معاملة`,
                )
              : tr(
                  `Showing ${filtered.length} of ${transactions.length} transactions`,
                  `عرض ${filtered.length} من ${transactions.length} معاملة`,
                )}
          </p>
        </div>
      )}

      <TransactionDetailModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </div>
  );
}
