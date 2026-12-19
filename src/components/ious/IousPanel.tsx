import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Users2,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Pencil,
  Trash2,
  CalendarClock,
  CreditCard,
  Scale,
  X,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";

import {
  tryAmountInBase,
  formatCurrency,
  formatDate,
  getAccountBalanceCurrency,
  parseLocalDate,
  cn,
} from "../../lib/utils";
import type { Iou, IouType } from "../../types";
import { useT } from "../../lib/i18n";

type TypeFilter = "all" | IouType;
type StatusFilter = "pending" | "settled" | "all";
type DueTone = "overdue" | "soon" | "normal" | "settled";

const MS_PER_DAY = 864e5;
const SOON_THRESHOLD_DAYS = 7;

const HIDE_SCROLLBAR = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const FOCUS_RING =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60";

const DUE_TONE_CLASS: Record<DueTone, string> = {
  overdue: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  soon: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  normal: "bg-white/[0.05] text-white/50 border-white/[0.08]",
  settled: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
};

const personKey = (name?: string) => (name ?? "").trim().toLowerCase();

function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round(
    (parseLocalDate(dateStr).getTime() - today.getTime()) / MS_PER_DAY,
  );
}

function formatLocalDate(dateStr: string, lang: "en" | "ar"): string {
  const date = parseLocalDate(dateStr);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

function getDueBadge(
  iou: Iou,
  tr: (en: string, ar: string) => string,
  lang: "en" | "ar",
): { label: string; tone: DueTone } | null {
  if (iou.status === "settled") {
    return {
      label: iou.settledDate
        ? tr(
            `Settled ${formatLocalDate(iou.settledDate, lang)}`,
            `تمت التسوية ${formatLocalDate(iou.settledDate, lang)}`,
          )
        : tr("Settled", "تمت التسوية"),
      tone: "settled",
    };
  }
  if (!iou.dueDate) return null;
  const days = daysUntil(iou.dueDate);
  if (days < 0) {
    return {
      label: tr(`Overdue ${Math.abs(days)}d`, `متأخر ${Math.abs(days)} يوم`),
      tone: "overdue",
    };
  }
  if (days === 0) return { label: tr("Due today", "مستحق اليوم"), tone: "soon" };
  if (days <= SOON_THRESHOLD_DAYS)
    return {
      label: tr(`Due in ${days}d`, `خلال ${days} أيام`),
      tone: "soon",
    };
  return {
    label: tr(
      `Due ${formatLocalDate(iou.dueDate, lang)}`,
      `الاستحقاق ${formatLocalDate(iou.dueDate, lang)}`,
    ),
    tone: "normal",
  };
}

function compareIous(a: Iou, b: Iou): number {
  if (a.status !== b.status) return a.status === "pending" ? -1 : 1;
  if (a.status === "pending") {
    if (a.dueDate && b.dueDate) {
      const byDue = a.dueDate.localeCompare(b.dueDate);
      if (byDue !== 0) return byDue;
    } else if (a.dueDate) {
      return -1;
    } else if (b.dueDate) {
      return 1;
    }
    return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  }
  return (
    (b.settledDate ?? "").localeCompare(a.settledDate ?? "") ||
    (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
  );
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function MoneyValue({
  value,
  currency = "EGP",
  className,
}: {
  value: number;
  currency?: string;
  className?: string;
}) {
  return (
    <span className={cn("ltr-nums inline-flex items-baseline gap-1", className)}>
      <span className="text-[9px] sm:text-[10px] font-medium text-white/40">
        {currency}
      </span>
      <span>{formatCurrency(value, "").trim()}</span>
    </span>
  );
}

interface KpiProps {
  label: string;
  hint?: string;
  icon: ReactNode;
  iconClass: string;
  borderClass?: string;
  className?: string;
  title?: string;
  children: ReactNode;
}

function Kpi({
  label,
  hint,
  icon,
  iconClass,
  borderClass,
  className,
  title,
  children,
}: KpiProps) {
  return (
    <Card
      padding="sm"
      className={cn("p-2.5 sm:p-3.5 min-w-0", borderClass, className)}
      title={title}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="stat-label !tracking-wider text-[10px] sm:text-[11px] truncate">
          {label}
          {hint && (
            <span className="hidden lg:inline normal-case tracking-normal">
              {" "}
              · {hint}
            </span>
          )}
        </span>
        <span
          className={cn(
            "w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0",
            iconClass,
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <p className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums ltr-nums break-words leading-snug">
        {children}
      </p>
    </Card>
  );
}

export function IousPanel() {
  const {
    ious,
    accounts,
    exchangeRates,
    addIou,
    updateIou,
    deleteIou,
    settleIou,
    privacyMode,
  } = useStore(
    useShallow((s) => ({
      ious: s.ious,
      accounts: s.accounts,
      exchangeRates: s.exchangeRates,
      addIou: s.addIou,
      updateIou: s.updateIou,
      deleteIou: s.deleteIou,
      settleIou: s.settleIou,
      privacyMode: s.privacyMode,
    })),
  );
  const { t, tr, lang } = useT();

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingIou, setEditingIou] = useState<Iou | null>(null);
  const [filterType, setFilterType] = useState<TypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [personFilter, setPersonFilter] = useState<string | null>(null);

  const [personName, setPersonName] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<IouType>("lent");
  const [accountId, setAccountId] = useState(accounts[0]?.id || "");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [deductFromAccount, setDeductFromAccount] = useState(true);

  const [settlingIouId, setSettlingIouId] = useState<string | null>(null);
  const [settleAccountId, setSettleAccountId] = useState(accounts[0]?.id || "");
  const [settleAmountInput, setSettleAmountInput] = useState("");
  const [deletingIouId, setDeletingIouId] = useState<string | null>(null);

  const hasAccount = (id: string) => accounts.some((a) => a.id === id);
  const formAccountId = hasAccount(accountId)
    ? accountId
    : (accounts[0]?.id ?? "");
  const resolvedSettleAccountId = hasAccount(settleAccountId)
    ? settleAccountId
    : (accounts[0]?.id ?? "");

  const settlingIou = settlingIouId
    ? ious.find((i) => i.id === settlingIouId)
    : undefined;
  const deletingIou = deletingIouId
    ? ious.find((i) => i.id === deletingIouId)
    : undefined;

  const openAdd = () => {
    setEditingIou(null);
    setPersonName("");
    setAmount("");
    setType("lent");
    setAccountId(accounts[0]?.id || "");
    setDueDate("");
    setNote("");
    setDeductFromAccount(true);
    setShowAddModal(true);
  };

  const openEdit = (iou: Iou) => {
    setEditingIou(iou);
    setPersonName(iou.personName);
    setAmount(String(iou.amount));
    setType(iou.type);
    setAccountId(iou.accountId);
    setDueDate(iou.dueDate ?? "");
    setNote(iou.note ?? "");
    setShowAddModal(true);
  };

  const handleSaveIou = (e: FormEvent) => {
    e.preventDefault();
    const name = personName.trim();
    const parsedAmount = parseFloat(amount);
    if (!name || isNaN(parsedAmount) || parsedAmount <= 0 || !formAccountId)
      return;

    if (editingIou) {
      updateIou(editingIou.id, {
        personName: name,
        amount: parsedAmount,
        type,
        accountId: formAccountId,
        dueDate: dueDate || undefined,
        note: note.trim() || undefined,
      });
    } else {
      addIou(
        {
          personName: name,
          amount: parsedAmount,
          type,
          accountId: formAccountId,
          dueDate: dueDate || undefined,
          note: note.trim() || undefined,
        },
        deductFromAccount,
      );
      if (filterType !== "all" && filterType !== type) setFilterType("all");
      if (statusFilter === "settled") setStatusFilter("pending");
      setPersonFilter(null);
    }

    setEditingIou(null);
    setPersonName("");
    setAmount("");
    setNote("");
    setDueDate("");
    setShowAddModal(false);
  };

  const parsedSettleAmount = parseFloat(settleAmountInput);
  const settleAmountValid =
    !!settlingIou &&
    !isNaN(parsedSettleAmount) &&
    parsedSettleAmount > 0 &&
    parsedSettleAmount <= settlingIou.amount + 0.001;

  const handleSettleSubmit = () => {
    if (!settlingIou || !resolvedSettleAccountId || !settleAmountValid) return;
    const isFull = parsedSettleAmount >= settlingIou.amount - 0.001;
    settleIou(
      settlingIou.id,
      resolvedSettleAccountId,
      isFull ? undefined : parsedSettleAmount,
    );
    setSettlingIouId(null);
  };

  const openSettle = (iou: Iou) => {
    setSettlingIouId(iou.id);
    setSettleAccountId(iou.accountId);
    setSettleAmountInput(String(iou.amount));
  };

  const { totalLent, totalBorrowed, net, pendingCount, people } =
    useMemo(() => {
      let lent = 0;
      let borrowed = 0;
      let count = 0;
      const byPerson = new Map<
        string,
        { key: string; name: string; net: number }
      >();

      for (const i of ious) {
        if (i.status !== "pending") continue;
        count += 1;
        const acc = accounts.find((a) => a.id === i.accountId);
        const baseAmt = tryAmountInBase(i.amount, acc, exchangeRates);
        if (baseAmt === null) continue;
        const signed = i.type === "lent" ? baseAmt : -baseAmt;
        if (i.type === "lent") lent += baseAmt;
        else borrowed += baseAmt;

        const key = personKey(i.personName);
        const entry = byPerson.get(key) ?? {
          key,
          name: i.personName.trim(),
          net: 0,
        };
        entry.net += signed;
        byPerson.set(key, entry);
      }

      return {
        totalLent: lent,
        totalBorrowed: borrowed,
        net: roundMoney(lent - borrowed),
        pendingCount: count,
        people: [...byPerson.values()].sort(
          (a, b) => Math.abs(b.net) - Math.abs(a.net),
        ),
      };
    }, [ious, accounts, exchangeRates]);

  const activePersonFilter =
    personFilter && people.some((p) => p.key === personFilter)
      ? personFilter
      : null;

  const statusScoped = ious.filter(
    (i) => statusFilter === "all" || i.status === statusFilter,
  );
  const typeCounts = {
    all: statusScoped.length,
    lent: statusScoped.filter((i) => i.type === "lent").length,
    borrowed: statusScoped.filter((i) => i.type === "borrowed").length,
  };

  const filteredIous = statusScoped
    .filter((i) => filterType === "all" || i.type === filterType)
    .filter(
      (i) =>
        !activePersonFilter || personKey(i.personName) === activePersonFilter,
    )
    .sort(compareIous);

  const isFiltered =
    filterType !== "all" ||
    statusFilter !== "all" ||
    activePersonFilter !== null;

  const resetFilters = () => {
    setFilterType("all");
    setStatusFilter("all");
    setPersonFilter(null);
  };

  const blur = privacyMode && "privacy-blur";
  const netTone =
    net > 0 ? "text-emerald-400" : net < 0 ? "text-rose-400" : "text-white/70";

  const typeChipClass = (t: TypeFilter, active: boolean) =>
    cn(
      "px-2.5 sm:px-3 min-h-[32px] rounded-full text-xs font-semibold border whitespace-nowrap transition-all flex-shrink-0",
      FOCUS_RING,
      !active &&
        "bg-white/[0.03] border-white/[0.08] text-white/50 hover:text-white hover:bg-white/[0.07]",
      active && t === "all" && "bg-white/15 border-white/25 text-white",
      active &&
        t === "lent" &&
        "bg-emerald-500/20 border-emerald-500/40 text-emerald-200",
      active &&
        t === "borrowed" &&
        "bg-rose-500/20 border-rose-500/40 text-rose-200",
    );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
        <Kpi
          label={tr("Lent", "أقرضت")}
          hint={tr("others owe you", "لك عند الآخرين")}
          icon={<ArrowUpRight size={14} />}
          iconClass="bg-emerald-500/20 text-emerald-400"
          borderClass="border-emerald-500/20"
          title={tr("Pending money others owe you", "المبالغ المعلقة التي لك عند الآخرين")}
        >
          <span className={cn("text-emerald-400 ltr-nums", blur)}>
            {totalLent > 0 && "+"}
            <MoneyValue value={totalLent} />
          </span>
        </Kpi>
        <Kpi
          label={tr("Borrowed", "اقترضت")}
          hint={tr("you owe", "عليك للآخرين")}
          icon={<ArrowDownLeft size={14} />}
          iconClass="bg-rose-500/20 text-rose-400"
          borderClass="border-rose-500/20"
          title={tr("Pending money you owe others", "المبالغ المعلقة التي عليك للآخرين")}
        >
          <span className={cn("text-rose-400 ltr-nums", blur)}>
            {totalBorrowed > 0 && "-"}
            <MoneyValue value={totalBorrowed} />
          </span>
        </Kpi>
        <Kpi
          label={tr("Net", "الصافي")}
          icon={<Scale size={14} />}
          iconClass="bg-blue-500/20 text-blue-400"
          className="col-span-2 sm:col-span-1"
          title={tr(
            "Net position = lent − borrowed (pending only)",
            "صافي المركز = لك − عليك (المعلق فقط)",
          )}
        >
          <span className={cn("ltr-nums", netTone, blur)}>
            {net > 0 && "+"}
            {net < 0 && "-"}
            <MoneyValue value={net} />
          </span>
        </Kpi>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label={tr("Filter by type", "تصفية حسب النوع")}
            className={cn(
              "flex items-center gap-1.5 overflow-x-auto flex-1 min-w-0 py-0.5",
              HIDE_SCROLLBAR,
            )}
          >
            {(["all", "lent", "borrowed"] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                aria-pressed={filterType === tp}
                onClick={() => setFilterType(tp)}
                className={typeChipClass(tp, filterType === tp)}
              >
                <span>
                  {tp === "all"
                    ? tr("All", "الكل")
                    : tp === "lent"
                      ? tr("Lent", "أقرضت")
                      : tr("Borrowed", "اقترضت")}
                </span>
                <span className="ms-1.5 font-mono text-[10px] opacity-70 ltr-nums">
                  {typeCounts[tp]}
                </span>
              </button>
            ))}
          </div>

          <Button
            size="sm"
            onClick={openAdd}
            icon={<Plus size={15} />}
            className="bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-900/30 flex-shrink-0 min-h-[38px] focus:ring-indigo-400/50"
          >
            {tr("Add IOU", "إضافة دين")}
          </Button>
        </div>

        <div
          className={cn(
            "flex items-center gap-2 overflow-x-auto py-0.5",
            HIDE_SCROLLBAR,
          )}
        >
          <div
            role="group"
            aria-label={tr("Filter by status", "تصفية حسب الحالة")}
            className="flex items-center gap-1 bg-white/[0.04] p-0.5 rounded-xl border border-white/[0.06] flex-shrink-0"
          >
            {(["all", "pending", "settled"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statusFilter === s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "px-2.5 min-h-[28px] rounded-lg text-xs font-medium transition-all",
                  FOCUS_RING,
                  statusFilter === s
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-white/50 hover:text-white",
                )}
              >
                {s === "pending"
                  ? tr("Unpaid", "معلّق")
                  : s === "settled"
                    ? tr("Paid / Settled", "مسدّد")
                    : tr("All", "الكل")}
              </button>
            ))}
          </div>

          {people.length > 0 && (
            <>
              <span
                className="h-5 w-px bg-white/10 flex-shrink-0"
                aria-hidden="true"
              />
              <div
                role="group"
                aria-label={tr(
                  "Filter by person (net position)",
                  "تصفية حسب الشخص (صافي الرصيد)",
                )}
                className="flex items-center gap-1.5"
              >
                {people.map((p) => {
                  const selected = activePersonFilter === p.key;
                  const personNet = roundMoney(p.net);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      aria-pressed={selected}
                      title={`${p.name}: ${
                        personNet >= 0
                          ? tr("owes you", "مدين لك بـ")
                          : tr("you owe", "أنت مدين بـ")
                      } ${formatCurrency(personNet)}`}
                      onClick={() => setPersonFilter(selected ? null : p.key)}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 min-h-[28px] rounded-full border text-xs transition-all flex-shrink-0",
                        FOCUS_RING,
                        selected
                          ? "bg-indigo-500/20 border-indigo-400/40 text-white"
                          : "bg-white/[0.03] border-white/[0.08] text-white/60 hover:text-white hover:bg-white/[0.07]",
                      )}
                    >
                      <span className="max-w-[7rem] truncate font-medium">
                        {p.name}
                      </span>
                      <span
                        className={cn(
                          "font-mono text-[10px] tabular-nums ltr-nums",
                          personNet > 0 && "text-emerald-400",
                          personNet < 0 && "text-rose-400",
                          personNet === 0 && "text-white/40",
                          blur,
                        )}
                      >
                        {personNet > 0 && "+"}
                        {personNet < 0 && "-"}
                        {formatCurrency(personNet, "").trim()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {filteredIous.length === 0 ? (
        <Card padding="sm" className="text-center py-8 sm:py-10">
          <Users2
            size={30}
            className="mx-auto text-white/20 mb-2"
            aria-hidden="true"
          />
          {ious.length === 0 ? (
            <>
              <h3 className="text-sm font-semibold text-white">
                {tr("No IOUs yet", "لا توجد ديون أو سلف بعد")}
              </h3>
              <p className="text-xs text-white/40 max-w-sm mx-auto mt-1 mb-3">
                {tr(
                  "Record money you lent or borrowed and settle it in one tap when it is paid back.",
                  "سجّل المبالغ التي أقرضتها أو اقترضتها وسوّها بضغطة واحدة عند السداد.",
                )}
              </p>
              <Button
                size="sm"
                onClick={openAdd}
                icon={<Plus size={14} />}
                className="bg-indigo-600 hover:bg-indigo-500 text-white mx-auto"
              >
                {tr("Record first IOU", "سجّل أول دين")}
              </Button>
            </>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-white">
                {pendingCount === 0 && !isFiltered
                  ? tr("All settled up", "كل الديون مسدّدة")
                  : tr("No IOUs match these filters", "لا توجد ديون مطابقة للفلاتر")}
              </h3>
              <p className="text-xs text-white/40 max-w-sm mx-auto mt-1 mb-3">
                {pendingCount === 0 && !isFiltered
                  ? tr("Nothing is pending right now.", "لا توجد مبالغ معلّقة حالياً.")
                  : tr(
                      "Try a different type, status or person.",
                      "جرّب نوعاً أو حالة أو شخصاً آخر.",
                    )}
              </p>
              {isFiltered && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={resetFilters}
                  icon={<X size={14} />}
                  className="mx-auto"
                >
                  {tr("Reset filters", "إعادة ضبط الفلاتر")}
                </Button>
              )}
            </>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3">
          {filteredIous.map((iou) => {
            const account = accounts.find((a) => a.id === iou.accountId);
            const cur = getAccountBalanceCurrency(account);
            const isSettled = iou.status === "settled";
            const isLent = iou.type === "lent";
            const due = getDueBadge(iou, tr, lang);
            const initial =
              iou.personName.trim().charAt(0).toUpperCase() || "?";
            const hasPartial =
              !isSettled &&
              iou.originalAmount !== undefined &&
              iou.originalAmount > iou.amount;
            const settledPct = hasPartial && iou.originalAmount
              ? Math.min(
                  100,
                  Math.round(
                    ((iou.originalAmount - iou.amount) / iou.originalAmount) *
                      100,
                  ),
                )
              : 0;

            return (
              <article
                key={iou.id}
                title={tr(
                  `Created ${formatDate(iou.createdAt)}`,
                  `أُنشئ في ${formatDate(iou.createdAt)}`,
                )}
                className={cn(
                  "glass-card p-3.5 sm:p-4 flex flex-col gap-3 transition-colors duration-150 animate-fade-in",
                  "hover:border-white/[0.14]",
                  isSettled
                    ? "opacity-70 hover:opacity-100 border-emerald-500/20"
                    : due?.tone === "overdue"
                      ? "border-rose-500/30"
                      : isLent
                        ? "border-white/[0.08]"
                        : "border-rose-500/20",
                )}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    aria-hidden="true"
                    className={cn(
                      "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold border",
                      isLent
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-300 border-rose-500/30",
                    )}
                  >
                    {initial}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                      <h4 className="text-sm font-semibold text-white truncate max-w-full">
                        {iou.personName}
                      </h4>
                      <span
                        className={cn(
                          "px-1.5 py-px rounded text-[9px] font-bold uppercase tracking-wide border flex-shrink-0",
                          isLent
                            ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                            : "bg-rose-500/10 text-rose-300 border-rose-500/25",
                        )}
                      >
                        {isLent ? tr("Lent", "أقرضت") : tr("Borrowed", "اقترضت")}
                      </span>
                      <span
                        className={cn(
                          "px-1.5 py-px rounded text-[9px] font-bold uppercase tracking-wide border flex-shrink-0",
                          isSettled
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/35"
                            : "bg-amber-500/20 text-amber-300 border-amber-400/35",
                        )}
                      >
                        {isSettled
                          ? tr("✓ Paid / Settled", "✓ مسدّد")
                          : tr("● Unpaid", "● معلّق")}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "text-xs truncate mt-0.5",
                        iou.note ? "text-white/50" : "text-white/25 italic",
                      )}
                      title={iou.note}
                    >
                      {iou.note || tr("No note", "بدون ملاحظة")}
                    </p>
                  </div>

                  <div className="text-end flex-shrink-0">
                    <p
                      className={cn(
                        "text-sm sm:text-[15px] font-bold font-mono tabular-nums ltr-nums",
                        isLent ? "text-emerald-400" : "text-rose-400",
                        blur,
                      )}
                    >
                      {isLent ? "+" : "-"}
                      <MoneyValue value={iou.amount} currency={cur} />
                    </p>
                    {hasPartial && iou.originalAmount && (
                      <p className={cn("text-[10px] font-mono text-white/40", blur)}>
                        {tr("of", "من")}{" "}
                        <span className="ltr-nums">
                          {formatCurrency(iou.originalAmount, cur)}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                {hasPartial && (
                  <div className="space-y-1">
                    <div className="h-1 rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all"
                        style={{ width: `${settledPct}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-emerald-300/80 font-mono">
                      <span className="ltr-nums">{settledPct}%</span>{" "}
                      {tr("partially settled", "مسدّد جزئياً")}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] flex-wrap">
                  <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-white/40">
                    {due && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap flex-shrink-0",
                          DUE_TONE_CLASS[due.tone],
                        )}
                      >
                        {due.tone !== "settled" && (
                          <CalendarClock size={10} aria-hidden="true" />
                        )}
                        {due.tone === "settled" && (
                          <CheckCircle2 size={10} aria-hidden="true" />
                        )}
                        {due.label}
                      </span>
                    )}
                    <span
                      className="flex items-center gap-1 min-w-0"
                      title={
                        account
                          ? undefined
                          : tr("This account no longer exists", "هذا الحساب لم يعد موجوداً")
                      }
                    >
                      <CreditCard
                        size={11}
                        className="flex-shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {account?.name || tr("Unknown account", "حساب غير معروف")}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0 ms-auto">
                    {!isSettled && (
                      <>
                        <button
                          type="button"
                          onClick={() => openSettle(iou)}
                          aria-label={tr(
                            `Settle IOU with ${iou.personName}`,
                            `تسوية الدين مع ${iou.personName}`,
                          )}
                          className={cn(
                            "px-2.5 min-h-[36px] rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 active:bg-indigo-500/35 text-indigo-200 border border-indigo-400/35 text-xs font-semibold flex items-center gap-1 transition-all",
                            "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60",
                          )}
                        >
                          <CheckCircle2 size={13} aria-hidden="true" />
                          <span>{tr("Settle", "تسوية")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(iou)}
                          aria-label={tr(
                            `Edit IOU with ${iou.personName}`,
                            `تعديل الدين مع ${iou.personName}`,
                          )}
                          title={tr("Edit IOU", "تعديل الدين")}
                          className={cn(
                            "w-9 h-9 flex items-center justify-center rounded-lg text-white/45 hover:bg-white/10 hover:text-white transition-colors",
                            FOCUS_RING,
                          )}
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeletingIouId(iou.id)}
                      aria-label={tr(
                        `Delete IOU with ${iou.personName}`,
                        `حذف الدين مع ${iou.personName}`,
                      )}
                      title={tr("Delete record", "حذف السجل")}
                      className={cn(
                        "w-9 h-9 flex items-center justify-center rounded-lg text-white/40 hover:bg-rose-500/15 hover:text-rose-400 active:bg-rose-500/25 transition-colors",
                        "focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60",
                      )}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditingIou(null);
        }}
        title={
          editingIou
            ? tr(`Edit IOU · ${editingIou.personName}`, `تعديل دين · ${editingIou.personName}`)
            : tr("Record IOU", "تسجيل دين أو سلفة")
        }
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setShowAddModal(false);
                setEditingIou(null);
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="iou-form"
              disabled={accounts.length === 0}
              className="bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              {editingIou
                ? tr("Save Changes", "حفظ التعديلات")
                : tr("Save Record", "حفظ السجل")}
            </Button>
          </div>
        }
      >
        <form id="iou-form" onSubmit={handleSaveIou} className="space-y-4">
          <div
            role="group"
            aria-label={tr("IOU type", "نوع الدين")}
            className="grid grid-cols-2 gap-2 bg-white/[0.05] p-1 rounded-xl"
          >
            <button
              type="button"
              aria-pressed={type === "lent"}
              onClick={() => setType("lent")}
              className={cn(
                "py-2.5 rounded-lg text-xs font-semibold transition-all",
                FOCUS_RING,
                type === "lent"
                  ? "bg-emerald-600 text-white shadow-md"
                  : "text-white/50 hover:text-white",
              )}
            >
              {tr("I Lent Money", "أقرضت مالاً")}
            </button>
            <button
              type="button"
              aria-pressed={type === "borrowed"}
              onClick={() => setType("borrowed")}
              className={cn(
                "py-2.5 rounded-lg text-xs font-semibold transition-all",
                FOCUS_RING,
                type === "borrowed"
                  ? "bg-rose-600 text-white shadow-md"
                  : "text-white/50 hover:text-white",
              )}
            >
              {tr("I Borrowed Money", "اقترضت مالاً")}
            </button>
          </div>

          <div>
            <label htmlFor="iou-person" className="label-base">
              {tr("Person / Counterparty", "الشخص / الطرف الآخر")}
            </label>
            <input
              id="iou-person"
              type="text"
              required
              placeholder={tr("e.g. Ahmed Tarek, Omar Adel", "مثال: أحمد طارق، عمر عادل")}
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              className="input-base"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="iou-amount" className="label-base">
                {tr("Amount", "المبلغ")} (
                {getAccountBalanceCurrency(
                  accounts.find((a) => a.id === formAccountId),
                )}
                )
              </label>
              <input
                id="iou-amount"
                type="number"
                dir="ltr"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input-base font-mono font-bold"
              />
            </div>
            <div>
              <label htmlFor="iou-due" className="label-base">
                {tr("Due Date (Optional)", "تاريخ السداد (اختياري)")}
              </label>
              <input
                id="iou-due"
                type="date"
                dir="ltr"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="input-base"
              />
            </div>
          </div>

          <div>
            <label htmlFor="iou-account" className="label-base">
              {tr("Linked Account", "الحساب المرتبط")}
            </label>
            {accounts.length === 0 ? (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                {tr(
                  "Add an account first to record an IOU.",
                  "أضف حساباً أولاً لتتمكن من تسجيل دين.",
                )}
              </p>
            ) : (
              <select
                id="iou-account"
                value={formAccountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="input-base"
                required
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id} className="bg-[#111827]">
                    {acc.name} ({getAccountBalanceCurrency(acc)})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label htmlFor="iou-note" className="label-base">
              {tr("Note / Reason", "ملاحظة / السبب")}
            </label>
            <input
              id="iou-note"
              type="text"
              placeholder={tr("e.g. Dinner split, emergency loan", "مثال: تقسيم فاتورة، سلفة طارئة")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input-base"
            />
          </div>

          {!editingIou && (
            <label className="flex items-start gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={deductFromAccount}
                onChange={(e) => setDeductFromAccount(e.target.checked)}
                className="mt-0.5 rounded border-white/20 bg-white/10 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-xs text-white/70">
                {type === "lent"
                  ? tr(
                      "Deduct money from account now (keeps account balance accurate)",
                      "خصم المبلغ من الحساب الآن (للحفاظ على دقة الرصيد)",
                    )
                  : tr(
                      "Add borrowed cash to account balance now",
                      "إضافة المبلغ المقترض إلى رصيد الحساب الآن",
                    )}
              </span>
            </label>
          )}
        </form>
      </Modal>

      <Modal
        isOpen={!!settlingIou}
        onClose={() => setSettlingIouId(null)}
        title={tr("Settle IOU", "تسوية الدين")}
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setSettlingIouId(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleSettleSubmit}
              disabled={!resolvedSettleAccountId || !settleAmountValid}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              {settlingIou &&
              settleAmountValid &&
              parsedSettleAmount < settlingIou.amount - 0.001
                ? tr("Record Partial Payment", "تسجيل دفعة جزئية")
                : tr("Confirm Full Settlement", "تأكيد التسوية الكاملة")}
            </Button>
          </div>
        }
      >
        {settlingIou && (() => {
          const settleCur = getAccountBalanceCurrency(
            accounts.find((a) => a.id === settlingIou.accountId),
          );
          const remainingAfter = settleAmountValid
            ? Math.max(0, roundMoney(settlingIou.amount - parsedSettleAmount))
            : settlingIou.amount;
          return (
            <div className="space-y-4">
              <div
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5",
                  settlingIou.type === "lent"
                    ? "bg-emerald-500/10 border-emerald-500/25"
                    : "bg-rose-500/10 border-rose-500/25",
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {settlingIou.personName}
                  </p>
                  <p className="text-xs text-white/50">
                    {settlingIou.type === "lent"
                      ? tr("Pays you back", "يسدّد لك")
                      : tr("You pay back", "تسدّد له")}
                  </p>
                </div>
                <span
                  className={cn(
                    "font-mono font-bold tabular-nums ltr-nums text-sm flex-shrink-0",
                    settlingIou.type === "lent"
                      ? "text-emerald-400"
                      : "text-rose-400",
                    blur,
                  )}
                >
                  {formatCurrency(settlingIou.amount, settleCur)}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="iou-settle-amount" className="label-base !mb-0">
                    {tr(
                      `Amount to Settle (${settleCur})`,
                      `مبلغ التسوية (${settleCur})`,
                    )}
                  </label>
                  <button
                    type="button"
                    onClick={() => setSettleAmountInput(String(settlingIou.amount))}
                    className="text-[11px] font-semibold text-blue-400 hover:text-blue-300"
                  >
                    {tr("Full amount", "المبلغ بالكامل")}
                  </button>
                </div>
                <input
                  id="iou-settle-amount"
                  type="number"
                  dir="ltr"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max={settlingIou.amount}
                  value={settleAmountInput}
                  onChange={(e) => setSettleAmountInput(e.target.value)}
                  className="input-base font-mono font-bold"
                />
                {!settleAmountValid && (
                  <p className="text-[11px] text-rose-400 mt-1">
                    {tr("Enter an amount between 0.01 and", "أدخل مبلغاً بين 0.01 و")}{" "}
                    <span className="ltr-nums">
                      {formatCurrency(settlingIou.amount, settleCur)}
                    </span>
                    .
                  </p>
                )}
                {settleAmountValid && remainingAfter > 0 && (
                  <p className="text-[11px] text-amber-300/90 mt-1">
                    {tr(
                      "Partial payment — remaining balance will be",
                      "دفعة جزئية — الرصيد المتبقي سيكون",
                    )}{" "}
                    <strong className={cn("font-mono ltr-nums", blur)}>
                      {formatCurrency(remainingAfter, settleCur)}
                    </strong>
                    .
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="iou-settle-account" className="label-base">
                  {settlingIou.type === "lent"
                    ? tr("Deposit into account", "الإيداع في حساب")
                    : tr("Pay from account", "الدفع من حساب")}
                </label>
                <select
                  id="iou-settle-account"
                  value={resolvedSettleAccountId}
                  onChange={(e) => setSettleAccountId(e.target.value)}
                  className="input-base"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id} className="bg-[#111827]">
                      {acc.name} ({getAccountBalanceCurrency(acc)})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-white/40 mt-1.5">
                  {tr(
                    "A transaction is logged and the account balance updates automatically.",
                    "سيتم تسجيل معاملة وتحديث رصيد الحساب تلقائياً.",
                  )}
                </p>
              </div>
            </div>
          );
        })()}
      </Modal>

      <Modal
        isOpen={!!deletingIou}
        onClose={() => setDeletingIouId(null)}
        title={tr("Delete IOU?", "حذف الدين؟")}
        size="sm"
        footer={
          <div className="flex flex-col gap-2">
            {deletingIou?.status === "pending" && (
              <Button
                variant="danger"
                onClick={() => {
                  deleteIou(deletingIou.id, true);
                  setDeletingIouId(null);
                }}
              >
                {tr("Delete & undo balance changes", "حذف وعكس تأثير الرصيد")}
              </Button>
            )}
            <Button
              variant={deletingIou?.status === "pending" ? "ghost" : "danger"}
              onClick={() => {
                if (deletingIou) deleteIou(deletingIou.id, false);
                setDeletingIouId(null);
              }}
            >
              {deletingIou?.status === "pending"
                ? tr("Delete record only", "حذف السجل فقط")
                : t("common.delete")}
            </Button>
            <Button variant="ghost" onClick={() => setDeletingIouId(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        {deletingIou && (
          <p className="text-sm text-white/60">
            {deletingIou.status === "pending"
              ? tr(
                  `Remove the ${deletingIou.type === "lent" ? "lent" : "borrowed"} record for ${deletingIou.personName}. You can also reverse the transaction that was logged when it was created, restoring your account balance.`,
                  `حذف سجل ${deletingIou.type === "lent" ? "الإقراض" : "الاقتراض"} مع ${deletingIou.personName}. يمكنك أيضاً عكس المعاملة المسجلة عند الإنشاء لاستعادة رصيد حسابك.`,
                )
              : tr(
                  `Remove the settled record for ${deletingIou.personName}. Its transactions stay in your history so your balances remain correct.`,
                  `حذف السجل المسدّد مع ${deletingIou.personName}. تبقى المعاملات في السجل للحفاظ على دقة أرصدتك.`,
                )}
          </p>
        )}
      </Modal>
    </div>
  );
}
