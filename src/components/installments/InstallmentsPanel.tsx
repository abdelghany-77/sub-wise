import { useMemo, useState } from "react";
import {
  Plus,
  CheckCircle2,
  Pencil,
  Trash2,
  Layers,
} from "lucide-react";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Input, Select } from "../ui/FormFields";
import {
  tryAmountInBase,
  cn,
  formatCurrency,
  getAccountBalanceCurrency,
  parseLocalDate,
  todayISO,
} from "../../lib/utils";
import { EXPENSE_CATEGORIES, type Installment } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";

const DAY_MS = 864e5;
const QUICK_PROVIDERS = ["ValU", "CIB", "NBE", "Sympl", "Suhoola", "Contact", "Bank"];

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const formatDueDate = (dateStr: string, lang: "en" | "ar") => {
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== new Date().getFullYear()
      ? { year: "numeric" }
      : {}),
  });
};

function getDueStatus(
  plan: Installment,
  today: Date,
  tr: (en: string, ar: string) => string,
  lang: "en" | "ar",
) {
  if (plan.status === "completed") {
    return {
      label: tr("Paid Off", "مسدّد بالكامل"),
      textClass: "text-up",
      isOverdue: false,
      isPaidThisCycle: true,
    };
  }
  const days = Math.round(
    (parseLocalDate(plan.nextDueDate).getTime() - today.getTime()) / DAY_MS,
  );
  const daysSincePaid = plan.lastPaidDate
    ? Math.round(
        (today.getTime() - parseLocalDate(plan.lastPaidDate).getTime()) / DAY_MS,
      )
    : Infinity;
  const isPaidThisCycle = days > 7 && daysSincePaid >= 0 && daysSincePaid <= 31;

  if (days < 0) {
    return {
      label: tr(`Overdue ${Math.abs(days)}d`, `متأخر ${Math.abs(days)} يوم`),
      textClass: "text-down",
      isOverdue: true,
      isPaidThisCycle: false,
    };
  }
  if (days === 0) {
    return {
      label: tr("Due today", "مستحق اليوم"),
      textClass: "text-down",
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }
  if (isPaidThisCycle && plan.lastPaidDate) {
    return {
      label: tr(
        `Paid · ${formatDueDate(plan.lastPaidDate, lang)}`,
        `مدفوع · ${formatDueDate(plan.lastPaidDate, lang)}`,
      ),
      textClass: "text-up",
      isOverdue: false,
      isPaidThisCycle: true,
    };
  }
  if (days <= 7) {
    return {
      label: tr(`Due in ${days}d`, `خلال ${days} أيام`),
      textClass: "text-accent",
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }
  return {
    label: formatDueDate(plan.nextDueDate, lang),
    textClass: "text-muted",
    isOverdue: false,
    isPaidThisCycle: false,
  };
}

export function InstallmentsPanel() {
  const {
    installments,
    accounts,
    customCategories,
    exchangeRates,
    privacyMode,
    addInstallment,
    updateInstallment,
    deleteInstallment,
    payInstallment,
  } = useStore();
  const { t, tr, lang } = useT();

  const [statusFilter, setStatusFilter] = useState<"active" | "completed" | "all">("active");
  const [showModal, setShowModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Installment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Installment | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [provider, setProvider] = useState("ValU");
  const [monthlyAmount, setMonthlyAmount] = useState("");
  const [totalMonths, setTotalMonths] = useState("12");
  const [paidMonths, setPaidMonths] = useState("0");
  const [nextDueDate, setNextDueDate] = useState(() => todayISO());
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [category, setCategory] = useState<string>("Debt & Loan Payments");
  const [note, setNote] = useState("");

  const blur = privacyMode && "privacy-blur";
  const today = startOfToday();

  const expenseCategories = useMemo(
    () =>
      Array.from(
        new Set([
          ...EXPENSE_CATEGORIES,
          ...customCategories
            .filter((c) => c.type === "expense")
            .map((c) => c.name),
        ]),
      ),
    [customCategories],
  );

  const stats = useMemo(() => {
    const active = installments.filter((p) => p.status === "active");
    const completed = installments.filter((p) => p.status === "completed");
    let monthlyCommitment = 0;
    let totalRemaining = 0;

    for (const p of active) {
      const acc = accounts.find((a) => a.id === p.accountId);
      const monthlyBase = tryAmountInBase(p.monthlyAmount, acc, exchangeRates);
      if (monthlyBase === null) continue;
      const remainingMonths = Math.max(0, p.totalMonths - p.paidMonths);
      monthlyCommitment += monthlyBase;
      totalRemaining += monthlyBase * remainingMonths;
    }

    return {
      activeCount: active.length,
      completedCount: completed.length,
      monthlyCommitment,
      totalRemaining,
    };
  }, [installments, accounts, exchangeRates]);

  const filtered = useMemo(() => {
    return installments
      .filter((p) => statusFilter === "all" || p.status === statusFilter)
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === "active" ? -1 : 1;
        return a.nextDueDate.localeCompare(b.nextDueDate);
      });
  }, [installments, statusFilter]);

  const openAdd = () => {
    setEditingPlan(null);
    setName("");
    setProvider("ValU");
    setMonthlyAmount("");
    setTotalMonths("12");
    setPaidMonths("0");
    setNextDueDate(todayISO());
    setAccountId(accounts[0]?.id ?? "");
    setCategory("Debt & Loan Payments");
    setNote("");
    setShowModal(true);
  };

  const openEdit = (plan: Installment) => {
    setEditingPlan(plan);
    setName(plan.name);
    setProvider(plan.provider ?? "");
    setMonthlyAmount(String(plan.monthlyAmount));
    setTotalMonths(String(plan.totalMonths));
    setPaidMonths(String(plan.paidMonths));
    setNextDueDate(plan.nextDueDate);
    setAccountId(
      accounts.some((a) => a.id === plan.accountId)
        ? plan.accountId
        : (accounts[0]?.id ?? ""),
    );
    setCategory(plan.category);
    setNote(plan.note ?? "");
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const monthly = parseFloat(monthlyAmount);
    const months = Math.max(1, parseInt(totalMonths, 10) || 1);
    const paid = Math.min(months, Math.max(0, parseInt(paidMonths, 10) || 0));
    if (!name.trim() || isNaN(monthly) || monthly <= 0 || !accountId || !nextDueDate) {
      return;
    }

    const total = Math.round(monthly * months * 100) / 100;

    if (editingPlan) {
      updateInstallment(editingPlan.id, {
        name: name.trim(),
        provider: provider.trim() || undefined,
        monthlyAmount: monthly,
        totalMonths: months,
        paidMonths: paid,
        totalAmount: total,
        nextDueDate,
        accountId,
        category,
        note: note.trim() || undefined,
        status: paid >= months ? "completed" : "active",
      });
    } else {
      addInstallment({
        name: name.trim(),
        provider: provider.trim() || undefined,
        monthlyAmount: monthly,
        totalMonths: months,
        paidMonths: paid,
        totalAmount: total,
        nextDueDate,
        accountId,
        category,
        note: note.trim() || undefined,
      });
    }
    setShowModal(false);
    setEditingPlan(null);
  };

  const previewTotal =
    (parseFloat(monthlyAmount) || 0) * Math.max(1, parseInt(totalMonths, 10) || 0);

  return (
    <div className="space-y-4">
      {/* Unified Summary Card */}
      <Card>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Monthly / mo", "القسط الشهري")}
            </p>
            <p
              className={cn(
                "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-down mt-1 leading-tight",
                blur,
              )}
            >
              -{formatCurrency(stats.monthlyCommitment, "EGP")}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Remaining", "المتبقي")}
            </p>
            <p
              className={cn(
                "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-ink mt-1 leading-tight",
                blur,
              )}
            >
              {formatCurrency(stats.totalRemaining, "EGP")}
            </p>
          </div>

          <div className="min-w-0 col-span-2 sm:col-span-1 pt-3 sm:pt-0 border-t sm:border-t-0 border-border">
            <p className="text-xs font-medium text-muted">
              {tr("Active Plans", "خطط نشطة")}
            </p>
            <p className="text-lg sm:text-xl font-bold text-ink mt-1 leading-tight">
              <span className="tabular-nums ltr-nums">{stats.activeCount}</span>
              {stats.completedCount > 0 && (
                <span className="text-xs font-normal text-muted ms-1.5">
                  · {tr(`${stats.completedCount} done`, `${stats.completedCount} مكتملة`)}
                </span>
              )}
            </p>
          </div>
        </div>
      </Card>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={tr("Filter installments by status", "تصفية الأقساط حسب الحالة")}
          className="segmented-bar"
        >
          {(
            [
              ["active", tr("Active", "نشطة")],
              ["completed", tr("Paid Off", "مسدّدة")],
              ["all", tr("All", "الكل")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={statusFilter === key}
              onClick={() => setStatusFilter(key)}
              className={cn(
                "segmented-tab px-3",
                statusFilter === key ? "segmented-tab-active" : "segmented-tab-idle",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <Button
          size="sm"
          icon={<Plus size={15} />}
          onClick={openAdd}
        >
          {tr("Add Installment", "إضافة قسط")}
        </Button>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <Card className="text-center py-10">
          <Layers size={30} className="mx-auto text-muted mb-2" />
          <h3 className="text-sm font-semibold text-ink">
            {installments.length === 0
              ? tr("No installment plans yet", "لا توجد خطط تقسيط بعد")
              : tr("No plans match this filter", "لا توجد خطط مطابقة لهذا الفلتر")}
          </h3>
          <p className="text-xs text-muted max-w-sm mx-auto mt-1 mb-4">
            {tr(
              "Track ValU, Sympl, card, or device installments in one place.",
              "تابع أقساط فاليو وسيمبل والبطاقات والأجهزة في مكان واحد.",
            )}
          </p>
          {installments.length === 0 && (
            <Button
              size="sm"
              icon={<Plus size={14} />}
              onClick={openAdd}
              className="mx-auto"
            >
              {tr("Add first installment", "إضافة أول قسط")}
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filtered.map((plan) => {
            const acc = accounts.find((a) => a.id === plan.accountId);
            const currency = getAccountBalanceCurrency(acc);
            const remainingMonths = Math.max(0, plan.totalMonths - plan.paidMonths);
            const remainingAmount = remainingMonths * plan.monthlyAmount;
            const pct =
              plan.totalMonths > 0
                ? Math.min(100, (plan.paidMonths / plan.totalMonths) * 100)
                : 100;
            const isDone = plan.status === "completed";
            const due = getDueStatus(plan, today, tr, lang);

            return (
              <div
                key={plan.id}
                className={cn(
                  "rounded-card bg-card border p-4 flex flex-col gap-3 transition-colors animate-fade-in",
                  isDone
                    ? "border-border opacity-75"
                    : due.isOverdue
                      ? "border-down/40"
                      : "border-border",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-semibold text-ink truncate">
                      {plan.name}
                    </h4>
                    <p className="text-xs text-muted mt-0.5 truncate">
                      {plan.provider ? `${plan.provider} · ` : ""}
                      {acc?.name ?? tr("No account", "بدون حساب")}
                    </p>
                  </div>

                  <div className="text-end flex-shrink-0">
                    <p
                      className={cn(
                        "text-base sm:text-lg font-bold tabular-nums ltr-nums text-ink leading-tight",
                        blur,
                      )}
                    >
                      -{formatCurrency(plan.monthlyAmount, currency)}
                    </p>
                    <p className={cn("text-xs text-muted mt-0.5", blur)}>
                      {isDone ? (
                        t("common.completed")
                      ) : (
                        <>
                          <span className="tabular-nums ltr-nums">
                            {formatCurrency(remainingAmount, currency)}
                          </span>{" "}
                          {tr("left", "متبقي")}
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Clean 6px Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted">
                      <span className="tabular-nums ltr-nums font-semibold text-ink">
                        {plan.paidMonths} / {plan.totalMonths}
                      </span>{" "}
                      {tr("months", "شهر")}
                    </span>
                    <span className="text-muted tabular-nums ltr-nums font-medium">
                      {Math.round(pct)}%
                    </span>
                  </div>
                  <div className="h-[6px] rounded-full bg-border overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        isDone ? "bg-up" : "bg-accent",
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border flex-wrap">
                  <span className={cn("text-xs font-semibold truncate", due.textClass)}>
                    {due.label}
                  </span>

                  <div className="flex items-center gap-1.5 flex-shrink-0 ms-auto">
                    {!isDone && (
                      <button
                        type="button"
                        onClick={() => payInstallment(plan.id)}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl text-xs font-semibold border transition-colors active:scale-95",
                          due.isPaidThisCycle
                            ? "bg-bg hover:border-muted/40 text-muted hover:text-ink border-border"
                            : "bg-accent text-on-accent border-accent hover:opacity-90",
                        )}
                      >
                        <CheckCircle2 size={14} />
                        <span>
                          {due.isPaidThisCycle
                            ? tr("Pay Next", "دفع التالي")
                            : tr("Pay", "دفع")}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(plan)}
                      aria-label={tr(`Edit ${plan.name}`, `تعديل ${plan.name}`)}
                      className="w-10 h-10 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-xl bg-bg/50 text-muted hover:text-ink border border-border hover:border-muted/40 transition-colors"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(plan)}
                      aria-label={tr(`Delete ${plan.name}`, `حذف ${plan.name}`)}
                      className="w-10 h-10 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-xl bg-bg/50 text-muted hover:text-down border border-border hover:border-down/40 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showModal && (
        <Modal
          isOpen={showModal}
          onClose={() => {
            setShowModal(false);
            setEditingPlan(null);
          }}
          title={
            editingPlan
              ? tr(`Edit · ${editingPlan.name}`, `تعديل · ${editingPlan.name}`)
              : tr("New Installment Plan", "خطة تقسيط جديدة")
          }
        >
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <Input
              label={tr("Plan / Purchase Name", "اسم القسط / المشتريات")}
              type="text"
              required
              placeholder={tr(
                "e.g. iPhone 16 Pro, Laptop, Home Appliances",
                "مثال: آيفون، لابتوب، أجهزة منزلية",
              )}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <div>
              <Input
                label={tr("Provider (ValU, Bank, Sympl...)", "جهة التقسيط (فاليو، بنك، سيمبل...)")}
                type="text"
                placeholder={tr("e.g. ValU, CIB Installments", "مثال: ValU، تقسيط CIB")}
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_PROVIDERS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProvider(p)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors",
                      provider === p
                        ? "bg-accent text-on-accent border-accent"
                        : "bg-bg border-border text-muted hover:text-ink",
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label={tr("Monthly Payment", "القسط الشهري")}
                type="number"
                dir="ltr"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={monthlyAmount}
                onChange={(e) => setMonthlyAmount(e.target.value)}
                className="font-mono font-bold"
              />
              <Input
                label={tr("Total Months", "إجمالي الشهور")}
                type="number"
                dir="ltr"
                inputMode="numeric"
                min="1"
                max="120"
                required
                value={totalMonths}
                onChange={(e) => setTotalMonths(e.target.value)}
                className="font-mono"
              />
              <Input
                label={tr("Already Paid", "المدفوع مسبقاً")}
                type="number"
                dir="ltr"
                inputMode="numeric"
                min="0"
                max={totalMonths || "120"}
                value={paidMonths}
                onChange={(e) => setPaidMonths(e.target.value)}
                className="font-mono"
              />
            </div>

            {previewTotal > 0 && (
              <div className="px-3.5 py-2.5 rounded-xl bg-bg border border-border flex items-center justify-between text-xs">
                <span className="text-muted">
                  {tr("Total Plan Value", "إجمالي قيمة الخطة")}
                </span>
                <span className="font-bold text-ink tabular-nums ltr-nums">
                  {formatCurrency(
                    previewTotal,
                    getAccountBalanceCurrency(
                      accounts.find((a) => a.id === accountId),
                    ),
                  )}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label={tr("Pay From Account", "الدفع من حساب")}
                value={accountId}
                required
                onChange={(e) => setAccountId(e.target.value)}
                options={accounts.map((a) => ({
                  value: a.id,
                  label: `${a.name} (${getAccountBalanceCurrency(a)})`,
                }))}
              />
              <Input
                label={tr("Next Due Date", "تاريخ الاستحقاق القادم")}
                type="date"
                dir="ltr"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label={tr("Category", "الفئة")}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                options={expenseCategories.map((c) => ({
                  value: c,
                  label: translateCategory(c, lang),
                }))}
              />
              <Input
                label={tr("Note (Optional)", "ملاحظة (اختياري)")}
                type="text"
                placeholder={tr("e.g. 0% interest promo", "مثال: عرض بدون فوائد")}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setShowModal(false);
                  setEditingPlan(null);
                }}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={accounts.length === 0}>
                {editingPlan
                  ? tr("Save Changes", "حفظ التعديلات")
                  : tr("Add Installment", "إضافة القسط")}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteInstallment(deleteTarget.id);
        }}
        title={tr("Delete installment plan?", "حذف خطة التقسيط؟")}
        message={
          deleteTarget
            ? tr(
                `"${deleteTarget.name}" will be removed. Past payment transactions remain in your history.`,
                `سيتم حذف "${deleteTarget.name}". تبقى الدفعات السابقة مسجلة في سجل المعاملات.`,
              )
            : ""
        }
      />
    </div>
  );
}
