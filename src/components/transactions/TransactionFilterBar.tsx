import { Search, SlidersHorizontal, Download, RotateCcw, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { translateCategory, useT } from "../../lib/i18n";
import type { Account } from "../../types";

export type SortField = "date" | "amount" | "category";
export type SortDir = "asc" | "desc";
export type TypeFilter = "all" | "income" | "expense" | "transfer";

interface TransactionFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  filterType: TypeFilter;
  onFilterTypeChange: (val: TypeFilter) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  hasAnyFilter: boolean;
  filterAccount: string;
  onFilterAccountChange: (val: string) => void;
  filterCategory: string;
  onFilterCategoryChange: (val: string) => void;
  dateFrom: string;
  onDateFromChange: (val: string) => void;
  dateTo: string;
  onDateToChange: (val: string) => void;
  sortField: SortField;
  onSortFieldChange: (val: SortField) => void;
  sortDir: SortDir;
  onToggleSortDir: () => void;
  accounts: Account[];
  allCategoryOptions: string[];
  filterTag: string;
  onFilterTagChange: (val: string) => void;
  availableTags: string[];
  onApplyPreset: (preset: "month" | "30d" | "all") => void;
  onResetFilters: () => void;
  onExportCSV: () => void;
}

export function TransactionFilterBar({
  search,
  onSearchChange,
  filterType,
  onFilterTypeChange,
  showFilters,
  onToggleFilters,
  activeFilterCount,
  hasAnyFilter,
  filterAccount,
  onFilterAccountChange,
  filterCategory,
  onFilterCategoryChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  sortField,
  onSortFieldChange,
  sortDir,
  onToggleSortDir,
  accounts,
  allCategoryOptions,
  filterTag,
  onFilterTagChange,
  availableTags,
  onApplyPreset,
  onResetFilters,
  onExportCSV,
}: TransactionFilterBarProps) {
  const { tr, lang } = useT();

  const typeTabs: { id: TypeFilter; label: string }[] = [
    { id: "all", label: tr("All", "الكل") },
    { id: "income", label: tr("Income", "الدخل") },
    { id: "expense", label: tr("Expenses", "المصاريف") },
    { id: "transfer", label: tr("Transfers", "التحويلات") },
  ];

  return (
    <div className="glass-card p-2.5 sm:p-3 space-y-2.5">
      <div className="flex flex-col lg:flex-row gap-2.5 lg:items-center">
        <div className="relative flex-1">
          <Search
            size={15}
            className="absolute start-3.5 top-1/2 -translate-y-1/2 text-muted/60 pointer-events-none"
          />
          <input
            className="input-base ps-10 pe-9 text-sm py-2"
            placeholder={tr(
              "Search note, category, account or amount…",
              "ابحث في الملاحظة أو الفئة أو الحساب أو المبلغ…",
            )}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label={tr("Search transactions", "البحث في المعاملات")}
          />
          {search && (
            <button
              onClick={() => onSearchChange("")}
              aria-label={tr("Clear search", "مسح البحث")}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted hover:text-ink hover:bg-ink/[0.06]"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
          <div className="grid grid-cols-4 sm:flex bg-surface border border-border rounded-xl p-1 gap-1 min-w-0">
            {typeTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onFilterTypeChange(t.id)}
                className={cn(
                  "min-h-[36px] px-1.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors truncate",
                  filterType === t.id
                    ? "bg-accent text-on-accent"
                    : "text-muted hover:text-ink hover:bg-card/60",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={onToggleFilters}
              aria-expanded={showFilters}
              className={cn(
                "flex-1 sm:flex-none min-h-[42px] flex items-center justify-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold border transition-colors",
                showFilters || activeFilterCount > 0
                  ? "bg-accent/12 border-accent/40 text-accent"
                  : "bg-surface border-border text-muted hover:text-ink hover:border-border-strong",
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
              onClick={onExportCSV}
              title={tr("Export filtered transactions to CSV", "تصدير المعاملات المصفاة كملف CSV")}
              aria-label={tr("Export CSV", "تصدير CSV")}
              className="flex-1 sm:flex-none min-h-[42px] flex items-center justify-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold bg-surface border border-border text-muted hover:text-ink hover:border-border-strong transition-colors"
            >
              <Download size={14} />
              <span>CSV</span>
            </button>
          </div>
        </div>
      </div>

      {showFilters && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2.5 border-t border-border animate-fade-in">
          <label className="space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-muted">
              {tr("Account", "الحساب")}
            </span>
            <select
              className="input-base text-xs py-2 [&>option]:bg-card [&>option]:text-ink"
              value={filterAccount}
              onChange={(e) => onFilterAccountChange(e.target.value)}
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
            <span className="text-[10px] uppercase tracking-wider text-muted">
              {tr("Category", "الفئة")}
            </span>
            <select
              className="input-base text-xs py-2 [&>option]:bg-card [&>option]:text-ink"
              value={filterCategory}
              onChange={(e) => onFilterCategoryChange(e.target.value)}
            >
              {allCategoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c === "All" ? tr("All categories", "كل الفئات") : translateCategory(c, lang)}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-muted">
              {tr("Date range", "الفترة الزمنية")}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                className="input-base text-xs py-2 px-2"
                value={dateFrom}
                onChange={(e) => onDateFromChange(e.target.value)}
                aria-label={tr("From date", "من تاريخ")}
              />
              <span className="text-muted/60 text-xs">–</span>
              <input
                type="date"
                className="input-base text-xs py-2 px-2"
                value={dateTo}
                onChange={(e) => onDateToChange(e.target.value)}
                aria-label={tr("To date", "إلى تاريخ")}
              />
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-muted">
              {tr("Sort by", "ترتيب حسب")}
            </span>
            <div className="flex items-center gap-1.5">
              <select
                className="input-base text-xs py-2 [&>option]:bg-card [&>option]:text-ink"
                value={sortField}
                onChange={(e) => onSortFieldChange(e.target.value as SortField)}
                aria-label={tr("Sort transactions by", "ترتيب المعاملات حسب")}
              >
                <option value="date">{tr("Date", "التاريخ")}</option>
                <option value="amount">{tr("Amount", "المبلغ")}</option>
                <option value="category">{tr("Category", "الفئة")}</option>
              </select>
              <button
                onClick={onToggleSortDir}
                className="px-3 py-2 min-h-[44px] rounded-xl text-muted hover:text-ink bg-surface hover:bg-card-elevated border border-border text-xs font-medium whitespace-nowrap transition-colors"
                aria-label={
                  sortDir === "asc"
                    ? tr("Sort ascending", "ترتيب تصاعدي")
                    : tr("Sort descending", "ترتيب تنازلي")
                }
              >
                {sortDir === "asc" ? tr("↑ Asc", "↑ تصاعدي") : tr("↓ Desc", "↓ تنازلي")}
              </button>
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-2">
            {availableTags.length > 0 && (
              <select
                className="input-base text-xs py-1.5 min-h-[34px] w-auto [&>option]:bg-card [&>option]:text-ink"
                value={filterTag}
                onChange={(e) => onFilterTagChange(e.target.value)}
                aria-label={tr("Filter by tag", "تصفية حسب الوسم")}
              >
                <option value="all">{tr("All tags", "كل الوسوم")}</option>
                {availableTags.map((tag) => (
                  <option key={tag} value={tag}>
                    #{tag}
                  </option>
                ))}
              </select>
            )}
            <span className="text-[10px] uppercase tracking-wider text-muted me-1">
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
                onClick={() => onApplyPreset(id)}
                className="chip-idle min-h-[30px] text-[11px]"
              >
                {label}
              </button>
            ))}
            {hasAnyFilter && (
              <button
                onClick={onResetFilters}
                className="ms-auto inline-flex items-center gap-1 text-[11px] font-semibold text-down hover:opacity-80 transition-opacity"
              >
                <RotateCcw size={12} />
                {tr("Reset all", "إعادة ضبط")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
