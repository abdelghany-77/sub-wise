import { useState, useMemo, useEffect } from "react";
import {
  Search,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  RotateCcw,
  ReceiptText,
  Repeat,
  ArrowDownLeft,
  ArrowUpRight,
  Scale,
  X,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import {
  tryAmountInBase,
  cn,
  formatCurrency,
  formatDayLabel,
  getAccountBalanceCurrency,
  shareOrDownloadFile,
  todayISO,
} from "../../lib/utils";
import { translateCategory, useT } from "../../lib/i18n";
import type { Transaction } from "../../types";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../types";
import { TransactionDetailModal } from "./TransactionDetailModal";
import { MoneyValue } from "../ui/MoneyValue";
import {
  TX_TYPE_META,
  getCategoryColor,
  getCategoryIcon,
} from "./transactionMeta";

type SortField = "date" | "amount" | "category";
type SortDir = "asc" | "desc";
type TypeFilter = "all" | "income" | "expense" | "transfer";

const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function TransactionHistory() {
  const {
    transactions,
    accounts,
    customCategories,
    exchangeRates,
    getAccountById,
    recordBackup,
    privacyMode,
  } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      accounts: s.accounts,
      customCategories: s.customCategories,
      exchangeRates: s.exchangeRates,
      getAccountById: s.getAccountById,
      recordBackup: s.recordBackup,
      privacyMode: s.privacyMode,
    })),
  );
  const addToast = useToastStore((s) => s.addToast);
  const { tr, lang, isRtl } = useT();

  const typeTabs: { id: TypeFilter; label: string }[] = [
    { id: "all", label: tr("All", "الكل") },
    { id: "income", label: tr("Income", "الدخل") },
    { id: "expense", label: tr("Expenses", "المصاريف") },
    { id: "transfer", label: tr("Transfers", "التحويلات") },
  ];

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
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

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
        const acc = getAccountById(tx.accountId);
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
    getAccountById,
  ]);

  // Summary of the filtered set in base EGP (excludes neutral transfers, IOUs, and reconciliations)
  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.isIou || tx.isReconciliation) continue;
      const baseAmt = tryAmountInBase(
        tx.amount,
        getAccountById(tx.accountId),
        exchangeRates,
      );
      if (baseAmt === null) continue;
      if (tx.type === "income") income += baseAmt;
      else if (tx.type === "expense") expense += baseAmt;
    }
    return { income, expense, net: income - expense };
  }, [filtered, getAccountById, exchangeRates]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safeCurrentPage, pageSize]);

  // Group the visible page by day when sorted by date
  const groups = useMemo(() => {
    if (sortField !== "date") {
      return [{ key: "all", label: "", items: paginated, net: 0 }];
    }
    const map = new Map<string, Transaction[]>();
    for (const tx of paginated) {
      const list = map.get(tx.date) ?? [];
      list.push(tx);
      map.set(tx.date, list);
    }
    return Array.from(map.entries()).map(([date, items]) => ({
      key: date,
      label: formatDayLabel(date),
      items,
      net: items.reduce((s, t) => {
        if (t.isIou || t.isReconciliation) return s;
        const baseAmt = tryAmountInBase(
          t.amount,
          getAccountById(t.accountId),
          exchangeRates,
        );
        if (baseAmt === null) return s;
        return t.type === "income"
          ? s + baseAmt
          : t.type === "expense"
            ? s - baseAmt
            : s;
      }, 0),
    }));
  }, [paginated, sortField, getAccountById, exchangeRates]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    filterType,
    filterCategory,
    filterAccount,
    search,
    dateFrom,
    dateTo,
    sortField,
    sortDir,
    pageSize,
  ]);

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
      const fromAcc = getAccountById(tx.accountId);
      const toAcc = tx.toAccountId ? getAccountById(tx.toAccountId) : undefined;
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

  const startResult =
    filtered.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endResult = Math.min(safeCurrentPage * pageSize, filtered.length);

  const pagerBtn =
    "flex items-center justify-center w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white/60 hover:text-white hover:bg-white/[0.09] transition-all disabled:opacity-20 disabled:pointer-events-none";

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
              <p className="text-xs text-white/55 font-medium">
                {s.label}
              </p>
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
      <div className="glass-card p-2.5 sm:p-3 space-y-2.5">
        <div className="flex flex-col lg:flex-row gap-2.5 lg:items-center">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute start-3.5 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none"
            />
            <input
              className="input-base ps-10 pe-9 text-sm py-2"
              placeholder={tr(
                "Search note, category, account or amount…",
                "ابحث في الملاحظة أو الفئة أو الحساب أو المبلغ…",
              )}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={tr("Search transactions", "البحث في المعاملات")}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                aria-label={tr("Clear search", "مسح البحث")}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-white/40 hover:text-white hover:bg-white/10"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
            <div className="grid grid-cols-4 sm:flex bg-bg border border-border rounded-xl p-1 gap-1 min-w-0">
              {typeTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilterType(t.id)}
                  className={cn(
                    "min-h-[38px] px-1.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors truncate",
                    filterType === t.id
                      ? "bg-accent text-on-accent"
                      : "text-muted hover:text-ink",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                aria-expanded={showFilters}
                className={cn(
                  "flex-1 sm:flex-none min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold border transition-colors",
                  showFilters || activeFilterCount > 0
                    ? "bg-accent/15 border-accent text-accent"
                    : "bg-bg border-border text-muted hover:text-ink hover:border-accent/50",
                )}
              >
                <SlidersHorizontal size={14} />
                <span>{tr("Filters", "تصفية")}</span>
                {activeFilterCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-on-accent text-[10px] font-bold flex items-center justify-center ltr-nums">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleExportCSV}
                title={tr("Export filtered transactions to CSV", "تصدير المعاملات المصفاة كملف CSV")}
                aria-label={tr("Export CSV", "تصدير CSV")}
                className="flex-1 sm:flex-none min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold bg-bg border border-border text-muted hover:text-ink hover:border-accent/50 transition-colors"
              >
                <Download size={14} />
                <span>CSV</span>
              </button>
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2.5 border-t border-white/[0.06] animate-fade-in">
            <label className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-white/40">
                {tr("Account", "الحساب")}
              </span>
              <select
                className="input-base text-xs py-2 [&>option]:bg-[#111827]"
                value={filterAccount}
                onChange={(e) => setFilterAccount(e.target.value)}
              >
                <option value="all">{tr("All accounts", "كل الحسابات")}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-white/40">
                {tr("Category", "الفئة")}
              </span>
              <select
                className="input-base text-xs py-2 [&>option]:bg-[#111827]"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
              >
                {allCategoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c === "All"
                      ? tr("All categories", "كل الفئات")
                      : translateCategory(c, lang)}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-white/40">
                {tr("Date range", "الفترة الزمنية")}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  className="input-base text-xs py-2 px-2"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  aria-label={tr("From date", "من تاريخ")}
                />
                <span className="text-white/30 text-xs">–</span>
                <input
                  type="date"
                  className="input-base text-xs py-2 px-2"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  aria-label={tr("To date", "إلى تاريخ")}
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-white/40">
                {tr("Sort by", "ترتيب حسب")}
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  className="input-base text-xs py-2 [&>option]:bg-[#111827]"
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as SortField)}
                  aria-label={tr("Sort transactions by", "ترتيب المعاملات حسب")}
                >
                  <option value="date">{tr("Date", "التاريخ")}</option>
                  <option value="amount">{tr("Amount", "المبلغ")}</option>
                  <option value="category">{tr("Category", "الفئة")}</option>
                </select>
                <button
                  onClick={() =>
                    setSortDir((d) => (d === "asc" ? "desc" : "asc"))
                  }
                  className="px-3 py-2 rounded-xl text-white/70 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium whitespace-nowrap"
                  aria-label={
                    sortDir === "asc"
                      ? tr("Sort ascending", "ترتيب تصاعدي")
                      : tr("Sort descending", "ترتيب تنازلي")
                  }
                >
                  {sortDir === "asc"
                    ? tr("↑ Asc", "↑ تصاعدي")
                    : tr("↓ Desc", "↓ تنازلي")}
                </button>
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider text-white/40 me-1">
                {tr("Quick range", "نطاق سريع")}
              </span>
              {(
                [
                  ["month", tr("This month", "هذا الشهر")],
                  ["30d", tr("Last 30 days", "آخر 30 يوم")],
                  ["all", tr("All time", "الكل")],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => applyPreset(id)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-white/70 hover:text-white transition-colors"
                >
                  {label}
                </button>
              ))}
              {hasAnyFilter && (
                <button
                  onClick={resetFilters}
                  className="ms-auto inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300 hover:text-rose-200"
                >
                  <RotateCcw size={12} />
                  {tr("Reset all", "إعادة ضبط")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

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
        <div className="glass-card overflow-hidden">
          {groups.map((group) => (
            <section key={group.key}>
              {group.label && (
                <div className="flex items-center justify-between px-4 py-1.5 bg-white/[0.025] border-y border-white/[0.04] first:border-t-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    {group.label === "Today"
                      ? tr("Today", "اليوم")
                      : group.label === "Yesterday"
                        ? tr("Yesterday", "أمس")
                        : group.label}
                  </span>
                  <span
                    className={cn(
                      "text-[11px] font-mono tabular-nums ltr-nums",
                      group.net > 0
                        ? "text-emerald-400/80"
                        : group.net < 0
                          ? "text-rose-400/80"
                          : "text-white/30",
                      privacyMode && "privacy-blur",
                    )}
                  >
                    {group.net > 0 ? "+" : group.net < 0 ? "-" : ""}
                    {formatCurrency(group.net, "EGP").replace("EGP ", "")}
                  </span>
                </div>
              )}

              <ul className="divide-y divide-white/[0.04]">
                {group.items.map((tx) => {
                  const fromAcc = getAccountById(tx.accountId);
                  const toAcc = tx.toAccountId
                    ? getAccountById(tx.toAccountId)
                    : undefined;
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
                    <li key={tx.id}>
                      <button
                        onClick={() => setSelectedTx(tx)}
                        className="w-full flex items-center gap-3 px-3 sm:px-4 py-2.5 text-start hover:bg-white/[0.035] focus-visible:bg-white/[0.05] focus:outline-none transition-colors group"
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
                            <p className="text-[13px] font-semibold text-white truncate">
                              {tx.note || displayCat}
                            </p>
                            {tx.isRecurring && (
                              <Repeat
                                size={11}
                                className="text-blue-400 flex-shrink-0"
                              />
                            )}
                          </div>
                          <p className="text-[11px] text-white/40 truncate">
                            <span
                              style={{ color: catColor }}
                              className="opacity-90"
                            >
                              {displayCat}
                            </span>
                            <span className="mx-1 text-white/20">•</span>
                            {fromAcc?.name ?? tr("Account", "حساب")}
                            {toAcc && (
                              <span className="text-sky-400">
                                {" "}
                                {isRtl ? "←" : "→"} {toAcc.name}
                              </span>
                            )}
                            {sortField !== "date" && (
                              <>
                                <span className="mx-1 text-white/20">•</span>
                                {formatDayLabel(tx.date)}
                              </>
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
                            "text-white/15 group-hover:text-white/50 transition-all flex-shrink-0 hidden sm:block",
                            isRtl
                              ? "rotate-180 group-hover:-translate-x-0.5"
                              : "group-hover:translate-x-0.5",
                          )}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 text-xs text-white/45">
            <p className="font-mono ltr-nums">
              <span className="text-white font-medium">
                {startResult}–{endResult}
              </span>{" "}
              {tr("of", "من")}{" "}
              <span className="text-white font-medium">{filtered.length}</span>
            </p>
            <label className="flex items-center gap-1.5">
              <span>{tr("Per page", "لكل صفحة")}</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="bg-[#111827] border border-white/[0.08] rounded-lg px-2 py-1 text-xs text-white font-mono focus:outline-none focus:ring-1 focus:ring-blue-500/50"
                aria-label={tr("Items per page", "عدد العناصر في الصفحة")}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={40}>40</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage(1)}
              disabled={safeCurrentPage === 1}
              className={pagerBtn}
              aria-label={tr("First page", "الصفحة الأولى")}
            >
              <ChevronsLeft size={15} className={cn(isRtl && "rotate-180")} />
            </button>
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safeCurrentPage === 1}
              className={pagerBtn}
              aria-label={tr("Previous page", "الصفحة السابقة")}
            >
              <ChevronLeft size={15} className={cn(isRtl && "rotate-180")} />
            </button>
            <div className="px-3 h-8 flex items-center rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs font-mono text-white/80 min-w-[72px] justify-center ltr-nums">
              <span className="text-white font-semibold">
                {safeCurrentPage}
              </span>
              <span className="text-white/30 mx-1">/</span>
              <span>{totalPages}</span>
            </div>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safeCurrentPage === totalPages}
              className={pagerBtn}
              aria-label={tr("Next page", "الصفحة التالية")}
            >
              <ChevronRight size={15} className={cn(isRtl && "rotate-180")} />
            </button>
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={safeCurrentPage === totalPages}
              className={pagerBtn}
              aria-label={tr("Last page", "الصفحة الأخيرة")}
            >
              <ChevronsRight size={15} className={cn(isRtl && "rotate-180")} />
            </button>
          </div>
        </div>
      )}

      <TransactionDetailModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </div>
  );
}
