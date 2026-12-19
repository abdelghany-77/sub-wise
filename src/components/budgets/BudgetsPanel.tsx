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
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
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

type Tone = "ok" | "warn" | "over";

const TONES: Record<
  Tone,
  { stroke: string; text: string; bar: string; badge: string }
> = {
  ok: {
    stroke: "stroke-emerald-400",
    text: "text-emerald-400",
    bar: "bg-emerald-500",
    badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
  },
  warn: {
    stroke: "stroke-amber-400",
    text: "text-amber-400",
    bar: "bg-amber-500",
    badge: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  },
  over: {
    stroke: "stroke-rose-400",
    text: "text-rose-400",
    bar: "bg-rose-500",
    badge: "bg-rose-500/15 text-rose-400 border-rose-500/25",
  },
};

const getTone = (pct: number): Tone =>
  pct >= 100 ? "over" : pct >= 80 ? "warn" : "ok";

const RING_RADIUS = 16;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function BudgetRing({
  pct,
  tone,
  label: ariaLabel,
}: {
  pct: number;
  tone: Tone;
  label: string;
}) {
  const clamped = Math.min(Math.max(pct, 0), 100);
  const label = pct > 999 ? "999+" : `${Math.round(pct)}`;
  return (
    <div
      className="relative w-11 h-11 flex-shrink-0"
      role="img"
      aria-label={ariaLabel}
    >
      <svg viewBox="0 0 40 40" className="w-full h-full -rotate-90">
        <circle
          cx="20"
          cy="20"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="4"
          className="stroke-white/[0.08]"
        />
        <circle
          cx="20"
          cy="20"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - clamped / 100)}
          className={cn("transition-all duration-500", TONES[tone].stroke)}
        />
      </svg>
      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center text-[10px] font-bold font-mono ltr-nums",
          TONES[tone].text,
        )}
      >
        {label}%
      </span>
    </div>
  );
}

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
            {rows.map(({ budget: b, spent, pct, remaining, missingRate }) => {
              const tone = getTone(pct);
              const isOver = !missingRate && spent > b.limit;
              const customColor = customCategories.find(
                (c) => c.name === b.category,
              )?.color;
              const catColor =
                customColor ?? CATEGORY_COLORS[b.category] ?? "#94a3b8";
              const perDay =
                !missingRate && !isOver && remaining > 0
                  ? remaining / Math.max(1, cycle.remainingDays)
                  : 0;
              const displayCat = translateCategory(b.category, lang);

              return (
                <div
                  key={b.id}
                  className={cn(
                    "glass-card-hover group p-3 rounded-xl flex items-center gap-3",
                    isOver && "!border-rose-500/30",
                  )}
                >
                  <BudgetRing
                    pct={pct}
                    tone={tone}
                    label={tr(
                      `${displayCat} budget, ${Math.round(pct)}% used`,
                      `ميزانية ${displayCat}، مستخدم ${Math.round(pct)}%`,
                    )}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: catColor }}
                      />
                      <p className="text-sm font-semibold text-white truncate">
                        {displayCat}
                      </p>
                      {b.deductFromNetWorth && (
                        <span
                          title={tr(
                            "Auto-deducts from Net Worth",
                            "يُخصم تلقائياً من صافي الثروة",
                          )}
                          className="flex-shrink-0 text-blue-400"
                        >
                          <Coins
                            size={12}
                            aria-label={tr(
                              "Auto-deducts from Net Worth",
                              "يُخصم تلقائياً من صافي الثروة",
                            )}
                          />
                        </span>
                      )}
                    </div>
                    <p
                      className={cn(
                        "text-sm font-bold font-mono mt-0.5 break-words leading-snug",
                        missingRate
                          ? "text-amber-300"
                          : isOver
                            ? "text-rose-400"
                            : "text-white/90",
                        blur,
                      )}
                    >
                      {missingRate ? (
                        tr(`Missing ${b.currency} rate`, `سعر صرف ${b.currency} غير محدد`)
                      ) : isOver ? (
                        <>
                          <span className="ltr-nums">
                            {formatCurrency(-remaining, b.currency)}
                          </span>{" "}
                          {tr("over", "زيادة")}
                        </>
                      ) : (
                        <>
                          <span className="ltr-nums">
                            {formatCurrency(remaining, b.currency)}
                          </span>{" "}
                          {tr("left", "متبقي")}
                        </>
                      )}
                    </p>
                    <p
                      className={cn(
                        "text-[11px] text-white/40 font-mono break-words leading-snug",
                        blur,
                      )}
                    >
                      {missingRate ? (
                        <>
                          {tr("Limit", "الحد")}{" "}
                          <span className="ltr-nums">
                            {formatCurrency(b.limit, b.currency)}
                          </span>{" "}
                          · {tr("Set rate in Accounts", "حدد السعر في الحسابات")}
                        </>
                      ) : (
                        <>
                          <span className="ltr-nums">
                            {formatCurrency(spent, b.currency)} /{" "}
                            {formatCurrency(b.limit, b.currency)}
                          </span>
                          {perDay > 0 && (
                            <>
                              {" · "}
                              <span className="ltr-nums">
                                {formatCurrency(perDay, b.currency)}
                              </span>
                              {tr("/day", "/يوم")}
                            </>
                          )}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center flex-shrink-0 gap-0.5">
                    <button
                      type="button"
                      aria-label={tr(`Edit ${displayCat} budget`, `تعديل ميزانية ${displayCat}`)}
                      onClick={() => openEdit(b)}
                      className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-white/40 sm:text-white/30 hover:text-blue-400 hover:bg-blue-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 sm:group-hover:text-white/50 transition-all"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={tr(`Delete ${displayCat} budget`, `حذف ميزانية ${displayCat}`)}
                      onClick={() => setConfirmDelete(b.id)}
                      className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-white/40 sm:text-white/30 hover:text-rose-400 hover:bg-rose-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 sm:group-hover:text-white/50 transition-all"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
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

          <div className="pt-2 border-t border-white/[0.08]">
            <label className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={form.deductFromNetWorth}
                onChange={(e) =>
                  setForm({ ...form, deductFromNetWorth: e.target.checked })
                }
                className="mt-1 w-4 h-4 rounded border-white/20 bg-white/10 text-blue-500 focus:ring-blue-500/50"
              />
              <div className="flex-1 text-xs">
                <span className="font-semibold text-white block">
                  {tr(
                    "Committed Monthly Spend (Auto-deduct from Net Worth)",
                    "إنفاق شهري ملتزم (خصم تلقائي من صافي الثروة)",
                  )}
                </span>
                <span className="text-white/50 block mt-0.5 leading-relaxed">
                  {tr(
                    "Will this budget be spent each month? Check to automatically subtract this allocation from your Net Worth calculation.",
                    "هل سيتم إنفاق هذه الميزانية شهرياً؟ فعّل الخيار لخصمها تلقائياً من حساب صافي الثروة.",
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
