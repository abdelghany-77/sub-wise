import { useMemo, useState } from "react";
import {
  CalendarClock,
  Plus,
  CheckCircle2,
  Trash2,
  TrendingUp,
  Pencil,
  Pause,
  Play,
  AlertCircle,
  Repeat,
  FilterX,
  StopCircle,
} from "lucide-react";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Input, Select } from "../ui/FormFields";
import {
  tryAmountInBase,
  formatCurrency,
  getAccountBalanceCurrency,
  parseLocalDate,
  todayISO,
  cn,
} from "../../lib/utils";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../types";
import type { RecurringBill } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";

type TypeFilter = "all" | "expense" | "income";
type StatusFilter = "all" | "unpaid" | "paid" | "paused";
type BillStatus = "active" | "paused";

const DAY_MS = 864e5;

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

const iconBtn =
  "inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-border bg-bg/50 text-muted hover:text-ink hover:border-muted/40 transition-colors active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50";

interface DueInfo {
  label: string;
  textClass: string;
  days: number;
  urgent: boolean;
  isOverdue: boolean;
  isPaidThisCycle: boolean;
}

function getDueInfo(
  dueDate: string,
  status: BillStatus,
  today: Date,
  frequency: "monthly" | "yearly",
  lastPaidDate: string | undefined,
  isIncome: boolean,
  tr: (en: string, ar: string) => string,
  lang: "en" | "ar",
): DueInfo {
  const days = Math.round(
    (parseLocalDate(dueDate).getTime() - today.getTime()) / DAY_MS,
  );

  if (status === "paused") {
    return {
      label: tr("Paused", "متوقف"),
      textClass: "text-muted",
      days,
      urgent: false,
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }

  const daysSincePaid = lastPaidDate
    ? Math.round((today.getTime() - parseLocalDate(lastPaidDate).getTime()) / DAY_MS)
    : Infinity;
  const maxPaidWindow = frequency === "monthly" ? 31 : 365;
  const isPaidThisCycle =
    days > 7 && daysSincePaid >= 0 && daysSincePaid <= maxPaidWindow;

  if (days < 0) {
    return {
      label: tr(`Overdue ${Math.abs(days)}d`, `متأخر ${Math.abs(days)} يوم`),
      textClass: "text-down",
      days,
      urgent: true,
      isOverdue: true,
      isPaidThisCycle: false,
    };
  }
  if (days === 0) {
    return {
      label: tr("Due today", "مستحق اليوم"),
      textClass: "text-down",
      days,
      urgent: true,
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }
  if (days === 1) {
    return {
      label: tr("Due tomorrow", "غداً"),
      textClass: "text-accent",
      days,
      urgent: true,
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }
  if (isPaidThisCycle && lastPaidDate) {
    return {
      label: `${isIncome ? tr("Received", "تم الاستلام") : tr("Paid", "مدفوع")} · ${formatDueDate(lastPaidDate, lang)}`,
      textClass: "text-up",
      days,
      urgent: false,
      isOverdue: false,
      isPaidThisCycle: true,
    };
  }
  if (days <= 7) {
    return {
      label: tr(`In ${days}d`, `خلال ${days} أيام`),
      textClass: "text-accent",
      days,
      urgent: false,
      isOverdue: false,
      isPaidThisCycle: false,
    };
  }
  return {
    label: tr(`In ${days}d`, `خلال ${days} يوم`),
    textClass: "text-muted",
    days,
    urgent: false,
    isOverdue: false,
    isPaidThisCycle: false,
  };
}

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
  } = useStore();
  const { t, tr, lang } = useT();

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
    <div className="space-y-4">
      {/* Unified Summary Card */}
      <Card>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Outflow / mo", "مصروف شهري")}
            </p>
            <p
              className={cn(
                "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-down mt-1 leading-tight",
                blur,
              )}
            >
              -{formatCurrency(stats.outflow, "EGP")}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {tr(`${stats.expenseCount} active`, `${stats.expenseCount} نشط`)}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Inflow / mo", "دخل شهري")}
            </p>
            <p
              className={cn(
                "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-up mt-1 leading-tight",
                blur,
              )}
            >
              +{formatCurrency(stats.inflow, "EGP")}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {tr(`${stats.incomeCount} active`, `${stats.incomeCount} نشط`)}
            </p>
          </div>

          <div className="min-w-0 col-span-2 sm:col-span-1 pt-3 sm:pt-0 border-t sm:border-t-0 border-border">
            <p className="text-xs font-medium text-muted">
              {tr("Due ≤ 7 days", "خلال 7 أيام")}
            </p>
            <p
              className={cn(
                "text-lg sm:text-xl font-bold tabular-nums ltr-nums mt-1 leading-tight",
                stats.overdueCount > 0 ? "text-down" : "text-ink",
                blur,
              )}
            >
              {formatCurrency(stats.dueSoonTotal, "EGP")}
            </p>
            <p className="text-xs text-muted mt-0.5">
              <span className="tabular-nums ltr-nums">{stats.dueSoonCount}</span>{" "}
              {tr(`bill${stats.dueSoonCount === 1 ? "" : "s"}`, "فاتورة")}
              {stats.overdueCount > 0 && (
                <span className="text-down font-semibold">
                  {" · "}
                  {tr(`${stats.overdueCount} overdue`, `${stats.overdueCount} متأخرة`)}
                </span>
              )}
            </p>
          </div>
        </div>
      </Card>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label={tr("Filter by type", "تصفية حسب النوع")}
          className="segmented-bar"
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
                "segmented-tab px-3",
                filterType === key ? "segmented-tab-active" : "segmented-tab-idle",
              )}
            >
              <span>{label}</span>
              <span
                className={cn(
                  "text-[11px] font-mono tabular-nums ltr-nums",
                  filterType === key ? "text-on-accent/80" : "text-muted",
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
          className="flex items-center gap-1.5 flex-wrap"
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
              className={statusFilter === key ? "chip-active" : "chip-idle"}
            >
              {label}
            </button>
          ))}
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="chip-idle"
          >
            <FilterX size={13} />
            {tr("Clear", "مسح")}
          </button>
        )}

        <Button
          onClick={openAddModal}
          size="sm"
          icon={<Plus size={15} />}
          className="ms-auto"
        >
          {tr("Add bill", "إضافة فاتورة")}
        </Button>
      </div>

      {/* List */}
      {filteredBills.length === 0 ? (
        <Card className="text-center py-10">
          <CalendarClock size={30} className="mx-auto text-muted mb-2" />
          <h3 className="text-sm font-semibold text-ink">
            {recurring.length === 0
              ? tr("No recurring bills yet", "لا توجد فواتير متكررة بعد")
              : tr("Nothing matches these filters", "لا توجد نتائج مطابقة للفلاتر")}
          </h3>
          <p className="text-xs text-muted max-w-sm mx-auto mt-1 mb-4">
            {recurring.length === 0
              ? tr(
                  "Track subscriptions, rent, utilities, or recurring income in one place.",
                  "تابع اشتراكاتك وفواتيرك الشهرية أو دخلك المتكرر في مكان واحد.",
                )
              : tr(
                  "Try a different type or status filter.",
                  "جرّب نوعاً أو حالة أخرى.",
                )}
          </p>
          {recurring.length === 0 ? (
            <Button
              onClick={openAddModal}
              size="sm"
              icon={<Plus size={14} />}
              className="mx-auto"
            >
              {tr("Add first bill", "إضافة أول فاتورة")}
            </Button>
          ) : (
            <Button
              variant="secondary"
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filteredBills.map((bill) => {
            const account = accounts.find((a) => a.id === bill.accountId);
            const currency = getAccountBalanceCurrency(account);
            const billStatus: BillStatus = bill.status ?? "active";
            const isPaused = billStatus === "paused";
            const isIncome = bill.type === "income";
            const lastPaidDate = inferredPaidByBillId.get(bill.id);
            const due = getDueInfo(
              bill.nextDueDate,
              billStatus,
              today,
              bill.frequency,
              lastPaidDate,
              isIncome,
              tr,
              lang,
            );

            return (
              <div
                key={bill.id}
                className={cn(
                  "rounded-card bg-card border p-4 flex flex-col gap-3 transition-colors animate-fade-in",
                  isPaused
                    ? "border-border opacity-65"
                    : due.isOverdue
                      ? "border-down/40"
                      : "border-border",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={cn(
                        "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 border",
                        isPaused
                          ? "bg-bg border-border text-muted"
                          : isIncome
                            ? "bg-up/10 border-up/25 text-up"
                            : due.isOverdue
                              ? "bg-down/10 border-down/25 text-down"
                              : "bg-accent/10 border-accent/25 text-accent",
                      )}
                    >
                      {isIncome ? (
                        <TrendingUp size={16} />
                      ) : due.isOverdue ? (
                        <AlertCircle size={16} />
                      ) : (
                        <Repeat size={16} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4
                        className="text-sm font-semibold text-ink truncate"
                        title={bill.name}
                      >
                        {bill.name}
                      </h4>
                      <p className="text-xs text-muted truncate mt-0.5">
                        {formatDueDate(bill.nextDueDate, lang)}
                        {" · "}
                        {account?.name || tr("No account", "بدون حساب")}
                      </p>
                    </div>
                  </div>

                  <div className="text-end flex-shrink-0">
                    <p
                      className={cn(
                        "text-base sm:text-lg font-bold tabular-nums ltr-nums leading-tight",
                        isPaused
                          ? "text-muted"
                          : isIncome
                            ? "text-up"
                            : "text-ink",
                        blur,
                      )}
                    >
                      {isIncome ? "+" : "-"}
                      {formatCurrency(bill.amount, currency)}
                    </p>
                    <p className="text-[11px] text-muted mt-0.5">
                      {bill.frequency === "monthly"
                        ? tr("Monthly", "شهري")
                        : tr("Yearly", "سنوي")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border flex-wrap">
                  <span
                    className={cn(
                      "text-xs font-semibold truncate",
                      due.textClass,
                    )}
                  >
                    {due.label}
                  </span>

                  <div className="flex items-center gap-1.5 flex-shrink-0 ms-auto">
                    <button
                      type="button"
                      onClick={() => markBillAsPaid(bill.id)}
                      disabled={isPaused}
                      aria-label={
                        isIncome
                          ? tr(`Mark ${bill.name} as received`, `تسجيل استلام ${bill.name}`)
                          : tr(`Mark ${bill.name} as paid`, `تسجيل دفع ${bill.name}`)
                      }
                      className={cn(
                        "inline-flex min-h-[38px] items-center justify-center rounded-xl border px-3 gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
                        isPaused
                          ? "opacity-40 cursor-not-allowed bg-bg text-muted border-border"
                          : due.isPaidThisCycle
                            ? "bg-bg hover:border-muted/40 text-muted hover:text-ink border-border"
                            : "bg-accent text-on-accent border-accent hover:opacity-90",
                      )}
                    >
                      <CheckCircle2 size={14} className="flex-shrink-0" />
                      <span>
                        {due.isPaidThisCycle
                          ? tr("Pay next", "دفع التالي")
                          : isIncome
                            ? tr("Receive", "استلام")
                            : tr("Pay", "دفع")}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(bill)}
                      aria-label={tr(`Edit ${bill.name}`, `تعديل ${bill.name}`)}
                      title={t("common.edit")}
                      className={iconBtn}
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleRecurringStatus(bill.id)}
                      aria-label={
                        isPaused
                          ? tr(`Resume ${bill.name}`, `استئناف ${bill.name}`)
                          : tr(`Pause ${bill.name}`, `إيقاف ${bill.name} مؤقتاً`)
                      }
                      title={isPaused ? tr("Resume", "استئناف") : tr("Pause", "إيقاف مؤقت")}
                      className={cn(
                        iconBtn,
                        isPaused && "border-accent/40 text-accent",
                      )}
                    >
                      {isPaused ? <Play size={14} /> : <Pause size={14} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(bill)}
                      aria-label={tr(`Delete ${bill.name}`, `حذف ${bill.name}`)}
                      title={t("common.delete")}
                      className={cn(iconBtn, "hover:text-down hover:border-down/40")}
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

      {/* Auto-Recurring Transaction Templates */}
      {recurringTxTemplates.length > 0 && (
        <Card className="space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-accent/10 border border-accent/25 text-accent flex items-center justify-center flex-shrink-0">
              <Repeat size={15} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-ink truncate">
                {tr(
                  `Auto-Recurring (${recurringTxTemplates.length})`,
                  `معاملات تلقائية (${recurringTxTemplates.length})`,
                )}
              </h3>
            </div>
          </div>

          <div className="divide-y divide-border">
            {recurringTxTemplates.map((tx) => {
              const acc = accounts.find((a) => a.id === tx.accountId);
              const cur = getAccountBalanceCurrency(acc);
              const freqLabel =
                tx.recurrenceFrequency === "daily"
                  ? tr("Daily", "يومي")
                  : tx.recurrenceFrequency === "weekly"
                    ? tr("Weekly", "أسبوعي")
                    : tx.recurrenceFrequency === "yearly"
                      ? tr("Yearly", "سنوي")
                      : tr("Monthly", "شهري");
              return (
                <div
                  key={tx.id}
                  className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink truncate">
                      {tx.note || translateCategory(tx.category, lang)}
                    </p>
                    <p className="text-xs text-muted truncate">
                      {freqLabel} · {acc?.name ?? tr("Account", "حساب")}
                      {tx.recurrenceEndDate
                        ? ` · ${tr("until", "حتى")} ${tx.recurrenceEndDate}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 flex-shrink-0">
                    <span
                      className={cn(
                        "text-sm font-bold tabular-nums ltr-nums",
                        tx.type === "income" ? "text-up" : "text-ink",
                        blur,
                      )}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatCurrency(tx.amount, cur)}
                    </span>
                    <button
                      type="button"
                      onClick={() => stopRecurringTransaction(tx.id)}
                      className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl text-xs font-semibold bg-down/10 hover:bg-down/20 text-down border border-down/30 transition-colors"
                      title={tr("Stop auto-repeating", "إيقاف التكرار التلقائي")}
                    >
                      <StopCircle size={13} />
                      <span>{tr("Stop", "إيقاف")}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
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
        <Modal
          isOpen={showModal}
          onClose={closeModal}
          title={
            editingBill
              ? tr(`Edit · ${editingBill.name}`, `تعديل · ${editingBill.name}`)
              : tr("Add recurring bill", "إضافة فاتورة متكررة")
          }
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-1 segmented-bar w-full">
              <button
                type="button"
                aria-pressed={type === "expense"}
                onClick={() => switchType("expense")}
                className={cn(
                  "segmented-tab",
                  type === "expense"
                    ? "bg-down text-on-accent"
                    : "segmented-tab-idle",
                )}
              >
                {tr("Expense / Bill", "مصروف / فاتورة")}
              </button>
              <button
                type="button"
                aria-pressed={type === "income"}
                onClick={() => switchType("income")}
                className={cn(
                  "segmented-tab",
                  type === "income"
                    ? "bg-up text-on-accent"
                    : "segmented-tab-idle",
                )}
              >
                {tr("Income / Salary", "دخل / راتب")}
              </button>
            </div>

            <Input
              label={tr("Name", "الاسم")}
              type="text"
              required
              placeholder={tr(
                "e.g. Fiber Internet, Gym Membership, Netflix",
                "مثال: إنترنت منزلي، اشتراك جيم، نتفلكس",
              )}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={tr("Amount", "المبلغ")}
                type="number"
                dir="ltr"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono font-bold"
              />
              <Select
                label={tr("Frequency", "التكرار")}
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as "monthly" | "yearly")
                }
                options={[
                  { value: "monthly", label: tr("Monthly", "شهري") },
                  { value: "yearly", label: tr("Yearly", "سنوي") },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label={tr("Category", "الفئة")}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                options={categoryList.map((c) => ({
                  value: c,
                  label: translateCategory(c, lang),
                }))}
              />
              <Select
                label={
                  type === "expense"
                    ? tr("Pay from account", "الدفع من حساب")
                    : tr("Deposit to account", "الإيداع في حساب")
                }
                value={accountId}
                required
                onChange={(e) => setAccountId(e.target.value)}
                options={accounts.map((a) => ({
                  value: a.id,
                  label: `${a.name} (${getAccountBalanceCurrency(a)})`,
                }))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={tr("Next due date", "تاريخ الاستحقاق القادم")}
                type="date"
                dir="ltr"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
              />
              <Select
                label={tr("Status", "الحالة")}
                value={status}
                onChange={(e) => setStatus(e.target.value as BillStatus)}
                options={[
                  { value: "active", label: t("common.active") },
                  { value: "paused", label: t("common.paused") },
                ]}
              />
            </div>

            {accounts.length === 0 && (
              <p className="text-xs text-down bg-down/10 border border-down/30 rounded-xl px-3 py-2">
                {tr(
                  "Create an account first, then you can attach recurring bills to it.",
                  "أنشئ حساباً أولاً لكي تتمكن من ربط الفواتير المتكررة به.",
                )}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
              <Button type="button" variant="ghost" onClick={closeModal}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={accounts.length === 0}>
                {editingBill
                  ? tr("Save changes", "حفظ التعديلات")
                  : tr("Add bill", "إضافة الفاتورة")}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
