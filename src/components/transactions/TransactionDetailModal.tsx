import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  Hash,
  Pencil,
  Repeat,
  Scale,
  Tag,
  Trash2,
  Users2,
  Wallet,
  X,
} from "lucide-react";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import {
  cn,
  formatCurrency,
  formatFullDate,
  getAccountBalanceCurrency,
  todayISO,
} from "../../lib/utils";
import { registerBackHandler } from "../../lib/backButtonManager";
import { translateCategory, useT } from "../../lib/i18n";
import { DEFAULT_SLATE_COLOR, type Account, type Transaction } from "../../types";
import { AddTransactionModal } from "./AddTransactionModal";
import { TransactionReceiptSection } from "./TransactionReceiptSection";
import { TX_TYPE_META, getCategoryColor, getCategoryIcon } from "./transactionMeta";

interface Props {
  transaction: Transaction | null;
  onClose: () => void;
}

function accountCurrency(acc?: Account) {
  return getAccountBalanceCurrency(acc);
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="flex items-center gap-2 text-xs text-muted flex-shrink-0">
        <span className="text-muted/60">{icon}</span>
        {label}
      </div>
      <div className="text-xs font-medium text-ink text-end min-w-0">{children}</div>
    </div>
  );
}

function AccountChip({
  account,
  align = "start",
  privacyMode,
  deletedLabel,
}: {
  account?: Account;
  align?: "start" | "end";
  privacyMode: boolean;
  deletedLabel: string;
}) {
  return (
    <div
      className={cn(
        "flex-1 min-w-0 rounded-xl bg-surface border border-border px-3 py-2",
        align === "end" && "text-end",
      )}
    >
      <div className={cn("flex items-center gap-1.5", align === "end" && "justify-end")}>
        <span
          className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ backgroundColor: account?.color ?? DEFAULT_SLATE_COLOR }}
        />
        <p className="text-xs font-semibold text-ink truncate">{account?.name ?? deletedLabel}</p>
      </div>
      {account && (
        <p
          className={cn(
            "text-[10px] font-mono text-muted mt-0.5 ltr-nums break-words",
            privacyMode && "privacy-blur",
          )}
        >
          {account.balance < 0 ? "-" : ""}
          {formatCurrency(account.balance, accountCurrency(account))}
        </p>
      )}
    </div>
  );
}

export function TransactionDetailModal({ transaction, onClose }: Props) {
  const accounts = useStore((s) => s.accounts);
  const customCategories = useStore((s) => s.customCategories);
  const getAccountById = (id: string) => accounts.find((a) => a.id === id);
  const deleteTransaction = useStore((s) => s.deleteTransaction);
  const addTransaction = useStore((s) => s.addTransaction);
  const privacyMode = useStore((s) => s.privacyMode);
  const addToast = useToastStore((s) => s.addToast);
  const { t, tr, lang, isRtl } = useT();

  const [mode, setMode] = useState<"view" | "edit" | "confirmDelete">("view");
  const [copied, setCopied] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const isOpen = !!transaction;

  // Reset internal state whenever a different transaction is shown
  useEffect(() => {
    setMode("view");
    setCopied(false);
  }, [transaction?.id]);

  useEffect(() => {
    if (!isOpen || mode === "edit") return;
    const handleBack = () => {
      if (mode === "confirmDelete") setMode("view");
      else onClose();
      return true;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      handleBack();
    };
    const unregisterBack = registerBackHandler(handleBack);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    const timer = setTimeout(() => closeButtonRef.current?.focus(), 50);
    return () => {
      unregisterBack();
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      clearTimeout(timer);
    };
  }, [isOpen, mode, onClose]);

  if (!transaction) return null;

  if (mode === "edit") {
    return <AddTransactionModal editTransaction={transaction} onClose={onClose} />;
  }

  const tx = transaction;
  const meta = TX_TYPE_META[tx.type];
  const fromAcc = getAccountById(tx.accountId);
  const toAcc = tx.toAccountId ? getAccountById(tx.toAccountId) : undefined;
  const currency = getAccountBalanceCurrency(fromAcc);
  const destCurrency = getAccountBalanceCurrency(toAcc);
  const hasCrossCurrencyCredit =
    tx.type === "transfer" &&
    tx.toAmount !== undefined &&
    (tx.toAmount !== tx.amount || currency !== destCurrency);
  const catColor = getCategoryColor(tx, customCategories);
  const CategoryIcon = getCategoryIcon(tx.category, tx.type);
  const displayCategory = translateCategory(tx.category, lang);
  const title = tx.note || displayCategory;
  const reference = tx.id.slice(-8).toUpperCase();
  const addedAt = new Date(tx.createdAt);
  const typeLabel =
    tx.type === "income"
      ? tr("Income", "دخل")
      : tx.type === "expense"
        ? tr("Expense", "مصروف")
        : tr("Transfer", "تحويل");
  const deletedAccountLabel = tr("Deleted account", "حساب محذوف");

  const handleDuplicate = () => {
    addTransaction({
      type: tx.type,
      amount: tx.amount,
      toAmount: tx.toAmount,
      category: tx.category,
      note: tx.note ? `${tx.note} (${tr("Copy", "نسخة")})` : tr("Copy", "نسخة"),
      date: todayISO(),
      accountId: tx.accountId,
      toAccountId: tx.toAccountId,
      isRecurring: false,
    });
    addToast({
      type: "success",
      message: tr(`Duplicated "${title}" with today's date`, `تم تكرار "${title}" بتاريخ اليوم`),
      duration: 3500,
    });
    onClose();
  };

  const handleDelete = () => {
    deleteTransaction(tx.id);
    addToast({
      type: "success",
      message: tr(
        `Deleted "${title}" and reversed its balance effect`,
        `تم حذف "${title}" وعكس أثرها على الرصيد`,
      ),
      duration: 3500,
    });
    onClose();
  };

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(tx.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      addToast({
        type: "warning",
        message: tr("Couldn't copy to clipboard", "تعذّر النسخ إلى الحافظة"),
      });
    }
  };

  const freqLabel = (freq?: string) => {
    switch (freq) {
      case "daily":
        return tr("Daily", "يومياً");
      case "weekly":
        return tr("Weekly", "أسبوعياً");
      case "monthly":
        return tr("Monthly", "شهرياً");
      case "yearly":
        return tr("Yearly", "سنوياً");
      default:
        return tr("Active", "نشط");
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] animate-fade-in pointer-events-none" />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr(`Transaction details: ${title}`, `تفاصيل المعاملة: ${title}`)}
        className="relative z-10 w-full sm:max-w-md max-h-[92dvh] flex flex-col overflow-hidden bg-card border border-border shadow-modal rounded-t-[24px] sm:rounded-card-lg animate-slide-up"
      >
        {/* Hero */}
        <div className="relative px-5 pt-5 pb-5 flex-shrink-0 overflow-hidden bg-surface border-b border-border">
          <div className="relative flex items-start justify-between">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border",
                meta.softBg,
                meta.text,
                meta.border,
              )}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {typeLabel}
            </span>
            <button
              ref={closeButtonRef}
              onClick={onClose}
              aria-label={t("common.close")}
              className="w-10 h-10 flex items-center justify-center rounded-xl text-muted hover:text-ink bg-card hover:bg-card-elevated border border-border transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          <div className="relative flex flex-col items-center text-center mt-1">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center border border-border"
              style={{ backgroundColor: `${catColor}1f`, color: catColor }}
            >
              <CategoryIcon size={26} />
            </div>
            <p
              className={cn(
                "mt-3 text-2xl sm:text-4xl font-black font-mono tabular-nums ltr-nums break-words tracking-tight",
                meta.text,
                privacyMode && "privacy-blur",
              )}
            >
              {meta.sign}
              {formatCurrency(tx.amount, currency)}
            </p>
            {hasCrossCurrencyCredit && tx.toAmount !== undefined && (
              <p
                className={cn(
                  "text-xs font-mono text-info mt-1 ltr-nums",
                  privacyMode && "privacy-blur",
                )}
              >
                → {tr("Received", "تم استلام")} {formatCurrency(tx.toAmount, destCurrency)}
              </p>
            )}
            <h3 className="mt-1.5 text-sm font-semibold text-ink max-w-full truncate px-2">
              {title}
            </h3>
            <p className="text-[11px] text-muted mt-0.5">{formatFullDate(tx.date)}</p>
          </div>
        </div>

        {/* Body */}
        <div className="px-5 pb-4 overflow-y-auto min-h-0 flex-1 space-y-3">
          {/* Money flow */}
          <div className="flex items-center gap-2">
            <AccountChip
              account={fromAcc}
              privacyMode={privacyMode}
              deletedLabel={deletedAccountLabel}
            />
            {toAcc ? (
              <>
                <div className="w-7 h-7 rounded-full bg-info/12 border border-info/25 flex items-center justify-center flex-shrink-0">
                  <ArrowRight size={13} className={cn("text-info", isRtl && "rotate-180")} />
                </div>
                <AccountChip
                  account={toAcc}
                  align="end"
                  privacyMode={privacyMode}
                  deletedLabel={deletedAccountLabel}
                />
              </>
            ) : null}
          </div>

          <div className="rounded-2xl bg-surface border border-border px-4 divide-y divide-border">
            <DetailRow icon={<Tag size={13} />} label={tr("Category", "الفئة")}>
              <span
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] max-w-[200px]"
                style={{ backgroundColor: `${catColor}20`, color: catColor }}
              >
                <span className="truncate">{displayCategory}</span>
              </span>
            </DetailRow>
            <DetailRow
              icon={<Wallet size={13} />}
              label={toAcc ? tr("From account", "من حساب") : tr("Account", "الحساب")}
            >
              {fromAcc?.name ?? deletedAccountLabel}
            </DetailRow>
            {tx.tags && tx.tags.length > 0 && (
              <DetailRow icon={<Hash size={13} />} label={tr("Tags", "الوسوم")}>
                <div className="flex flex-wrap justify-end gap-1">
                  {tx.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-md bg-accent/15 text-accent text-[10px] font-semibold"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </DetailRow>
            )}
            {toAcc && (
              <DetailRow icon={<Wallet size={13} />} label={tr("To account", "إلى حساب")}>
                {toAcc.name}
              </DetailRow>
            )}
            <DetailRow icon={<CalendarDays size={13} />} label={tr("Date", "التاريخ")}>
              {formatFullDate(tx.date)}
            </DetailRow>
            {tx.isRecurring && (
              <DetailRow icon={<Repeat size={13} />} label={tr("Recurring", "متكررة")}>
                <span className="text-accent">
                  {freqLabel(tx.recurrenceFrequency)}
                  {tx.recurrenceEndDate
                    ? ` · ${tr("until", "حتى")} ${formatFullDate(tx.recurrenceEndDate)}`
                    : ""}
                </span>
              </DetailRow>
            )}
            {tx.parentRecurringId && !tx.isRecurring && (
              <DetailRow icon={<Repeat size={13} />} label={tr("Source", "المصدر")}>
                <span className="text-accent">
                  {tr("Auto-generated (recurring)", "مسجلة تلقائياً (متكررة)")}
                </span>
              </DetailRow>
            )}
            {tx.isIou && (
              <DetailRow icon={<Users2 size={13} />} label={tr("Linked to", "مرتبطة بـ")}>
                <span className="text-warn">{tr("IOU record", "سجل دين / سلفة")}</span>
              </DetailRow>
            )}
            {tx.isReconciliation && (
              <DetailRow icon={<Scale size={13} />} label={tr("Type", "النوع")}>
                <span className="text-info">{tr("Balance reconciliation", "مطابقة رصيد")}</span>
              </DetailRow>
            )}
            <DetailRow icon={<Hash size={13} />} label={tr("Reference", "المرجع")}>
              <button
                onClick={handleCopyRef}
                className="inline-flex items-center gap-1.5 font-mono text-muted hover:text-ink transition-colors ltr-nums"
                title={tr("Copy full transaction ID", "نسخ رقم المعاملة الكامل")}
              >
                #{reference}
                {copied ? (
                  <Check size={12} className="text-up" />
                ) : (
                  <Copy size={12} className="text-muted/60" />
                )}
              </button>
            </DetailRow>
          </div>

          <TransactionReceiptSection tx={tx} />

          <p className="text-[10px] text-muted/60 text-center">
            {tr("Added", "أضيفت")}{" "}
            <span className="ltr-nums">
              {addedAt.toLocaleString(lang === "ar" ? "ar-EG" : "en-US", {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>
          </p>
        </div>

        {/* Footer actions */}
        <div className="px-5 py-4 border-t border-border flex-shrink-0 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 bg-surface">
          {mode === "confirmDelete" ? (
            <div className="space-y-3 animate-fade-in">
              <p className="text-xs text-down text-center">
                {tr(
                  `Delete this transaction? The balance of the linked account${toAcc ? "s" : ""} will be reversed.`,
                  "هل تريد حذف هذه المعاملة؟ سيتم عكس أثرها على رصيد الحساب المرتبط.",
                )}
              </p>
              <div className="flex gap-2.5">
                <button onClick={() => setMode("view")} className="flex-1 btn-ghost text-sm">
                  {tr("Keep", "إبقاء")}
                </button>
                <button onClick={handleDelete} className="flex-1 btn-danger text-sm">
                  <Trash2 size={15} />
                  {t("common.delete")}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2.5">
              <button onClick={() => setMode("edit")} className="flex-1 btn-primary text-sm">
                <Pencil size={15} />
                {t("common.edit")}
              </button>
              <button onClick={handleDuplicate} className="flex-1 btn-ghost text-sm">
                <Copy size={15} />
                {tr("Duplicate", "تكرار")}
              </button>
              <button
                onClick={() => setMode("confirmDelete")}
                aria-label={tr("Delete transaction", "حذف المعاملة")}
                className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-down/12 hover:bg-down/20 text-down border border-down/30 transition-colors flex items-center justify-center"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
