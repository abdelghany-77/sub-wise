import { useMemo, useState } from "react";
import { CalendarClock, Plus, FilterX } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { tryAmountInBase, todayISO, cn } from "../../lib/utils";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../types";
import type { RecurringBill } from "../../types";
import { useT } from "../../lib/i18n";
import {
  CHIP_BASE,
  getDueInfo,
  startOfToday,
  type BillStatus,
  type StatusFilter,
  type TypeFilter,
} from "./subscriptionUtils";
import { RecurringBillCard } from "./RecurringBillCard";
import { RecurringBillModal } from "./RecurringBillModal";
import { SubscriptionsSummaryStrip } from "./SubscriptionsSummaryStrip";
import { RecurringTxTemplatesCard } from "./RecurringTxTemplatesCard";

export function SubscriptionsPanel() {
  const {
    recurring,
    transactions,
    accounts,
    customCategories,
    exchangeRates,
    addRecurringBill,
    updateRecurring,
    toggleRecurringStatus,
    deleteRecurringBill,
    markBillAsPaid,
    stopRecurringTransaction,
    privacyMode,
  } = useStore(
    useShallow((s) => ({
      recurring: s.recurring,
      transactions: s.transactions,
      accounts: s.accounts,
      customCategories: s.customCategories,
      exchangeRates: s.exchangeRates,
      addRecurringBill: s.addRecurringBill,
      updateRecurring: s.updateRecurring,
      toggleRecurringStatus: s.toggleRecurringStatus,
      deleteRecurringBill: s.deleteRecurringBill,
      markBillAsPaid: s.markBillAsPaid,
      stopRecurringTransaction: s.stopRecurringTransaction,
      privacyMode: s.privacyMode,
    })),
  );
  const { tr, lang } = useT();

  const [showModal, setShowModal] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringBill | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecurringBill | null>(null);
  const [filterType, setFilterType] = useState<TypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  // Form State
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<"monthly" | "yearly">("monthly");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [nextDueDate, setNextDueDate] = useState(() => todayISO());
  const [accountId, setAccountId] = useState(accounts[0]?.id || "");
  const [status, setStatus] = useState<BillStatus>("active");

  const blur = privacyMode && "privacy-blur";

  const closeModal = () => {
    setShowModal(false);
    setEditingBill(null);
  };

  const openAddModal = () => {
    setEditingBill(null);
    setName("");
    setAmount("");
    setFrequency("monthly");
    setType("expense");
    setCategory(EXPENSE_CATEGORIES[0]);
    setNextDueDate(todayISO());
    setAccountId(accounts[0]?.id || "");
    setStatus("active");
    setShowModal(true);
  };

  const openEditModal = (bill: RecurringBill) => {
    setEditingBill(bill);
    setName(bill.name);
    setAmount(String(bill.amount));
    setFrequency(bill.frequency);
    setType(bill.type);
    setCategory(bill.category);
    setNextDueDate(bill.nextDueDate);
    setAccountId(
      accounts.some((a) => a.id === bill.accountId)
        ? bill.accountId
        : accounts[0]?.id || "",
    );
    setStatus(bill.status ?? "active");
    setShowModal(true);
  };

  const switchType = (next: "expense" | "income") => {
    setType(next);
    const list: readonly string[] =
      next === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!list.includes(category)) setCategory(list[0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (
      !name.trim() ||
      isNaN(parsedAmount) ||
      parsedAmount <= 0 ||
      !accountId ||
      !nextDueDate
    ) {
      return;
    }

    const payload = {
      name: name.trim(),
      amount: parsedAmount,
      frequency,
      type,
      category,
      nextDueDate,
      accountId,
      status,
    };

    if (editingBill) {
      updateRecurring(editingBill.id, payload);
    } else {
      addRecurringBill(payload);
    }
    closeModal();
  };

  const today = startOfToday();
  const todayKey = today.getTime();

  const recurringTxTemplates = useMemo(
    () => transactions.filter((tx) => tx.isRecurring),
    [transactions],
  );

  // Backfill latest paid date from logged recurring transactions for bills created prior to lastPaidDate
  const inferredPaidByBillId = useMemo(() => {
    const map = new Map<string, string>();
    for (const bill of recurring) {
      if (bill.lastPaidDate) {
        map.set(bill.id, bill.lastPaidDate);
        continue;
      }
      const prefix = `Recurring: ${bill.name}`;
      let latest = "";
      for (const tx of transactions) {
        if (tx.accountId === bill.accountId && tx.note.startsWith(prefix)) {
          if (!latest || tx.date > latest) latest = tx.date;
        }
      }
      if (latest) map.set(bill.id, latest);
    }
    return map;
  }, [recurring, transactions]);

  const monthlyEgp = (bill: RecurringBill) => {
    const acc = accounts.find((a) => a.id === bill.accountId);
    const baseAmt = tryAmountInBase(bill.amount, acc, exchangeRates) ?? 0;
    return bill.frequency === "monthly" ? baseAmt : baseAmt / 12;
  };

  const stats = useMemo(() => {
    const t = new Date(todayKey);
    const active = recurring.filter((r) => (r.status ?? "active") === "active");
    const activeExpenses = active.filter((r) => r.type === "expense");
    const activeIncome = active.filter((r) => r.type === "income");
    const outflow = activeExpenses.reduce((s, r) => s + monthlyEgp(r), 0);
    const inflow = activeIncome.reduce((s, r) => s + monthlyEgp(r), 0);

    const dueSoon = activeExpenses.filter(
      (r) =>
        getDueInfo(
          r.nextDueDate,
          "active",
          t,
          r.frequency,
          inferredPaidByBillId.get(r.id),
          false,
          tr,
          lang,
        ).days <= 7,
    );
    const overdue = dueSoon.filter(
      (r) =>
        getDueInfo(
          r.nextDueDate,
          "active",
          t,
          r.frequency,
          inferredPaidByBillId.get(r.id),
          false,
          tr,
          lang,
        ).days < 0,
    );
    const dueSoonTotal = dueSoon.reduce((s, r) => {
      const acc = accounts.find((a) => a.id === r.accountId);
      return s + (tryAmountInBase(r.amount, acc, exchangeRates) ?? 0);
    }, 0);

    return {
      outflow,
      inflow,
      net: inflow - outflow,
      expenseCount: activeExpenses.length,
      incomeCount: activeIncome.length,
      dueSoonCount: dueSoon.length,
      overdueCount: overdue.length,
      dueSoonTotal,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recurring, accounts, exchangeRates, todayKey, inferredPaidByBillId, lang]);

  const typeCounts = {
    all: recurring.length,
    expense: recurring.filter((r) => r.type === "expense").length,
    income: recurring.filter((r) => r.type === "income").length,
  };

  const filteredBills = useMemo(() => {
    const t = new Date(todayKey);
    return recurring
      .filter((r) => {
        if (filterType !== "all" && r.type !== filterType) return false;
        const st = r.status ?? "active";
        if (statusFilter === "paused") return st === "paused";
        if (statusFilter === "unpaid" || statusFilter === "paid") {
          if (st === "paused") return false;
          const info = getDueInfo(
            r.nextDueDate,
            st,
            t,
            r.frequency,
            inferredPaidByBillId.get(r.id),
            r.type === "income",
            tr,
            lang,
          );
          return statusFilter === "paid" ? info.isPaidThisCycle : !info.isPaidThisCycle;
        }
        return true;
      })
      .sort((a, b) => {
        const aPaused = (a.status ?? "active") === "paused" ? 1 : 0;
        const bPaused = (b.status ?? "active") === "paused" ? 1 : 0;
        if (aPaused !== bPaused) return aPaused - bPaused;
        return a.nextDueDate.localeCompare(b.nextDueDate);
      });
  }, [recurring, filterType, statusFilter, todayKey, inferredPaidByBillId, tr, lang]);

  const hasFilters = filterType !== "all" || statusFilter !== "all";
  const clearFilters = () => {
    setFilterType("all");
    setStatusFilter("all");
  };

  const customTypeCats = customCategories
    .filter((c) => c.type === type)
    .map((c) => c.name);
  const categoryOptions = Array.from(
    new Set([
      ...(type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES),
      ...customTypeCats,
    ]),
  );
  const categoryList = categoryOptions.includes(category)
    ? categoryOptions
    : [category, ...categoryOptions];

  return (
    <div className="space-y-3">
      {/* Summary strip */}
      <SubscriptionsSummaryStrip stats={stats} blur={blur} />

      {/* Toolbar: filter chips + add */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label={tr("Filter by type", "تصفية حسب النوع")}
          className="inline-flex items-center gap-0.5 bg-white/[0.03] p-0.5 rounded-xl border border-white/[0.06]"
        >
          {(
            [
              ["all", tr("All", "الكل")],
              ["expense", tr("Bills", "فواتير")],
              ["income", tr("Income", "دخل")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filterType === key}
              onClick={() => setFilterType(key)}
              className={cn(
                CHIP_BASE,
                filterType === key
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-white/50 hover:text-white hover:bg-white/[0.06]",
              )}
            >
              {label}
              <span
                className={cn(
                  "font-mono text-[10px] ltr-nums",
                  filterType === key ? "text-white/80" : "text-white/35",
                )}
              >
                {typeCounts[key]}
              </span>
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label={tr("Filter by status", "تصفية حسب الحالة")}
          className="inline-flex items-center gap-0.5 bg-white/[0.03] p-0.5 rounded-xl border border-white/[0.06]"
        >
          {(
            [
              ["all", tr("All", "الكل")],
              ["unpaid", tr("Unpaid", "غير مدفوع")],
              ["paid", tr("Paid", "مدفوع")],
              ["paused", tr("Paused", "متوقف")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={statusFilter === key}
              onClick={() => setStatusFilter(key)}
              className={cn(
                CHIP_BASE,
                statusFilter === key
                  ? "bg-white/[0.12] text-white"
                  : "text-white/45 hover:text-white hover:bg-white/[0.06]",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className={cn(CHIP_BASE, "text-white/50 hover:text-white")}
          >
            <FilterX size={13} />
            {tr("Clear", "مسح")}
          </button>
        )}

        <Button
          onClick={openAddModal}
          size="sm"
          icon={<Plus size={15} />}
          className="ms-auto bg-blue-600 hover:bg-blue-500 text-white border border-blue-400/20 shadow-lg shadow-blue-600/20"
        >
          {tr("Add bill", "إضافة فاتورة")}
        </Button>
      </div>

      {/* List */}
      {filteredBills.length === 0 ? (
        <Card className="text-center !py-10">
          <CalendarClock size={32} className="mx-auto text-white/20 mb-2" />
          <h3 className="text-sm font-semibold text-white">
            {recurring.length === 0
              ? tr("No recurring bills yet", "لا توجد فواتير متكررة بعد")
              : tr("Nothing matches these filters", "لا توجد نتائج مطابقة للفلاتر")}
          </h3>
          <p className="text-xs text-white/40 max-w-sm mx-auto mt-1 mb-4">
            {recurring.length === 0
              ? tr(
                  "Add subscriptions like internet, gym or Netflix, or a recurring salary, to see what's due and what it costs per month.",
                  "أضف اشتراكاتك مثل الإنترنت أو الجيم أو الراتب الشهري لمتابعة مواعيد الاستحقاق والتكلفة الشهرية.",
                )
              : tr(
                  "Try a different type or status to see more of your recurring items.",
                  "جرّب نوعاً أو حالة أخرى لعرض المزيد من الفواتير المتكررة.",
                )}
          </p>
          {recurring.length === 0 ? (
            <Button
              onClick={openAddModal}
              size="sm"
              icon={<Plus size={14} />}
              className="bg-blue-600 hover:bg-blue-500 text-white mx-auto"
            >
              {tr("Add first bill", "إضافة أول فاتورة")}
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              icon={<FilterX size={14} />}
              className="mx-auto"
            >
              {tr("Clear filters", "مسح الفلاتر")}
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3">
          {filteredBills.map((bill) => (
            <RecurringBillCard
              key={bill.id}
              bill={bill}
              account={accounts.find((a) => a.id === bill.accountId)}
              today={today}
              lastPaidDate={inferredPaidByBillId.get(bill.id)}
              blur={blur}
              onMarkPaid={markBillAsPaid}
              onEdit={openEditModal}
              onToggleStatus={toggleRecurringStatus}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      {/* Auto-Recurring Transaction Templates */}
      {recurringTxTemplates.length > 0 && (
        <RecurringTxTemplatesCard
          templates={recurringTxTemplates}
          accounts={accounts}
          blur={blur}
          onStop={stopRecurringTransaction}
        />
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteRecurringBill(deleteTarget.id);
        }}
        title={tr("Delete recurring bill?", "حذف الفاتورة المتكررة؟")}
        message={
          deleteTarget
            ? tr(
                `"${deleteTarget.name}" will be removed. Past transactions already logged for it are kept.`,
                `سيتم حذف "${deleteTarget.name}". تبقى المعاملات السابقة المسجلة لها محفوظة.`,
              )
            : ""
        }
      />

      {showModal && (
        <RecurringBillModal
          isOpen={showModal}
          onClose={closeModal}
          editingBill={editingBill}
          type={type}
          onSwitchType={switchType}
          name={name}
          setName={setName}
          amount={amount}
          setAmount={setAmount}
          frequency={frequency}
          setFrequency={setFrequency}
          category={category}
          setCategory={setCategory}
          categoryList={categoryList}
          accountId={accountId}
          setAccountId={setAccountId}
          accounts={accounts}
          nextDueDate={nextDueDate}
          setNextDueDate={setNextDueDate}
          status={status}
          setStatus={setStatus}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}
