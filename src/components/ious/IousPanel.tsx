import { useMemo, useState, type FormEvent } from "react";
import {
  Users2,
  Plus,
  CheckCircle2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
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
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60";

const DUE_TEXT_CLASS: Record<DueTone, string> = {
  overdue: "text-down",
  soon: "text-accent",
  normal: "text-muted",
  settled: "text-up",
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

function getDueStatus(
  iou: Iou,
  tr: (en: string, ar: string) => string,
  lang: "en" | "ar",
): { label: string; tone: DueTone } {
  if (iou.status === "settled") {
    return {
      label: iou.settledDate
        ? tr(
            `Settled · ${formatLocalDate(iou.settledDate, lang)}`,
            `مسدّد · ${formatLocalDate(iou.settledDate, lang)}`,
          )
        : tr("Settled", "مسدّد"),
      tone: "settled",
    };
  }
  if (!iou.dueDate) {
    return {
      label: tr("Pending", "معلّق"),
      tone: "normal",
    };
  }
  const days = daysUntil(iou.dueDate);
  if (days < 0) {
    return {
      label: tr(`Overdue ${Math.abs(days)}d`, `متأخر ${Math.abs(days)} يوم`),
      tone: "overdue",
    };
  }
  if (days === 0) return { label: tr("Due today", "مستحق اليوم"), tone: "overdue" };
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
  } = useStore();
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
    net > 0 ? "text-up" : net < 0 ? "text-down" : "text-ink";

  return (
    <div className="space-y-4">
      {/* Unified Summary Card */}
      <Card>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Lent", "لك عند الآخرين")}
            </p>
            <p
              className={cn(
                "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-up mt-1 leading-tight",
                blur,
              )}
            >
              +{formatCurrency(totalLent, "EGP")}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {tr("Borrowed", "عليك للآخرين")}
            </p>
            <p
              className={cn(
                "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-down mt-1 leading-tight",
                blur,
              )}
            >
              -{formatCurrency(totalBorrowed, "EGP")}
            </p>
          </div>
          <div className="min-w-0 col-span-2 sm:col-span-1 pt-3 sm:pt-0 border-t sm:border-t-0 border-border">
            <p className="text-xs font-medium text-muted">
              {tr("Net Position", "الصافي")}
            </p>
            <p
              className={cn(
                "text-lg sm:text-xl font-bold tabular-nums ltr-nums mt-1 leading-tight",
                netTone,
                blur,
              )}
            >
              {net > 0 ? "+" : net < 0 ? "-" : ""}
              {formatCurrency(Math.abs(net), "EGP")}
            </p>
          </div>
        </div>
      </Card>

      {/* Toolbar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={tr("Filter by type", "تصفية حسب النوع")}
            className="segmented-bar"
          >
            {(["all", "lent", "borrowed"] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                aria-pressed={filterType === tp}
                onClick={() => setFilterType(tp)}
                className={cn(
                  "segmented-tab px-3",
                  filterType === tp ? "segmented-tab-active" : "segmented-tab-idle",
                )}
              >
                <span>
                  {tp === "all"
                    ? tr("All", "الكل")
                    : tp === "lent"
                      ? tr("Lent", "أقرضت")
                      : tr("Borrowed", "اقترضت")}
                </span>
                <span
                  className={cn(
                    "font-mono text-[11px] tabular-nums ltr-nums",
                    filterType === tp ? "text-on-accent/80" : "text-muted",
                  )}
                >
                  {typeCounts[tp]}
                </span>
              </button>
            ))}
          </div>

          <Button
            size="sm"
            onClick={openAdd}
            icon={<Plus size={15} />}
            className="ms-auto flex-shrink-0"
          >
            {tr("Add IOU", "إضافة دين")}
          </Button>
        </div>

        <div
          className={cn(
            "flex items-center gap-1.5 overflow-x-auto py-0.5",
            HIDE_SCROLLBAR,
          )}
        >
          {(["all", "pending", "settled"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={statusFilter === s}
              onClick={() => setStatusFilter(s)}
              className={cn(
                statusFilter === s ? "chip-active" : "chip-idle",
                "flex-shrink-0",
              )}
            >
              {s === "pending"
                ? tr("Unpaid", "معلّق")
                : s === "settled"
                  ? tr("Settled", "مسدّد")
                  : tr("All", "الكل")}
            </button>
          ))}

          {people.length > 0 && (
            <>
              <span className="h-4 w-px bg-border flex-shrink-0 mx-1" aria-hidden="true" />
              {people.map((p) => {
                const selected = activePersonFilter === p.key;
                const personNet = roundMoney(p.net);
                return (
                  <button
                    key={p.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPersonFilter(selected ? null : p.key)}
                    className={cn(
                      selected ? "chip-active" : "chip-idle",
                      "flex-shrink-0",
                    )}
                  >
                    <span className="max-w-[7rem] truncate">{p.name}</span>
                    <span
                      className={cn(
                        "text-[11px] font-mono tabular-nums ltr-nums",
                        selected
                          ? "text-on-accent/90"
                          : personNet > 0
                            ? "text-up"
                            : personNet < 0
                              ? "text-down"
                              : "text-muted",
                        blur,
                      )}
                    >
                      {personNet > 0 ? "+" : personNet < 0 ? "-" : ""}
                      {formatCurrency(Math.abs(personNet), "").trim()}
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      </div>

      {filteredIous.length === 0 ? (
        <Card className="text-center py-10">
          <Users2
            size={30}
            className="mx-auto text-muted mb-2"
            aria-hidden="true"
          />
          {ious.length === 0 ? (
            <>
              <h3 className="text-sm font-semibold text-ink">
                {tr("No IOUs yet", "لا توجد ديون أو سلف بعد")}
              </h3>
              <p className="text-xs text-muted max-w-sm mx-auto mt-1 mb-4">
                {tr(
                  "Record money you lent or borrowed and settle it in one tap.",
                  "سجّل المبالغ التي أقرضتها أو اقترضتها وسوّها بضغطة واحدة.",
                )}
              </p>
              <Button
                size="sm"
                onClick={openAdd}
                icon={<Plus size={14} />}
                className="mx-auto"
              >
                {tr("Record first IOU", "سجّل أول دين")}
              </Button>
            </>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-ink">
                {pendingCount === 0 && !isFiltered
                  ? tr("All settled up", "كل الديون مسدّدة")
                  : tr("No IOUs match these filters", "لا توجد ديون مطابقة للفلاتر")}
              </h3>
              <p className="text-xs text-muted max-w-sm mx-auto mt-1 mb-4">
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
                  variant="secondary"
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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {filteredIous.map((iou) => {
            const account = accounts.find((a) => a.id === iou.accountId);
            const cur = getAccountBalanceCurrency(account);
            const isSettled = iou.status === "settled";
            const isLent = iou.type === "lent";
            const due = getDueStatus(iou, tr, lang);
            const initial =
              iou.personName.trim().charAt(0).toUpperCase() || "?";
            const hasPartial =
              !isSettled &&
              iou.originalAmount !== undefined &&
              iou.originalAmount > iou.amount;
            const settledPct =
              hasPartial && iou.originalAmount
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
                  "rounded-card bg-card border p-4 flex flex-col gap-3 transition-colors animate-fade-in",
                  isSettled
                    ? "opacity-75 border-border"
                    : due.tone === "overdue"
                      ? "border-down/40"
                      : "border-border",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      aria-hidden="true"
                      className={cn(
                        "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold border",
                        isLent
                          ? "bg-up/10 text-up border-up/25"
                          : "bg-down/10 text-down border-down/25",
                      )}
                    >
                      {initial}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-ink truncate">
                        {iou.personName}
                      </h4>
                      <p className="text-xs text-muted truncate mt-0.5">
                        {isLent ? tr("Lent", "أقرضت") : tr("Borrowed", "اقترضت")}
                        {" · "}
                        {iou.note || account?.name || tr("Account", "حساب")}
                      </p>
                    </div>
                  </div>

                  <div className="text-end flex-shrink-0">
                    <p
                      className={cn(
                        "text-base sm:text-lg font-bold tabular-nums ltr-nums leading-tight",
                        isLent ? "text-up" : "text-down",
                        blur,
                      )}
                    >
                      {isLent ? "+" : "-"}
                      {formatCurrency(iou.amount, cur)}
                    </p>
                    {hasPartial && iou.originalAmount && (
                      <p className={cn("text-xs text-muted tabular-nums ltr-nums mt-0.5", blur)}>
                        {tr("of", "من")} {formatCurrency(iou.originalAmount, cur)}
                      </p>
                    )}
                  </div>
                </div>

                {hasPartial && (
                  <div className="space-y-1">
                    <div className="h-[6px] rounded-full bg-border overflow-hidden">
                      <div
                        className="h-full rounded-full bg-up transition-all"
                        style={{ width: `${settledPct}%` }}
                      />
                    </div>
                    <p className="text-xs text-up tabular-nums">
                      {settledPct}% {tr("settled", "مسدّد")}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border flex-wrap">
                  <span className={cn("text-xs font-semibold truncate", DUE_TEXT_CLASS[due.tone])}>
                    {due.label}
                  </span>

                  <div className="flex items-center gap-1.5 flex-shrink-0 ms-auto">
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
                            "px-3 min-h-[38px] rounded-xl bg-accent text-on-accent border border-accent hover:opacity-90 text-xs font-semibold flex items-center gap-1.5 transition-opacity",
                            FOCUS_RING,
                          )}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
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
                            "w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-bg/50 border border-border text-muted hover:text-ink hover:border-muted/40 transition-colors",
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
                        "w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-bg/50 border border-border text-muted hover:text-down hover:border-down/40 transition-colors",
                        FOCUS_RING,
                      )}
                    >
                      <Trash2 size={14} aria-hidden="true" />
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
            className="grid grid-cols-2 gap-1 segmented-bar w-full"
          >
            <button
              type="button"
              aria-pressed={type === "lent"}
              onClick={() => setType("lent")}
              className={cn(
                "segmented-tab",
                FOCUS_RING,
                type === "lent"
                  ? "bg-up text-on-accent"
                  : "segmented-tab-idle",
              )}
            >
              {tr("I Lent Money", "أقرضت مالاً")}
            </button>
            <button
              type="button"
              aria-pressed={type === "borrowed"}
              onClick={() => setType("borrowed")}
              className={cn(
                "segmented-tab",
                FOCUS_RING,
                type === "borrowed"
                  ? "bg-down text-on-accent"
                  : "segmented-tab-idle",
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
              <p className="text-xs text-down bg-down/10 border border-down/30 rounded-xl px-3 py-2">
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
                className="input-base [&>option]:bg-card [&>option]:text-ink"
                required
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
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
            <label className="flex items-start gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={deductFromAccount}
                onChange={(e) => setDeductFromAccount(e.target.checked)}
                className="mt-0.5 rounded border-border bg-bg text-accent focus:ring-accent"
              />
              <span className="text-xs text-muted">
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
              variant="income"
              onClick={handleSettleSubmit}
              disabled={!resolvedSettleAccountId || !settleAmountValid}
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
                  "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 bg-bg",
                  settlingIou.type === "lent"
                    ? "border-up/35"
                    : "border-down/35",
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">
                    {settlingIou.personName}
                  </p>
                  <p className="text-xs text-muted">
                    {settlingIou.type === "lent"
                      ? tr("Pays you back", "يسدّد لك")
                      : tr("You pay back", "تسدّد له")}
                  </p>
                </div>
                <span
                  className={cn(
                    "font-bold tabular-nums ltr-nums text-sm flex-shrink-0",
                    settlingIou.type === "lent" ? "text-up" : "text-down",
                    blur,
                  )}
                >
                  {settlingIou.type === "lent" ? "+" : "-"}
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
                    className="text-xs font-semibold text-accent hover:underline"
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
                  <p className="text-xs text-down mt-1">
                    {tr("Enter an amount between 0.01 and", "أدخل مبلغاً بين 0.01 و")}{" "}
                    <span className="ltr-nums">
                      {formatCurrency(settlingIou.amount, settleCur)}
                    </span>
                    .
                  </p>
                )}
                {settleAmountValid && remainingAfter > 0 && (
                  <p className="text-xs text-muted mt-1">
                    {tr("Remaining after payment:", "الرصيد المتبقي:")}{" "}
                    <strong className={cn("text-ink tabular-nums ltr-nums", blur)}>
                      {formatCurrency(remainingAfter, settleCur)}
                    </strong>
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
                  className="input-base [&>option]:bg-card [&>option]:text-ink"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({getAccountBalanceCurrency(acc)})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted mt-1.5">
                  {tr(
                    "Logs a transaction and updates account balance automatically.",
                    "يُسجّل معاملة ويحدّث رصيد الحساب تلقائياً.",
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
          <p className="text-sm text-muted">
            {deletingIou.status === "pending"
              ? tr(
                  `Remove the ${deletingIou.type === "lent" ? "lent" : "borrowed"} record for ${deletingIou.personName}. You can also undo the balance change.`,
                  `حذف سجل ${deletingIou.type === "lent" ? "الإقراض" : "الاقتراض"} مع ${deletingIou.personName}. يمكنك أيضاً عكس تأثير الرصيد.`,
                )
              : tr(
                  `Remove the settled record for ${deletingIou.personName}. Past transactions stay in your history.`,
                  `حذف السجل المسدّد مع ${deletingIou.personName}. تبقى المعاملات السابقة في السجل.`,
                )}
          </p>
        )}
      </Modal>
    </div>
  );
}
