import { useMemo, useState } from "react";
import { Plus, CalendarClock, Layers, Wallet, Sparkles } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import {
  tryAmountInBase,
  cn,
  formatCurrency,
  todayISO,
} from "../../lib/utils";
import { EXPENSE_CATEGORIES, type Installment } from "../../types";
import { useT } from "../../lib/i18n";
import { startOfToday } from "./installmentUtils";
import { InstallmentCard } from "./InstallmentCard";
import { InstallmentFormModal } from "./InstallmentFormModal";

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
  } = useStore(
    useShallow((s) => ({
      installments: s.installments,
      accounts: s.accounts,
      customCategories: s.customCategories,
      exchangeRates: s.exchangeRates,
      privacyMode: s.privacyMode,
      addInstallment: s.addInstallment,
      updateInstallment: s.updateInstallment,
      deleteInstallment: s.deleteInstallment,
      payInstallment: s.payInstallment,
    })),
  );
  const { tr } = useT();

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
    <div className="space-y-3">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <Card padding="sm" className="!p-3.5 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs text-white/55 font-medium truncate">
              {tr("Monthly / mo", "القسط الشهري")}
            </span>
            <CalendarClock size={14} className="text-amber-400 flex-shrink-0" />
          </div>
          <p
            className={cn(
              "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-amber-300 leading-snug",
              blur,
            )}
          >
            {formatCurrency(stats.monthlyCommitment, "EGP")}
          </p>
        </Card>

        <Card padding="sm" className="!p-3.5 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs text-white/55 font-medium truncate">
              {tr("Remaining", "المتبقي")}
            </span>
            <Wallet size={14} className="text-rose-400 flex-shrink-0" />
          </div>
          <p
            className={cn(
              "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-rose-300 leading-snug",
              blur,
            )}
          >
            {formatCurrency(stats.totalRemaining, "EGP")}
          </p>
        </Card>

        <Card padding="sm" className="!p-3.5 min-w-0 xs:col-span-2 sm:col-span-1 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs text-white/55 font-medium truncate">
              {tr("Active Plans", "خطط نشطة")}
            </span>
            <Layers size={14} className="text-violet-400 flex-shrink-0" />
          </div>
          <p className="text-lg sm:text-xl font-bold text-[#F5F7FA] leading-snug">
            <span className="tabular-nums ltr-nums">{stats.activeCount}</span>
            {stats.completedCount > 0 && (
              <span className="text-xs font-normal text-white/45 ms-1.5">
                · {tr(`${stats.completedCount} done`, `${stats.completedCount} مكتملة`)}
              </span>
            )}
          </p>
        </Card>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={tr("Filter installments by status", "تصفية الأقساط حسب الحالة")}
          className="inline-flex items-center gap-0.5 bg-white/[0.03] p-0.5 rounded-xl border border-white/[0.06]"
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
                "px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-all",
                statusFilter === key
                  ? "bg-violet-600 text-white shadow-sm"
                  : "text-white/50 hover:text-white hover:bg-white/[0.06]",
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
          className="bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-900/30 min-h-[38px]"
        >
          {tr("Add Installment", "إضافة قسط")}
        </Button>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <Card className="text-center !py-10">
          <Sparkles size={30} className="mx-auto text-violet-400/40 mb-2" />
          <h3 className="text-sm font-semibold text-white">
            {installments.length === 0
              ? tr("No installment plans yet", "لا توجد خطط تقسيط بعد")
              : tr("No plans match this filter", "لا توجد خطط مطابقة لهذا الفلتر")}
          </h3>
          <p className="text-xs text-white/40 max-w-sm mx-auto mt-1 mb-4">
            {tr(
              "Track ValU, Sympl, credit card, or device installments in one place. Each payment logs automatically and updates your remaining months.",
              "تابع أقساط فاليو وسيمبل وبطاقات الائتمان والأجهزة في مكان واحد. كل دفعة تُسجَّل تلقائياً وتحدّث الشهور المتبقية.",
            )}
          </p>
          {installments.length === 0 && (
            <Button
              size="sm"
              icon={<Plus size={14} />}
              onClick={openAdd}
              className="bg-violet-600 hover:bg-violet-500 text-white mx-auto"
            >
              {tr("Add first installment", "إضافة أول قسط")}
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
          {filtered.map((plan) => (
            <InstallmentCard
              key={plan.id}
              plan={plan}
              account={accounts.find((a) => a.id === plan.accountId)}
              today={today}
              privacyMode={privacyMode}
              onPay={payInstallment}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showModal && (
        <InstallmentFormModal
          isOpen={showModal}
          onClose={() => {
            setShowModal(false);
            setEditingPlan(null);
          }}
          editingPlan={editingPlan}
          name={name}
          setName={setName}
          provider={provider}
          setProvider={setProvider}
          monthlyAmount={monthlyAmount}
          setMonthlyAmount={setMonthlyAmount}
          totalMonths={totalMonths}
          setTotalMonths={setTotalMonths}
          paidMonths={paidMonths}
          setPaidMonths={setPaidMonths}
          nextDueDate={nextDueDate}
          setNextDueDate={setNextDueDate}
          accountId={accountId}
          setAccountId={setAccountId}
          category={category}
          setCategory={setCategory}
          note={note}
          setNote={setNote}
          accounts={accounts}
          expenseCategories={expenseCategories}
          previewTotal={previewTotal}
          onSubmit={handleSubmit}
        />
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
