import { useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  PiggyBank,
} from "lucide-react";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Input, Select } from "../ui/FormFields";
import {
  formatCurrency,
  formatDate,
  parseLocalDate,
  convertTransferAmount,
  getAccountBalanceCurrency,
  cn,
} from "../../lib/utils";
import { PRESET_COLORS } from "../../types";
import type { SavingsGoal } from "../../types";
import { useT } from "../../lib/i18n";

const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "SAR", "AED"];
const QUICK_AMOUNTS = [100, 500, 1000];
const DAYS_PER_MONTH = 30.44;

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const daysUntil = (dateStr?: string) => {
  if (!dateStr) return null;
  return Math.round(
    (parseLocalDate(dateStr).getTime() - startOfToday().getTime()) / 864e5,
  );
};

function describeDays(
  days: number,
  tr: (en: string, ar: string) => string,
): { text: string; textClass: string } {
  if (days < 0)
    return {
      text: tr(`Overdue ${Math.abs(days)}d`, `متأخر ${Math.abs(days)} يوم`),
      textClass: "text-down",
    };
  if (days === 0)
    return {
      text: tr("Due today", "مستحق اليوم"),
      textClass: "text-down",
    };
  const monthsLeft = Math.round(days / DAYS_PER_MONTH);
  const text =
    days > 90
      ? tr(`${monthsLeft} mo left`, `متبقي ${monthsLeft} شهر`)
      : tr(`${days}d left`, `متبقي ${days} يوم`);
  return {
    text,
    textClass: days <= 30 ? "text-accent" : "text-muted",
  };
}

export function SavingsGoalsPanel() {
  const {
    savingsGoals,
    accounts,
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    contributeSavingsGoal,
    exchangeRates,
    privacyMode,
  } = useStore();
  const { t, tr } = useT();

  const [isOpen, setIsOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [contributeGoalId, setContributeGoalId] = useState<string | null>(null);
  const [contributeAmount, setContributeAmount] = useState("");
  const [contributeError, setContributeError] = useState("");
  const [contributeFrom, setContributeFrom] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    targetAmount: "",
    currency: "EGP",
    deadline: "",
    accountId: "",
    color: PRESET_COLORS[0],
  });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});

  const blur = privacyMode && "privacy-blur";

  const sortedGoals = useMemo(() => {
    const rank = (g: SavingsGoal) => {
      const complete = g.currentAmount >= g.targetAmount;
      if (complete) return 2;
      return g.deadline ? 0 : 1;
    };
    return [...savingsGoals].sort((a, b) => {
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      if (ra === 0) return (a.deadline ?? "").localeCompare(b.deadline ?? "");
      const pa = a.targetAmount > 0 ? a.currentAmount / a.targetAmount : 0;
      const pb = b.targetAmount > 0 ? b.currentAmount / b.targetAmount : 0;
      return pb - pa;
    });
  }, [savingsGoals]);

  const contributeGoal = contributeGoalId
    ? savingsGoals.find((g) => g.id === contributeGoalId)
    : undefined;

  const openAdd = () => {
    setEditingGoal(null);
    setForm({
      name: "",
      targetAmount: "",
      currency: "EGP",
      deadline: "",
      accountId: "",
      color: PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)],
    });
    setErrors({});
    setIsOpen(true);
  };

  const openEdit = (g: SavingsGoal) => {
    setEditingGoal(g);
    setForm({
      name: g.name,
      targetAmount: String(g.targetAmount),
      currency: g.currency,
      deadline: g.deadline ?? "",
      accountId: g.accountId ?? "",
      color: g.color,
    });
    setErrors({});
    setIsOpen(true);
  };

  const openContribute = (g: SavingsGoal) => {
    setContributeGoalId(g.id);
    setContributeAmount("");
    setContributeError("");
  };

  const closeContribute = () => {
    setContributeFrom("");
    setContributeGoalId(null);
    setContributeAmount("");
    setContributeError("");
  };

  const handleSubmit = () => {
    const e: Partial<Record<string, string>> = {};
    if (!form.name.trim()) e.name = tr("Enter a goal name", "أدخل اسم الهدف");
    if (
      !form.targetAmount ||
      isNaN(Number(form.targetAmount)) ||
      Number(form.targetAmount) <= 0
    )
      e.targetAmount = tr("Enter a valid target amount", "أدخل مبلغاً مستهدفاً صحيحاً");

    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }

    const data = {
      name: form.name.trim(),
      targetAmount: Number(form.targetAmount),
      currency: form.currency,
      deadline: form.deadline || undefined,
      accountId: form.accountId || undefined,
      color: form.color,
    };

    if (editingGoal) {
      updateSavingsGoal(editingGoal.id, data);
    } else {
      addSavingsGoal({
        ...data,
        currentAmount: 0,
      });
    }
    setIsOpen(false);
  };

  const handleContribute = () => {
    const amount = Number(contributeAmount);
    if (!contributeGoalId) return;
    if (!contributeAmount || isNaN(amount) || amount <= 0) {
      setContributeError(tr("Enter a valid amount", "أدخل مبلغاً صحيحاً"));
      return;
    }
    const source = contributeFrom
      ? accounts.find((a) => a.id === contributeFrom)
      : undefined;
    if (source && contributeGoal) {
      const sourceCur = getAccountBalanceCurrency(source);
      const requiredFromSource =
        contributeGoal.currency === sourceCur
          ? amount
          : convertTransferAmount(
              amount,
              { currency: contributeGoal.currency },
              { currency: sourceCur },
              exchangeRates,
            );
      if (!Number.isFinite(requiredFromSource)) {
        setContributeError(
          tr(
            `Missing exchange rate between ${contributeGoal.currency} and ${sourceCur}`,
            `لا يوجد سعر صرف بين ${contributeGoal.currency} و${sourceCur}`,
          ),
        );
        return;
      }
      if (requiredFromSource > source.balance) {
        setContributeError(
          tr(
            `Insufficient funds in ${source.name}`,
            `الرصيد غير كافٍ في ${source.name}`,
          ),
        );
        return;
      }
    }
    contributeSavingsGoal(
      contributeGoalId,
      amount,
      contributeFrom || undefined,
    );
    closeContribute();
  };

  const primaryCurrency = savingsGoals[0]?.currency ?? "EGP";
  const summaryGoals = savingsGoals.filter(
    (g) => g.currency === primaryCurrency,
  );
  const hasMixedCurrencies = summaryGoals.length !== savingsGoals.length;
  const totalTarget = summaryGoals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSaved = summaryGoals.reduce((s, g) => s + g.currentAmount, 0);
  const totalPct = totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;
  const completedCount = savingsGoals.filter(
    (g) => g.currentAmount >= g.targetAmount,
  ).length;

  const contributeRemaining = contributeGoal
    ? Math.max(0, contributeGoal.targetAmount - contributeGoal.currentAmount)
    : 0;
  const contributeDays = daysUntil(contributeGoal?.deadline);
  const contributeSuggestion =
    contributeGoal && contributeRemaining > 0 && (contributeDays ?? 0) > 0
      ? Math.ceil(
          contributeRemaining /
            Math.max(1, Math.ceil((contributeDays ?? 0) / DAYS_PER_MONTH)),
        )
      : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted min-w-0 truncate">
          {savingsGoals.length > 0
            ? tr(
                `${completedCount} of ${savingsGoals.length} goals completed`,
                `اكتمل ${completedCount} من ${savingsGoals.length} أهداف`,
              )
            : tr("Set targets and track milestones", "حدد أهدافك وتابع تقدمك")}
        </p>
        <Button
          size="sm"
          icon={<Plus size={15} />}
          onClick={openAdd}
          className="flex-shrink-0"
        >
          <span className="hidden xs:inline">{tr("Add Goal", "إضافة هدف")}</span>
          <span className="xs:hidden">{tr("Add", "إضافة")}</span>
        </Button>
      </div>

      {savingsGoals.length > 0 && (
        <Card className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="min-w-0">
              <p className="text-xs text-muted">{tr("Saved", "المدّخر")}</p>
              <p
                className={cn(
                  "text-base sm:text-lg font-bold text-up tabular-nums ltr-nums mt-0.5 leading-snug",
                  blur,
                )}
              >
                {formatCurrency(totalSaved, primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted">{tr("Target", "المستهدف")}</p>
              <p
                className={cn(
                  "text-base sm:text-lg font-bold text-ink tabular-nums ltr-nums mt-0.5 leading-snug",
                  blur,
                )}
              >
                {formatCurrency(totalTarget, primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0 col-span-2 sm:col-span-1 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-border">
              <p className="text-xs text-muted">{tr("Completed", "المكتمل")}</p>
              <p className="text-base sm:text-lg font-bold text-ink tabular-nums ltr-nums mt-0.5 leading-snug">
                {completedCount}
                <span className="text-muted font-normal text-xs">
                  {" "}
                  / {savingsGoals.length}
                </span>
              </p>
            </div>
          </div>

          <div
            className="h-[6px] rounded-full bg-border overflow-hidden"
            role="progressbar"
            aria-valuenow={Math.round(totalPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={tr("Overall savings progress", "التقدم الإجمالي في الادخار")}
          >
            <div
              className="h-full rounded-full bg-up transition-all duration-300"
              style={{ width: `${totalPct}%` }}
            />
          </div>

          {hasMixedCurrencies && (
            <p className="text-xs text-muted">
              {tr(
                `Totals include ${primaryCurrency} goals only.`,
                `الإجماليات تشمل أهداف ${primaryCurrency} فقط.`,
              )}
            </p>
          )}
        </Card>
      )}

      {savingsGoals.length === 0 ? (
        <Card className="text-center py-10">
          <PiggyBank size={30} className="mx-auto text-muted mb-2" />
          <p className="text-sm font-semibold text-ink">
            {tr("No savings goals yet", "لا توجد أهداف ادخار بعد")}
          </p>
          <p className="text-xs text-muted mt-1 mb-4 max-w-xs mx-auto">
            {tr(
              "Set a target and an optional deadline to track how much to save.",
              "حدد هدفاً وموعداً اختيارياً لمتابعة تقدمك في الادخار.",
            )}
          </p>
          <Button icon={<Plus size={15} />} onClick={openAdd} className="mx-auto">
            {tr("Create your first goal", "أنشئ أول هدف")}
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {sortedGoals.map((g) => {
            const pct =
              g.targetAmount > 0
                ? Math.min(100, (g.currentAmount / g.targetAmount) * 100)
                : 0;
            const isComplete = g.currentAmount >= g.targetAmount;
            const days = daysUntil(g.deadline);
            const remaining = Math.max(0, g.targetAmount - g.currentAmount);
            const linkedAcc = g.accountId
              ? accounts.find((a) => a.id === g.accountId)
              : null;
            const dayInfo =
              !isComplete && days !== null ? describeDays(days, tr) : null;
            const monthlyNeed =
              !isComplete && days !== null && days > 0
                ? remaining / Math.max(1, Math.ceil(days / DAYS_PER_MONTH))
                : null;

            return (
              <div
                key={g.id}
                className={cn(
                  "rounded-card bg-card border p-4 flex flex-col gap-3 transition-colors",
                  isComplete ? "border-up/40" : "border-border",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: g.color }}
                    />
                    <p className="text-sm font-semibold text-ink truncate">
                      {g.name}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    <span
                      className={cn(
                        "text-xs font-bold tabular-nums ltr-nums me-1",
                        isComplete ? "text-up" : "text-muted",
                      )}
                    >
                      {Math.floor(pct)}%
                    </span>
                    <button
                      type="button"
                      aria-label={tr(`Edit ${g.name}`, `تعديل ${g.name}`)}
                      onClick={() => openEdit(g)}
                      className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-bg transition-colors"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={tr(`Delete ${g.name}`, `حذف ${g.name}`)}
                      onClick={() => setConfirmDelete(g.id)}
                      className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-muted hover:text-down hover:bg-bg transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <p className={cn("text-sm tabular-nums ltr-nums", blur)}>
                    <span
                      className={cn(
                        "font-bold text-base",
                        isComplete ? "text-up" : "text-ink",
                      )}
                    >
                      {formatCurrency(g.currentAmount, g.currency)}
                    </span>
                    <span className="text-xs text-muted">
                      {" / "}
                      {formatCurrency(g.targetAmount, g.currency)}
                    </span>
                  </p>
                  {!isComplete && (
                    <span className={cn("text-xs text-muted tabular-nums ltr-nums", blur)}>
                      {formatCurrency(remaining, g.currency)} {tr("left", "متبقي")}
                    </span>
                  )}
                </div>

                <div
                  className="h-[6px] rounded-full bg-border overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(pct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      isComplete ? "bg-up" : "bg-accent",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border">
                  <div className="min-w-0 text-xs truncate">
                    {isComplete ? (
                      <span className="inline-flex items-center gap-1 text-up font-semibold">
                        <Check size={13} /> {tr("Goal reached", "اكتمل الهدف")}
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "font-medium",
                          dayInfo ? dayInfo.textClass : "text-muted",
                        )}
                        title={g.deadline ? formatDate(g.deadline) : undefined}
                      >
                        {dayInfo?.text ?? linkedAcc?.name ?? tr("In progress", "قيد التقدم")}
                        {monthlyNeed !== null && (
                          <span className={cn("text-muted font-normal", blur || undefined)}>
                            {" · "}
                            <span className="tabular-nums ltr-nums">
                              {formatCurrency(monthlyNeed, g.currency)}
                            </span>
                            {tr("/mo", "/شهر")}
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  {!isComplete && (
                    <button
                      type="button"
                      onClick={() => openContribute(g)}
                      aria-label={tr(`Contribute to ${g.name}`, `إضافة مبلغ إلى ${g.name}`)}
                      className="flex-shrink-0 inline-flex items-center gap-1 text-xs font-semibold px-3 min-h-[36px] rounded-xl bg-accent/15 text-accent border border-accent/30 hover:bg-accent/25 transition-colors"
                    >
                      <Plus size={13} /> {tr("Add funds", "إضافة مبلغ")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={
          editingGoal
            ? tr("Edit Savings Goal", "تعديل هدف الادخار")
            : tr("New Savings Goal", "هدف ادخار جديد")
        }
        size="md"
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
              {editingGoal
                ? tr("Save Goal", "حفظ الهدف")
                : tr("Create Goal", "إنشاء الهدف")}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label={tr("Goal Name", "اسم الهدف")}
            placeholder={tr("e.g. Emergency Fund, Vacation", "مثال: صندوق طوارئ، سفر")}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={errors.name}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={tr("Target Amount", "المبلغ المستهدف")}
              type="number"
              dir="ltr"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="0.00"
              value={form.targetAmount}
              onChange={(e) =>
                setForm({ ...form, targetAmount: e.target.value })
              }
              error={errors.targetAmount}
            />
            <Select
              label={tr("Currency", "العملة")}
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              options={CURRENCIES.map((c) => ({ value: c, label: c }))}
            />
            <Input
              label={tr("Deadline (optional)", "الموعد النهائي (اختياري)")}
              type="date"
              dir="ltr"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
            />
            <Select
              label={tr("Linked Account (optional)", "الحساب المرتبط (اختياري)")}
              value={form.accountId}
              onChange={(e) => setForm({ ...form, accountId: e.target.value })}
              options={[
                { value: "", label: tr("— None —", "— بدون —") },
                ...accounts.map((a) => ({
                  value: a.id,
                  label: `${a.name} (${a.currency})`,
                })),
              ]}
            />
          </div>

          <div>
            <label className="label-base" id="goal-color-label">
              {tr("Color", "اللون")}
            </label>
            <div
              className="flex gap-2 flex-wrap"
              role="group"
              aria-labelledby="goal-color-label"
            >
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, color: c })}
                  aria-pressed={form.color === c}
                  className={cn(
                    "w-8 h-8 rounded-lg transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                    form.color === c
                      ? "ring-2 ring-ink ring-offset-2 ring-offset-card scale-105"
                      : "opacity-60 hover:opacity-100",
                  )}
                  style={{ backgroundColor: c }}
                  aria-label={tr(`Select color ${c}`, `اختيار اللون ${c}`)}
                />
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!contributeGoal}
        onClose={closeContribute}
        title={
          contributeGoal
            ? tr(`Add to ${contributeGoal.name}`, `إضافة إلى ${contributeGoal.name}`)
            : tr("Add Funds", "إضافة مبلغ")
        }
        size="sm"
        footer={
          <div className="flex gap-3">
            <Button
              variant="ghost"
              onClick={closeContribute}
              className="flex-1"
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="income"
              onClick={handleContribute}
              className="flex-1"
            >
              {tr("Add Funds", "إضافة المبلغ")}
            </Button>
          </div>
        }
      >
        {contributeGoal && (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              <span className={cn("font-semibold text-ink tabular-nums ltr-nums", blur)}>
                {formatCurrency(contributeRemaining, contributeGoal.currency)}
              </span>{" "}
              {tr("left to reach your target.", "متبقي للوصول إلى هدفك.")}
            </p>
            <Input
              label={tr(
                `Amount (${contributeGoal.currency})`,
                `المبلغ (${contributeGoal.currency})`,
              )}
              type="number"
              dir="ltr"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="0.00"
              value={contributeAmount}
              onChange={(e) => {
                setContributeAmount(e.target.value);
                setContributeError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleContribute();
              }}
              error={contributeError}
              autoFocus
            />
            {contributeGoal.accountId && (
              <label className="block space-y-1">
                <span className="label-base !mb-0">
                  {tr("Move money from", "تحويل المبلغ من")}
                </span>
                <select
                  className="input-base text-sm [&>option]:bg-card [&>option]:text-ink"
                  value={contributeFrom}
                  onChange={(e) => {
                    setContributeFrom(e.target.value);
                    setContributeError("");
                  }}
                >
                  <option value="">
                    {tr(
                      "Just track it (don't move money)",
                      "متابعة فقط (بدون تحويل أموال)",
                    )}
                  </option>
                  {accounts
                    .filter((a) => a.id !== contributeGoal.accountId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
                <span className="text-xs text-muted">
                  {tr(
                    `Creates a transfer into ${accounts.find((a) => a.id === contributeGoal.accountId)?.name ?? "the linked account"}.`,
                    `يُنشئ تحويلاً إلى ${accounts.find((a) => a.id === contributeGoal.accountId)?.name ?? "الحساب المرتبط"}.`,
                  )}
                </span>
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              {contributeSuggestion > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setContributeAmount(String(contributeSuggestion))
                  }
                  className="chip-active"
                >
                  {tr("Monthly need", "الاحتياج الشهري")} ·{" "}
                  <span className="tabular-nums ltr-nums">
                    {contributeSuggestion.toLocaleString("en-US")}
                  </span>
                </button>
              )}
              {QUICK_AMOUNTS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setContributeAmount(String(a))}
                  className="chip-idle tabular-nums ltr-nums"
                >
                  {a.toLocaleString("en-US")}
                </button>
              ))}
              {contributeRemaining > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setContributeAmount(String(contributeRemaining))
                  }
                  className="chip-idle"
                >
                  {tr("Fill remaining", "إكمال المتبقي")}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteSavingsGoal(confirmDelete);
        }}
        title={tr("Delete Savings Goal?", "حذف هدف الادخار؟")}
        message={tr(
          "This will permanently remove this goal and its progress.",
          "سيؤدي هذا إلى حذف هذا الهدف وكل تقدمه نهائياً.",
        )}
      />
    </div>
  );
}
