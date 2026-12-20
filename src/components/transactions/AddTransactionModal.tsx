import { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Plus,
  Check,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import {
  type TransactionType,
  type Transaction,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  CATEGORY_COLORS,
  DEFAULT_ACCOUNT_COLOR,
} from "../../types";
import {
  todayISO,
  cn,
  getAccountBalanceCurrency,
  getCurrencySymbol,
  convertTransferAmount,
  normalizeDigits,
} from "../../lib/utils";
import { translateCategory, useT } from "../../lib/i18n";
import { type TxFormData, DEFAULT_TX_FORM, validateTxForm, buildTxPayload } from "./txFormHelpers";
import { TransferFieldsSection } from "./TransferFieldsSection";
import { RecurrenceFieldsSection } from "./RecurrenceFieldsSection";
import { QuickFillBar } from "./QuickFillBar";
import { TagChipsInput } from "./TagChipsInput";
import { extractUniqueTags } from "../../lib/tags";

interface Props {
  initialType?: TransactionType;
  editTransaction?: Transaction | null;
  onClose?: () => void;
  autoOpen?: boolean;
}

export function AddTransactionModal({
  initialType = "expense",
  editTransaction,
  onClose,
  autoOpen = false,
}: Props) {
  const {
    accounts,
    transactions,
    customCategories,
    exchangeRates,
    privacyMode,
    addTransaction,
    updateTransaction,
  } = useStore(
    useShallow((s) => ({
      accounts: s.accounts,
      transactions: s.transactions,
      customCategories: s.customCategories,
      exchangeRates: s.exchangeRates,
      privacyMode: s.privacyMode,
      addTransaction: s.addTransaction,
      updateTransaction: s.updateTransaction,
    })),
  );
  const { t, tr, lang } = useT();
  const [isOpen, setIsOpen] = useState(autoOpen);
  const [toAmountEdited, setToAmountEdited] = useState(false);
  const [form, setForm] = useState<TxFormData>({
    ...DEFAULT_TX_FORM,
    type: initialType,
    accountId: accounts[0]?.id ?? "",
  });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const amountInputRef = useRef<HTMLInputElement>(null);

  const isEditMode = !!editTransaction;

  const customCatsForType = useMemo(
    () => (form.type === "transfer" ? [] : customCategories.filter((c) => c.type === form.type)),
    [customCategories, form.type],
  );

  const allCategories = useMemo(() => {
    const base = form.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    return Array.from(new Set([...base, ...customCatsForType.map((c) => c.name)]));
  }, [form.type, customCatsForType]);

  // Compute Top 5 most-used categories dynamically
  const topCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === form.type && tx.category && tx.category !== "Transfer") {
        counts[tx.category] = (counts[tx.category] ?? 0) + 1;
      }
    }
    const sorted = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([cat]) => cat);

    const combined = Array.from(
      new Set([...sorted, ...customCatsForType.map((c) => c.name), ...allCategories]),
    );
    return combined.slice(0, 6);
  }, [transactions, form.type, customCatsForType, allCategories]);

  useEffect(() => {
    if (editTransaction) {
      setForm({
        type: editTransaction.type,
        amount: String(editTransaction.amount),
        toAmount: editTransaction.toAmount !== undefined ? String(editTransaction.toAmount) : "",
        category: editTransaction.category,
        note: editTransaction.note,
        date: editTransaction.date,
        accountId: editTransaction.accountId,
        toAccountId: editTransaction.toAccountId ?? "",
        isRecurring: editTransaction.isRecurring ?? false,
        recurrenceFrequency: editTransaction.recurrenceFrequency ?? "monthly",
        recurrenceEndDate: editTransaction.recurrenceEndDate ?? "",
        tags: editTransaction.tags ?? [],
        hasReceipt: editTransaction.hasReceipt,
      });
      setToAmountEdited(editTransaction.toAmount !== undefined);
      setErrors({});
      setIsOpen(true);
    }
  }, [editTransaction]);

  // Set default category on type change if none selected
  useEffect(() => {
    if (form.type !== "transfer" && !form.category && topCategories.length > 0) {
      setForm((prev) => ({ ...prev, category: topCategories[0] }));
    }
  }, [topCategories, form.category, form.type]);

  // Focus amount input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        amountInputRef.current?.focus();
        amountInputRef.current?.select();
      }, 100);
    }
  }, [isOpen]);

  const selectedAccount = accounts.find((a) => a.id === form.accountId);
  const destinationAccount = accounts.find((a) => a.id === form.toAccountId);
  const displayCurrency = getAccountBalanceCurrency(selectedAccount);
  const destCurrency = getAccountBalanceCurrency(destinationAccount);
  const isCrossCurrencyTransfer =
    form.type === "transfer" &&
    !!selectedAccount &&
    !!destinationAccount &&
    displayCurrency !== destCurrency;

  // Auto-calculate destination amount for cross-currency transfers unless user customized it
  useEffect(() => {
    if (!isCrossCurrencyTransfer || toAmountEdited) return;
    const amt = Number(normalizeDigits(form.amount));
    if (!form.amount || isNaN(amt) || amt <= 0) {
      setForm((prev) => (prev.toAmount ? { ...prev, toAmount: "" } : prev));
      return;
    }
    const converted = convertTransferAmount(
      amt,
      selectedAccount,
      destinationAccount,
      exchangeRates,
    );
    setForm((prev) => ({
      ...prev,
      toAmount: Number.isFinite(converted) ? String(converted) : "",
    }));
  }, [
    isCrossCurrencyTransfer,
    toAmountEdited,
    form.amount,
    selectedAccount,
    destinationAccount,
    exchangeRates,
  ]);

  // Compute available balance for warnings / validation
  const availableBalance = useMemo(() => {
    if (!selectedAccount) return null;
    let available = selectedAccount.balance;
    if (
      isEditMode &&
      editTransaction &&
      editTransaction.accountId === form.accountId &&
      (editTransaction.type === "expense" || editTransaction.type === "transfer")
    ) {
      available += editTransaction.amount;
    }
    return available;
  }, [selectedAccount, isEditMode, editTransaction, form.accountId]);

  const isCreditCardOverBalance =
    (form.type === "expense" || form.type === "transfer") &&
    selectedAccount?.type === "card" &&
    availableBalance !== null &&
    Number(normalizeDigits(form.amount)) > availableBalance;

  const open = () => {
    setForm({
      ...DEFAULT_TX_FORM,
      type: initialType,
      date: todayISO(),
      accountId: accounts[0]?.id ?? "",
      category: (initialType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)[0],
    });
    setToAmountEdited(false);
    setErrors({});
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    onClose?.();
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const validationErrors = validateTxForm({
      form,
      isCrossCurrencyTransfer,
      selectedAccount,
      availableBalance,
      displayCurrency,
      tr,
    });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const txData = buildTxPayload(form, isCrossCurrencyTransfer);
    if (isEditMode && editTransaction) {
      updateTransaction(editTransaction.id, txData);
    } else {
      addTransaction(txData);
    }
    handleClose();
  };

  const getCategorySwatch = (cat: string) => {
    const custom = customCategories.find((c) => c.name === cat);
    return custom?.color ?? CATEGORY_COLORS[cat] ?? DEFAULT_ACCOUNT_COLOR;
  };

  const existingTags = useMemo(() => extractUniqueTags(transactions), [transactions]);

  return (
    <>
      {!isEditMode && !autoOpen && (
        <Button icon={<Plus size={16} />} onClick={open}>
          <span className="hidden xs:inline">{tr("Add Transaction", "إضافة معاملة")}</span>
          <span className="xs:hidden">{tr("Add", "إضافة")}</span>
        </Button>
      )}

      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        title={
          isEditMode
            ? tr("Edit Transaction", "تعديل المعاملة")
            : tr("Quick Add Transaction", "إضافة معاملة سريعة")
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isEditMode && (
            <QuickFillBar
              accounts={accounts}
              customCategories={customCategories}
              onApply={(parsed) => {
                setForm((prev) => ({
                  ...prev,
                  type: parsed.type,
                  amount: String(parsed.amount),
                  category: parsed.category,
                  accountId: parsed.accountId ?? prev.accountId,
                  note: parsed.note,
                }));
                setErrors({});
              }}
            />
          )}
          {/* 1. Transaction Type Switcher */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 bg-ink/[0.04] p-1 rounded-2xl border border-border">
            <button
              type="button"
              onClick={() => setForm({ ...form, type: "expense", category: EXPENSE_CATEGORIES[0] })}
              className={cn(
                "flex items-center justify-center gap-1.5 py-2.5 min-h-[42px] rounded-xl text-xs font-bold transition-all",
                form.type === "expense"
                  ? "bg-rose-600 text-white shadow-lg shadow-rose-900/40"
                  : "text-muted hover:text-ink",
              )}
            >
              <ArrowUpRight size={15} />
              <span>{tr("Expense", "مصروف")}</span>
            </button>

            <button
              type="button"
              onClick={() => setForm({ ...form, type: "income", category: INCOME_CATEGORIES[0] })}
              className={cn(
                "flex items-center justify-center gap-1.5 py-2.5 min-h-[42px] rounded-xl text-xs font-bold transition-all",
                form.type === "income"
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/40"
                  : "text-muted hover:text-ink",
              )}
            >
              <ArrowDownLeft size={15} />
              <span>{tr("Income", "دخل")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setToAmountEdited(false);
                setForm({ ...form, type: "transfer", category: "Transfer" });
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 py-2.5 min-h-[42px] rounded-xl text-xs font-bold transition-all",
                form.type === "transfer"
                  ? "bg-sky-600 text-white shadow-lg shadow-sky-900/40"
                  : "text-muted hover:text-ink",
              )}
            >
              <ArrowLeftRight size={15} />
              <span>{tr("Transfer", "تحويل")}</span>
            </button>
          </div>

          {/* 2. Massive Centered Amount Input */}
          <div className="bg-gradient-to-b from-ink/[0.04] to-ink/[0.01] rounded-3xl p-4 sm:p-5 border border-border text-center relative overflow-hidden">
            <div className="text-[10px] uppercase font-bold tracking-widest text-muted mb-1">
              {tr(`Amount (${displayCurrency})`, `المبلغ (${displayCurrency})`)}
            </div>

            <div dir="ltr" className="flex items-center justify-center gap-1.5">
              <span className="text-xl sm:text-3xl font-extrabold text-muted">
                {getCurrencySymbol(displayCurrency)}
              </span>
              <input
                ref={amountInputRef}
                type="number"
                step="any"
                inputMode="decimal"
                placeholder="0"
                value={form.amount}
                onChange={(e) => {
                  setForm({ ...form, amount: normalizeDigits(e.target.value) });
                  if (errors.amount) setErrors({ ...errors, amount: undefined });
                }}
                className={cn(
                  "text-3xl sm:text-5xl font-black font-mono tracking-tight tabular-nums bg-transparent text-ink text-center focus:outline-none w-full max-w-[240px] placeholder-muted",
                  form.type === "income"
                    ? "text-emerald-400"
                    : form.type === "expense"
                      ? "text-rose-400"
                      : "text-sky-400",
                )}
              />
            </div>

            {errors.amount && (
              <p className="text-xs text-rose-400 font-medium mt-1.5">{errors.amount}</p>
            )}
            {!errors.amount && isCreditCardOverBalance && (
              <p className="text-[11px] text-amber-300 font-medium mt-1.5 inline-flex items-center gap-1">
                <AlertTriangle size={12} />
                {tr(
                  "Exceeds current credit card balance — balance will go negative.",
                  "يتجاوز الرصيد الحالي لبطاقة الائتمان — سيصبح الرصيد سالباً.",
                )}
              </p>
            )}
          </div>

          {/* 3. Quick Account Switcher Horizontal Pills */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                {form.type === "transfer" ? tr("From Account", "من حساب") : tr("Account", "الحساب")}
              </span>
              {selectedAccount && (
                <span
                  className={cn(
                    "text-[11px] text-muted font-mono tabular-nums ltr-nums",
                    privacyMode && "privacy-blur",
                  )}
                >
                  {tr("Avail:", "المتاح:")} {displayCurrency}{" "}
                  {selectedAccount.balance.toLocaleString("en-US", {
                    maximumFractionDigits: 2,
                  })}
                </span>
              )}
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1.5 scrollbar-thin">
              {accounts.map((acc) => {
                const isSelected = form.accountId === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setToAmountEdited(false);
                      setForm({ ...form, accountId: acc.id });
                    }}
                    className={cn(
                      "px-3 py-2 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all flex-shrink-0 border",
                      isSelected
                        ? "bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-900/40"
                        : "bg-ink/[0.04] text-muted hover:text-ink border-border",
                    )}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: acc.color }} />
                    <span>{acc.name}</span>
                    {isSelected && <Check size={12} strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
            {errors.accountId && <p className="text-xs text-rose-400 mt-1">{errors.accountId}</p>}
          </div>

          {/* Destination Account for Transfers */}
          {form.type === "transfer" && (
            <TransferFieldsSection
              accounts={accounts}
              sourceAccountId={form.accountId}
              toAccountId={form.toAccountId}
              onSelectDestination={(id) => {
                setToAmountEdited(false);
                setForm({ ...form, toAccountId: id });
              }}
              isCrossCurrencyTransfer={isCrossCurrencyTransfer}
              displayCurrency={displayCurrency}
              destCurrency={destCurrency}
              toAmount={form.toAmount}
              onToAmountChange={(val) => {
                setToAmountEdited(true);
                setForm({ ...form, toAmount: val });
                if (errors.toAmount) setErrors({ ...errors, toAmount: undefined });
              }}
              toAccountError={errors.toAccountId}
              toAmountError={errors.toAmount}
            />
          )}

          {/* 4. Top Most-Used Category Pills */}
          {form.type !== "transfer" && (
            <div>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <span className="text-[11px] font-semibold text-muted uppercase tracking-wider flex items-center gap-1">
                  <Sparkles size={11} className="text-blue-400" />
                  <span>{tr("Top Categories", "أكثر الفئات استخداماً")}</span>
                </span>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="bg-transparent text-[11px] text-blue-400 font-semibold focus:outline-none cursor-pointer max-w-[160px] truncate"
                  aria-label={tr("All categories", "كل الفئات")}
                >
                  <option value="" disabled className="bg-card text-ink">
                    {tr("More Categories...", "فئات أخرى...")}
                  </option>
                  {allCategories.map((c) => (
                    <option key={c} value={c} className="bg-card text-ink">
                      {translateCategory(c, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {topCategories.map((cat) => {
                  const isSelected = form.category === cat;
                  const catColor = getCategorySwatch(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setForm({ ...form, category: cat })}
                      className={cn(
                        "px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-semibold transition-all border inline-flex items-center gap-1.5",
                        isSelected
                          ? "bg-ink/[0.08] text-ink shadow-sm ring-1 ring-ink/25 font-bold"
                          : "bg-ink/[0.04] text-muted hover:text-ink border-border",
                      )}
                      style={{ borderColor: isSelected ? catColor : undefined }}
                    >
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: catColor }}
                      />
                      {translateCategory(cat, lang)}
                    </button>
                  );
                })}
              </div>
              {errors.category && <p className="text-xs text-rose-400 mt-1">{errors.category}</p>}
            </div>
          )}

          {/* 5. Date & Quick Note in compact row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-[11px] font-semibold text-muted uppercase tracking-wider block mb-1">
                {tr("Date", "التاريخ")}
              </label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full min-h-[40px] bg-ink/[0.04] border border-border rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-muted uppercase tracking-wider block mb-1">
                {tr("Note (Optional)", "ملاحظة (اختياري)")}
              </label>
              <input
                type="text"
                placeholder={tr(
                  "e.g. Lunch at Arkan, Uber ride",
                  "مثال: غداء، مشوار أوبر، سوبرماركت",
                )}
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className="w-full min-h-[40px] bg-ink/[0.04] border border-border rounded-xl px-3 py-2 text-xs text-ink placeholder-muted focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* 6. Tags / Projects */}
          <TagChipsInput
            tags={form.tags}
            onChange={(tags) => setForm({ ...form, tags })}
            suggestions={existingTags}
          />

          {/* 7. Recurring options accordion toggle */}
          <RecurrenceFieldsSection
            isRecurring={form.isRecurring}
            frequency={form.recurrenceFrequency}
            endDate={form.recurrenceEndDate}
            onToggleRecurring={() => setForm({ ...form, isRecurring: !form.isRecurring })}
            onFrequencyChange={(freq) => setForm({ ...form, recurrenceFrequency: freq })}
            onEndDateChange={(date) => setForm({ ...form, recurrenceEndDate: date })}
          />

          {/* Submit Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button
              type="button"
              variant="ghost"
              onClick={handleClose}
              className="flex-1 min-h-[44px]"
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              variant={
                form.type === "income" ? "income" : form.type === "expense" ? "expense" : "primary"
              }
              className="flex-1 font-bold text-sm py-2.5 min-h-[44px] shadow-lg"
            >
              {isEditMode
                ? form.type === "expense"
                  ? tr("Update Expense", "تحديث المصروف")
                  : form.type === "income"
                    ? tr("Update Income", "تحديث الدخل")
                    : tr("Update Transfer", "تحديث التحويل")
                : form.type === "expense"
                  ? tr("Log Expense", "تسجيل المصروف")
                  : form.type === "income"
                    ? tr("Log Income", "تسجيل الدخل")
                    : tr("Log Transfer", "تسجيل التحويل")}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
