import { useMemo, useState, type FormEvent } from "react";
import { Users2, Plus, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { tryAmountInBase, formatCurrency, cn } from "../../lib/utils";
import type { Iou, IouType } from "../../types";
import { useT } from "../../lib/i18n";
import {
  FOCUS_RING,
  HIDE_SCROLLBAR,
  compareIous,
  personKey,
  roundMoney,
  type StatusFilter,
  type TypeFilter,
} from "./iouUtils";
import { IouRowCard } from "./IouRowCard";
import { IouSummaryRow } from "./IouSummaryRow";
import { IouFormModal } from "./IouFormModal";
import { IouSettleModal } from "./IouSettleModal";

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
  const { t, tr } = useT();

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

  const typeChipClass = (tp: TypeFilter, active: boolean) =>
    cn(
      "px-2.5 sm:px-3 min-h-[32px] rounded-full text-xs font-semibold border whitespace-nowrap transition-all flex-shrink-0",
      FOCUS_RING,
      !active &&
        "bg-white/[0.03] border-white/[0.08] text-white/50 hover:text-white hover:bg-white/[0.07]",
      active && tp === "all" && "bg-white/15 border-white/25 text-white",
      active &&
        tp === "lent" &&
        "bg-emerald-500/20 border-emerald-500/40 text-emerald-200",
      active &&
        tp === "borrowed" &&
        "bg-rose-500/20 border-rose-500/40 text-rose-200",
    );

  return (
    <div className="space-y-3">
      <IouSummaryRow
        totalLent={totalLent}
        totalBorrowed={totalBorrowed}
        net={net}
        blur={blur}
      />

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
          {filteredIous.map((iou) => (
            <IouRowCard
              key={iou.id}
              iou={iou}
              account={accounts.find((a) => a.id === iou.accountId)}
              blur={blur}
              onSettle={openSettle}
              onEdit={openEdit}
              onDelete={setDeletingIouId}
            />
          ))}
        </div>
      )}

      <IouFormModal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditingIou(null);
        }}
        editingIou={editingIou}
        accounts={accounts}
        type={type}
        setType={setType}
        personName={personName}
        setPersonName={setPersonName}
        amount={amount}
        setAmount={setAmount}
        dueDate={dueDate}
        setDueDate={setDueDate}
        formAccountId={formAccountId}
        setAccountId={setAccountId}
        note={note}
        setNote={setNote}
        deductFromAccount={deductFromAccount}
        setDeductFromAccount={setDeductFromAccount}
        onSubmit={handleSaveIou}
      />

      <IouSettleModal
        settlingIou={settlingIou}
        onClose={() => setSettlingIouId(null)}
        accounts={accounts}
        resolvedSettleAccountId={resolvedSettleAccountId}
        setSettleAccountId={setSettleAccountId}
        settleAmountInput={settleAmountInput}
        setSettleAmountInput={setSettleAmountInput}
        parsedSettleAmount={parsedSettleAmount}
        settleAmountValid={settleAmountValid}
        blur={blur}
        onSubmit={handleSettleSubmit}
      />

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
