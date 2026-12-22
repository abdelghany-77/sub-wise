import { useState, useMemo } from "react";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import {
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  Wallet,
  Coins,
  Target,
  Check,
} from "lucide-react";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
import { Progress } from "../ui/Progress";
import {
  tryAmountInBase,
  resolveExchangeRate,
  formatCurrency,
  getFinancialCycle,
  cn,
} from "../../lib/utils";
import { EXPENSE_CATEGORIES, CATEGORY_COLORS } from "../../types";
import type { Budget } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";

const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "SAR", "AED"];

type SortKey = "risk" | "limit" | "name";

export function BudgetsPanel() {
  const {
    budgets,
    transactions,
    accounts,
    customCategories,
    exchangeRates,
    addBudget,
    updateBudget,
    deleteBudget,
    privacyMode,
    settings,
    monthlyBudgetTarget,
    setMonthlyBudgetTarget,
  } = useStore();
  const { t, tr, lang } = useT();
  const sortOptions: { key: SortKey; label: string }[] = [
    { key: "risk", label: tr("Most used", "الأكثر استهلاكاً") },
    { key: "limit", label: tr("Largest", "الأكبر") },
    { key: "name", label: tr("A–Z", "أ–ي") },
  ];
  const [targetInput, setTargetInput] = useState(
    monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "",
  );
  const [targetSaved, setTargetSaved] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortKey>("risk");
  const [form, setForm] = useState({
    category: "",
    limit: "",
    currency: "EGP",
    deductFromNetWorth: false,
  });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});

  const expenseCategoryOptions = useMemo(() => {
    const customNames = customCategories
      .filter((c) => c.type === "expense")
      .map((c) => c.name);
    return Array.from(new Set([...EXPENSE_CATEGORIES, ...customNames]));
  }, [customCategories]);

  const cycle = useMemo(
    () => getFinancialCycle(new Date(), settings.monthStartsOnDay ?? 1),
    [settings.monthStartsOnDay],
  );

  const monthlySpending = useMemo(() => {
    const map: Record<string, number> = {};
    transactions
      .filter(
        (tx) =>
          tx.type === "expense" &&
          !tx.isIou &&
          !tx.isReconciliation &&
          cycle.isDateInCycle(tx.date),
      )
      .forEach((tx) => {
        const acc = accounts.find((a) => a.id === tx.accountId);
        const amt = tryAmountInBase(tx.amount, acc, exchangeRates);
        if (amt !== null) {
          map[tx.category] = (map[tx.category] ?? 0) + amt;
        }
      });
    return map;
  }, [transactions, accounts, exchangeRates, cycle]);

  const rows = useMemo(() => {
    const list = budgets.map((b) => {
      const rate = resolveExchangeRate(b.currency, exchangeRates);
      const spent = rate !== null ? (monthlySpending[b.category] ?? 0) / rate : 0;
      const pct = rate !== null && b.limit > 0 ? (spent / b.limit) * 100 : 0;
      return {
        budget: b,
        spent,
        pct,
        remaining: b.limit - spent,
        missingRate: rate === null,
      };
    });
    return list.sort((a, b) => {
      if (sortBy === "name")
        return a.budget.category.localeCompare(b.budget.category);
      if (sortBy === "limit") return b.budget.limit - a.budget.limit;
      return b.pct - a.pct;
    });
  }, [budgets, monthlySpending, exchangeRates, sortBy]);

  const openAdd = () => {
    setEditingBudget(null);
    setForm({
      category: "",
      limit: "",
      currency: "EGP",
      deductFromNetWorth: false,
    });
    setErrors({});
    setIsOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditingBudget(b);
    setForm({
      category: b.category,
      limit: String(b.limit),
      currency: b.currency,
      deductFromNetWorth: b.deductFromNetWorth ?? false,
    });
    setErrors({});
    setIsOpen(true);
  };

  const handleSubmit = () => {
    const e: Partial<Record<string, string>> = {};
    if (!form.category) e.category = tr("Select a category", "اختر فئة");
    if (!form.limit || isNaN(Number(form.limit)) || Number(form.limit) <= 0)
      e.limit = tr("Enter a valid limit", "أدخل حداً صحيحاً");
    if (
      form.category &&
      budgets.some(
        (b) => b.category === form.category && b.id !== editingBudget?.id,
      )
    ) {
      e.category = tr(
        "Budget for this category already exists",
        "توجد ميزانية لهذه الفئة بالفعل",
      );
    }
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }

    const data = {
      category: form.category,
      limit: Number(form.limit),
      currency: form.currency,
      deductFromNetWorth: form.deductFromNetWorth,
    };

    if (editingBudget) {
      updateBudget(editingBudget.id, data);
    } else {
      addBudget(data);
    }
    setIsOpen(false);
  };

  const primaryCurrency = budgets[0]?.currency ?? "EGP";
  const summaryRows = rows.filter((r) => r.budget.currency === primaryCurrency);
  const hasMixedCurrencies = summaryRows.length !== rows.length;
  const totalBudget = summaryRows.reduce((s, r) => s + r.budget.limit, 0);
  const totalSpent = summaryRows.reduce((s, r) => s + r.spent, 0);
  const totalLeft = totalBudget - totalSpent;
  const totalPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const overBudgetCount = rows.filter((r) => r.spent > r.budget.limit).length;

  const totalDeductedFromNetWorth = summaryRows
    .filter((r) => r.budget.deductFromNetWorth)
    .reduce((s, r) => s + Math.max(0, r.budget.limit - r.spent), 0);

  const blur = privacyMode && "privacy-blur";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted min-w-0 truncate">
          <span className="text-ink font-semibold ltr-nums">
            {cycle.cycleLabel}
          </span>{" "}
          ·{" "}
          {tr(
            `${cycle.remainingDays} ${cycle.remainingDays === 1 ? "day" : "days"} left`,
            `متبقي ${cycle.remainingDays} ${cycle.remainingDays === 1 ? "يوم" : "أيام"}`,
          )}
        </p>
        <Button
          size="sm"
          icon={<Plus size={15} />}
          onClick={openAdd}
          className="flex-shrink-0"
        >
          <span className="hidden xs:inline">{tr("Add Budget", "إضافة ميزانية")}</span>
          <span className="xs:hidden">{tr("Add", "إضافة")}</span>
        </Button>
      </div>

      {/* Overall Monthly Spending Ceiling */}
      <Card padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-accent/10 border border-accent/25 text-accent flex items-center justify-center flex-shrink-0">
            <Target size={15} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">
              {tr("Monthly Spending Ceiling (EGP)", "سقف الإنفاق الشهري (ج.م)")}
            </p>
            <p className="text-xs text-muted truncate">
              {tr(
                "0 = auto from income",
                "0 = تلقائي من الدخل",
              )}
            </p>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = targetInput.trim() === "" ? 0 : Number(targetInput);
            if (Number.isFinite(val) && val >= 0) {
              setMonthlyBudgetTarget(val);
              setTargetSaved(true);
              setTimeout(() => setTargetSaved(false), 1800);
            }
          }}
          className="flex items-center gap-2 flex-shrink-0"
        >
          <input
            type="number"
            dir="ltr"
            min="0"
            step="any"
            placeholder={tr("0 = auto", "0 = تلقائي")}
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            aria-label={tr("Monthly spending ceiling in EGP", "سقف الإنفاق الشهري بالجنيه")}
            className="input-base text-xs py-2 px-3 w-32 font-mono font-bold ltr-nums"
          />
          <Button type="submit" size="sm" variant="secondary">
            {targetSaved ? <Check size={14} className="text-up" /> : tr("Set", "حفظ")}
          </Button>
        </form>
      </Card>

      {budgets.length > 0 && (
        <Card className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="min-w-0">
              <p className="text-xs text-muted">{tr("Total Budget", "إجمالي الميزانية")}</p>
              <p
                className={cn(
                  "text-base sm:text-lg font-bold text-ink tabular-nums ltr-nums mt-0.5 leading-snug",
                  blur,
                )}
              >
                {formatCurrency(totalBudget, primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted">{tr("Spent", "المصروف")}</p>
              <p
                className={cn(
                  "text-base sm:text-lg font-bold text-ink tabular-nums ltr-nums mt-0.5 leading-snug",
                  blur,
                )}
              >
                {formatCurrency(totalSpent, primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted">
                {totalLeft < 0 ? tr("Over by", "تجاوز بمقدار") : tr("Remaining", "المتبقي")}
              </p>
              <p
                className={cn(
                  "text-base sm:text-lg font-bold tabular-nums ltr-nums mt-0.5 leading-snug",
                  totalLeft < 0 ? "text-down" : "text-up",
                  blur,
                )}
              >
                {totalLeft < 0 ? "-" : "+"}
                {formatCurrency(Math.abs(totalLeft), primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted">{tr("Over Budget", "تجاوزت الحد")}</p>
              <p
                className={cn(
                  "text-base sm:text-lg font-bold flex items-center gap-1.5 mt-0.5 leading-snug",
                  overBudgetCount > 0 ? "text-down" : "text-ink",
                )}
              >
                {overBudgetCount > 0 && <AlertTriangle size={14} />}
                <span className="tabular-nums ltr-nums">{overBudgetCount}</span>
                <span className="text-xs font-normal text-muted">
                  {tr(`of ${rows.length}`, `من ${rows.length}`)}
                </span>
              </p>
            </div>
          </div>

          <Progress value={totalPct} />

          {(totalDeductedFromNetWorth > 0 || hasMixedCurrencies) && (
            <div className="flex flex-col gap-1 text-xs text-muted">
              {totalDeductedFromNetWorth > 0 && (
                <p className="flex items-center gap-1.5 text-accent">
                  <Coins size={12} className="flex-shrink-0" />
                  <span>
                    <strong className={cn("tabular-nums ltr-nums", blur || undefined)}>
                      {formatCurrency(
                        totalDeductedFromNetWorth,
                        primaryCurrency,
                      )}
                    </strong>{" "}
                    {tr(
                      "auto-deducted from Net Worth",
                      "يُخصم تلقائياً من صافي الثروة",
                    )}
                  </span>
                </p>
              )}
              {hasMixedCurrencies && (
                <p>
                  {tr(
                    `Totals include ${primaryCurrency} budgets only.`,
                    `الإجماليات تشمل ميزانيات ${primaryCurrency} فقط.`,
                  )}
                </p>
              )}
            </div>
          )}
        </Card>
      )}

      {budgets.length === 0 ? (
        <Card className="text-center py-10">
          <Wallet size={30} className="mx-auto text-muted mb-2" />
          <p className="text-sm font-semibold text-ink">
            {tr("No budgets yet", "لا توجد ميزانيات بعد")}
          </p>
          <p className="text-xs text-muted mt-1 mb-4 max-w-xs mx-auto">
            {tr(
              "Set a limit for a spending category to track how much you have left this cycle.",
              "حدد سقفاً لكل فئة إنفاق لمتابعة المتبقي لك خلال الدورة الحالية.",
            )}
          </p>
          <Button icon={<Plus size={15} />} onClick={openAdd} className="mx-auto">
            {tr("Create your first budget", "أنشئ أول ميزانية")}
          </Button>
        </Card>
      ) : (
        <>
          <div
            className="flex items-center gap-1.5 text-xs flex-wrap"
            role="group"
            aria-label={tr("Sort budgets", "ترتيب الميزانيات")}
          >
            <span className="text-muted me-1">{tr("Sort", "ترتيب")}</span>
            {sortOptions.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={sortBy === o.key}
                onClick={() => setSortBy(o.key)}
                className={sortBy === o.key ? "chip-active" : "chip-idle"}
              >
                {o.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {rows.map(({ budget: b, spent, pct, remaining, missingRate }) => {
              const isDanger = !missingRate && pct > 85;
              const isOver = !missingRate && spent > b.limit;
              const customColor = customCategories.find(
                (c) => c.name === b.category,
              )?.color;
              const catColor =
                customColor ?? CATEGORY_COLORS[b.category] ?? "#60A5FA";
              const displayCat = translateCategory(b.category, lang);

              return (
                <div
                  key={b.id}
                  className={cn(
                    "rounded-card bg-card border p-4 flex flex-col gap-3 transition-colors",
                    isOver ? "border-down/40" : "border-border",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: catColor }}
                      />
                      <p className="text-sm font-semibold text-ink truncate">
                        {displayCat}
                      </p>
                      {b.deductFromNetWorth && (
                        <span
                          title={tr(
                            "Auto-deducts from Net Worth",
                            "يُخصم تلقائياً من صافي الثروة",
                          )}
                          className="flex-shrink-0 text-accent"
                        >
                          <Coins size={12} />
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span
                        className={cn(
                          "text-xs font-bold tabular-nums ltr-nums me-1",
                          isDanger ? "text-down" : "text-muted",
                        )}
                      >
                        {Math.round(pct)}%
                      </span>
                      <button
                        type="button"
                        aria-label={tr(`Edit ${displayCat} budget`, `تعديل ميزانية ${displayCat}`)}
                        onClick={() => openEdit(b)}
                        className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-bg transition-colors"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={tr(`Delete ${displayCat} budget`, `حذف ميزانية ${displayCat}`)}
                        onClick={() => setConfirmDelete(b.id)}
                        className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-muted hover:text-down hover:bg-bg transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <p className={cn("text-sm tabular-nums ltr-nums", blur)}>
                      <span className="font-bold text-ink">
                        {formatCurrency(spent, b.currency)}
                      </span>
                      <span className="text-xs text-muted">
                        {" / "}
                        {formatCurrency(b.limit, b.currency)}
                      </span>
                    </p>
                    <p
                      className={cn(
                        "text-xs font-semibold tabular-nums ltr-nums",
                        missingRate
                          ? "text-down"
                          : isOver
                            ? "text-down"
                            : "text-up",
                        blur,
                      )}
                    >
                      {missingRate
                        ? tr(`Missing ${b.currency} rate`, `سعر ${b.currency} غير محدد`)
                        : isOver
                          ? `-${formatCurrency(-remaining, b.currency)} ${tr("over", "زيادة")}`
                          : `+${formatCurrency(remaining, b.currency)} ${tr("left", "متبقي")}`}
                    </p>
                  </div>

                  <Progress value={pct} />
                </div>
              );
            })}
          </div>
        </>
      )}

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={
          editingBudget
            ? tr("Edit Budget", "تعديل الميزانية")
            : tr("New Budget", "ميزانية جديدة")
        }
        size="sm"
        footer={
          <div className="flex gap-3">
            <Button
              variant="ghost"
              onClick={() => setIsOpen(false)}
              className="flex-1"
            >
              {t("common.cancel")}
            </Button>
            <Button onClick={handleSubmit} className="flex-1">
              {editingBudget
                ? tr("Save Budget", "حفظ الميزانية")
                : tr("Add Budget", "إضافة الميزانية")}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label={tr("Category", "الفئة")}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            options={[
              { value: "", label: tr("— Select category —", "— اختر فئة —") },
              ...expenseCategoryOptions.map((c) => ({
                value: c,
                label: translateCategory(c, lang),
              })),
            ]}
            error={errors.category}
          />
          <Input
            label={tr("Monthly Limit", "الحد الشهري")}
            type="number"
            dir="ltr"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="0.00"
            value={form.limit}
            onChange={(e) => setForm({ ...form, limit: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSubmit();
            }}
            error={errors.limit}
          />
          <Select
            label={tr("Currency", "العملة")}
            value={form.currency}
            onChange={(e) => setForm({ ...form, currency: e.target.value })}
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          />

          <div className="pt-2 border-t border-border">
            <label className="flex items-start gap-3 p-3 rounded-xl bg-bg border border-border cursor-pointer transition-colors hover:border-muted/40">
              <input
                type="checkbox"
                checked={form.deductFromNetWorth}
                onChange={(e) =>
                  setForm({ ...form, deductFromNetWorth: e.target.checked })
                }
                className="mt-0.5 w-4 h-4 rounded border-border bg-card text-accent focus:ring-accent/50"
              />
              <div className="flex-1 text-xs">
                <span className="font-semibold text-ink block">
                  {tr(
                    "Auto-deduct from Net Worth",
                    "خصم تلقائي من صافي الثروة",
                  )}
                </span>
                <span className="text-muted block mt-0.5 leading-relaxed">
                  {tr(
                    "Subtract remaining committed spend from Net Worth.",
                    "خصم المبلغ المتبقي المخصص تلقائياً من صافي الثروة.",
                  )}
                </span>
              </div>
            </label>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteBudget(confirmDelete);
        }}
        title={tr("Delete Budget?", "حذف الميزانية؟")}
        message={tr(
          "This will remove the spending limit for this category.",
          "سيؤدي هذا إلى إزالة حد الإنفاق لهذه الفئة.",
        )}
      />
    </div>
  );
}
