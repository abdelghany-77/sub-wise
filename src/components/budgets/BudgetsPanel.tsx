import { useState, useMemo } from "react";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Plus, AlertTriangle, Wallet, Coins, Target, Check } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import {
  tryAmountInBase,
  resolveExchangeRate,
  formatCurrency,
  getFinancialCycle,
  cn,
} from "../../lib/utils";
import { EXPENSE_CATEGORIES } from "../../types";
import type { Budget } from "../../types";
import { useT } from "../../lib/i18n";
import {
  TONES,
  getTone,
  type BudgetFormState,
  type SortKey,
} from "./budgetUtils";
import { BudgetCard } from "./BudgetCard";
import { BudgetFormModal } from "./BudgetFormModal";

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
  } = useStore(
    useShallow((s) => ({
      budgets: s.budgets,
      transactions: s.transactions,
      accounts: s.accounts,
      customCategories: s.customCategories,
      exchangeRates: s.exchangeRates,
      addBudget: s.addBudget,
      updateBudget: s.updateBudget,
      deleteBudget: s.deleteBudget,
      privacyMode: s.privacyMode,
      settings: s.settings,
      monthlyBudgetTarget: s.monthlyBudgetTarget,
      setMonthlyBudgetTarget: s.setMonthlyBudgetTarget,
    })),
  );
  const { tr } = useT();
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
  const [form, setForm] = useState<BudgetFormState>({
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
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-white/50 min-w-0 truncate">
          <span className="text-blue-300 font-medium font-mono ltr-nums">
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
          icon={<Plus size={16} />}
          onClick={openAdd}
          className="flex-shrink-0"
        >
          <span className="hidden xs:inline">{tr("Add Budget", "إضافة ميزانية")}</span>
          <span className="xs:hidden">{tr("Add", "إضافة")}</span>
        </Button>
      </div>

      {/* Overall Monthly Spending Target (Safe-to-Spend baseline) */}
      <Card padding="sm" className="!p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center flex-shrink-0">
            <Target size={15} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">
              {tr("Monthly Spending Ceiling (EGP)", "سقف الإنفاق الشهري (ج.م)")}
            </p>
            <p className="text-[11px] text-white/45">
              {tr(
                "Used by Safe-to-Spend daily allowance (0 = auto from income)",
                "يُستخدم لحساب الحد اليومي الآمن للإنفاق (0 = تلقائي من الدخل)",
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
            className="input-base text-xs py-1.5 px-2.5 w-32 font-mono font-bold ltr-nums"
          />
          <Button type="submit" size="sm" variant="ghost" className="border-blue-500/30 text-blue-300">
            {targetSaved ? <Check size={14} className="text-emerald-400" /> : tr("Set", "حفظ")}
          </Button>
        </form>
      </Card>

      {budgets.length > 0 && (
        <Card padding="sm" className="space-y-2.5 !p-3 sm:!p-3.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2.5">
            <div className="min-w-0">
              <p className="text-[11px] text-white/40">{tr("Total Budget", "إجمالي الميزانية")}</p>
              <p
                className={cn(
                  "text-sm sm:text-base font-bold text-white font-mono tabular-nums ltr-nums break-words leading-snug",
                  blur,
                )}
              >
                {formatCurrency(totalBudget, primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-white/40">{tr("Spent", "المصروف")}</p>
              <p
                className={cn(
                  "text-sm sm:text-base font-bold text-white font-mono tabular-nums ltr-nums break-words leading-snug",
                  blur,
                )}
              >
                {formatCurrency(totalSpent, primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-white/40">
                {totalLeft < 0 ? tr("Over by", "تجاوز بمقدار") : tr("Remaining", "المتبقي")}
              </p>
              <p
                className={cn(
                  "text-sm sm:text-base font-bold font-mono tabular-nums ltr-nums break-words leading-snug",
                  totalLeft < 0 ? "text-rose-400" : "text-emerald-400",
                  blur,
                )}
              >
                {formatCurrency(totalLeft, primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-white/40">{tr("Over Budget", "تجاوزت الحد")}</p>
              <p
                className={cn(
                  "text-sm sm:text-base font-bold font-mono flex items-center gap-1.5",
                  overBudgetCount > 0 ? "text-rose-400" : "text-white",
                )}
              >
                {overBudgetCount > 0 && <AlertTriangle size={14} />}
                <span className="ltr-nums">{overBudgetCount}</span>
                <span className="text-[11px] font-normal text-white/30">
                  {tr(`of ${rows.length}`, `من ${rows.length}`)}
                </span>
              </p>
            </div>
          </div>

          <div
            className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden"
            role="progressbar"
            aria-valuenow={Math.round(Math.min(totalPct, 100))}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={tr("Overall budget used", "إجمالي المستهلك من الميزانية")}
          >
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                TONES[getTone(totalPct)].bar,
              )}
              style={{ width: `${Math.min(totalPct, 100)}%` }}
            />
          </div>

          {(totalDeductedFromNetWorth > 0 || hasMixedCurrencies) && (
            <div className="flex flex-col gap-1 text-[11px] text-white/40">
              {totalDeductedFromNetWorth > 0 && (
                <p className="flex items-center gap-1.5 text-blue-300">
                  <Coins size={12} className="text-blue-400 flex-shrink-0" />
                  <span>
                    <strong className={cn("ltr-nums", blur || undefined)}>
                      {formatCurrency(
                        totalDeductedFromNetWorth,
                        primaryCurrency,
                      )}
                    </strong>{" "}
                    {tr(
                      "committed and auto-deducted from Net Worth",
                      "مخصص ويُخصم تلقائياً من صافي الثروة",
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
        <Card className="text-center py-10 sm:py-12">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-500/10 flex items-center justify-center mb-3">
            <Wallet size={22} className="text-blue-400" />
          </div>
          <p className="text-sm font-medium text-white/80">
            {tr("No budgets yet", "لا توجد ميزانيات بعد")}
          </p>
          <p className="text-xs text-white/40 mt-1 mb-4 max-w-xs mx-auto">
            {tr(
              "Set a limit for a spending category to track how much you have left this cycle.",
              "حدد سقفاً لكل فئة إنفاق لمتابعة المتبقي لك خلال الدورة الحالية.",
            )}
          </p>
          <Button icon={<Plus size={16} />} onClick={openAdd}>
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
            <span className="text-white/30 me-1">{tr("Sort", "ترتيب")}</span>
            {sortOptions.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={sortBy === o.key}
                onClick={() => setSortBy(o.key)}
                className={cn(
                  "px-2.5 py-1 rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40",
                  sortBy === o.key
                    ? "bg-blue-500/20 border-blue-500/30 text-blue-300"
                    : "bg-white/[0.03] border-white/[0.08] text-white/50 hover:text-white/80 hover:bg-white/[0.06]",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {rows.map(({ budget, spent, pct, remaining, missingRate }) => (
              <BudgetCard
                key={budget.id}
                budget={budget}
                spent={spent}
                pct={pct}
                remaining={remaining}
                missingRate={missingRate}
                remainingDays={cycle.remainingDays}
                customCategories={customCategories}
                privacyMode={privacyMode}
                onEdit={openEdit}
                onDelete={setConfirmDelete}
              />
            ))}
          </div>
        </>
      )}

      <BudgetFormModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        editingBudget={editingBudget}
        form={form}
        setForm={setForm}
        errors={errors}
        expenseCategoryOptions={expenseCategoryOptions}
        onSubmit={handleSubmit}
      />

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
