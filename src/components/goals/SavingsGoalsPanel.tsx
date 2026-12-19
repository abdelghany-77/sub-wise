import { useMemo, useState } from "react";
import { Plus, Target, Banknote, Check, PiggyBank } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import {
  formatCurrency,
  convertTransferAmount,
  getAccountBalanceCurrency,
  cn,
} from "../../lib/utils";
import { PRESET_COLORS } from "../../types";
import type { SavingsGoal } from "../../types";
import { useT } from "../../lib/i18n";
import {
  DAYS_PER_MONTH,
  daysUntil,
  type GoalFormState,
} from "./goalUtils";
import { GoalCard } from "./GoalCard";
import { GoalFormModal } from "./GoalFormModal";
import { GoalContributeModal } from "./GoalContributeModal";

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
  } = useStore(
    useShallow((s) => ({
      savingsGoals: s.savingsGoals,
      accounts: s.accounts,
      addSavingsGoal: s.addSavingsGoal,
      updateSavingsGoal: s.updateSavingsGoal,
      deleteSavingsGoal: s.deleteSavingsGoal,
      contributeSavingsGoal: s.contributeSavingsGoal,
      exchangeRates: s.exchangeRates,
      privacyMode: s.privacyMode,
    })),
  );
  const { tr } = useT();

  const [isOpen, setIsOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [contributeGoalId, setContributeGoalId] = useState<string | null>(null);
  const [contributeAmount, setContributeAmount] = useState("");
  const [contributeError, setContributeError] = useState("");
  const [contributeFrom, setContributeFrom] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [form, setForm] = useState<GoalFormState>({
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
  const totalPct = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;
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
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-white/50 min-w-0 truncate">
          {savingsGoals.length > 0
            ? tr(
                `${completedCount} of ${savingsGoals.length} goals completed`,
                `اكتمل ${completedCount} من ${savingsGoals.length} أهداف`,
              )
            : tr("Set targets and track milestones", "حدد أهدافك وتابع تقدمك")}
        </p>
        <Button
          size="sm"
          icon={<Plus size={16} />}
          onClick={openAdd}
          className="flex-shrink-0"
        >
          <span className="hidden xs:inline">{tr("Add Goal", "إضافة هدف")}</span>
          <span className="xs:hidden">{tr("Add", "إضافة")}</span>
        </Button>
      </div>

      {savingsGoals.length > 0 && (
        <Card padding="sm" className="space-y-2.5 !p-3 sm:!p-3.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2.5 sm:gap-x-4">
            <div className="min-w-0">
              <p className="text-[11px] text-white/40 flex items-center gap-1">
                <Banknote size={12} className="text-emerald-400" /> {tr("Saved", "المدّخر")}
              </p>
              <p
                className={cn(
                  "text-sm sm:text-base font-bold text-emerald-400 font-mono tabular-nums ltr-nums break-words leading-snug",
                  blur,
                )}
              >
                {formatCurrency(totalSaved, primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-white/40 flex items-center gap-1">
                <Target size={12} className="text-blue-400" /> {tr("Target", "المستهدف")}
              </p>
              <p
                className={cn(
                  "text-sm sm:text-base font-bold text-white font-mono tabular-nums ltr-nums break-words leading-snug",
                  blur,
                )}
              >
                {formatCurrency(totalTarget, primaryCurrency)}
              </p>
            </div>
            <div className="min-w-0 col-span-2 sm:col-span-1">
              <p className="text-[11px] text-white/40 flex items-center gap-1">
                <Check size={12} className="text-violet-400" /> {tr("Completed", "المكتمل")}
              </p>
              <p className="text-sm sm:text-base font-bold text-white font-mono ltr-nums">
                {completedCount}
                <span className="text-white/30 font-normal">
                  {" "}
                  / {savingsGoals.length}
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
            aria-label={tr("Overall savings progress", "التقدم الإجمالي في الادخار")}
          >
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${Math.min(totalPct, 100)}%` }}
            />
          </div>
          {hasMixedCurrencies && (
            <p className="text-[11px] text-white/40">
              {tr(
                `Totals include ${primaryCurrency} goals only.`,
                `الإجماليات تشمل أهداف ${primaryCurrency} فقط.`,
              )}
            </p>
          )}
        </Card>
      )}

      {savingsGoals.length === 0 ? (
        <Card className="text-center py-10 sm:py-12">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-3">
            <PiggyBank size={22} className="text-emerald-400" />
          </div>
          <p className="text-sm font-medium text-white/80">
            {tr("No savings goals yet", "لا توجد أهداف ادخار بعد")}
          </p>
          <p className="text-xs text-white/40 mt-1 mb-4 max-w-xs mx-auto">
            {tr(
              "Set a target and an optional deadline, and see how much to set aside each month.",
              "حدد هدفاً وموعداً اختيارياً لتعرف المبلغ الشهري المطلوب ادخاره.",
            )}
          </p>
          <Button icon={<Plus size={16} />} onClick={openAdd}>
            {tr("Create your first goal", "أنشئ أول هدف")}
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {sortedGoals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              linkedAccount={
                g.accountId ? accounts.find((a) => a.id === g.accountId) : null
              }
              privacyMode={privacyMode}
              onEdit={openEdit}
              onDelete={setConfirmDelete}
              onContribute={openContribute}
            />
          ))}
        </div>
      )}

      <GoalFormModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        editingGoal={editingGoal}
        form={form}
        setForm={setForm}
        errors={errors}
        accounts={accounts}
        onSubmit={handleSubmit}
      />

      <GoalContributeModal
        goal={contributeGoal}
        accounts={accounts}
        amount={contributeAmount}
        onAmountChange={setContributeAmount}
        error={contributeError}
        onClearError={() => setContributeError("")}
        fromAccountId={contributeFrom}
        onFromAccountChange={setContributeFrom}
        remaining={contributeRemaining}
        suggestion={contributeSuggestion}
        privacyMode={privacyMode}
        onClose={closeContribute}
        onSubmit={handleContribute}
      />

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
