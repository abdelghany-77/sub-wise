import { useState } from "react";
import {
  Wallet,
  Plus,
  CreditCard,
  PiggyBank,
  SlidersHorizontal,
  AlertTriangle,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { cn } from "../../lib/utils";
import { fetchLiveGoldAndFx } from "../../lib/marketClient";
import { translateAccountType, useT } from "../../lib/i18n";
import type { Account, AccountType, ExchangeRates } from "../../types";
import {
  DEFAULT_FORM,
  PRIMARY_BTN,
  RATE_FIELDS,
  buildAccountPayload,
  formatRatesTimestamp,
  type AccountFormData,
} from "./accountUtils";
import { AccountCard, SummaryTile } from "./AccountCard";
import { AccountFormModal } from "./AccountFormModal";
import { ReconcileBalanceModal } from "./ReconcileBalanceModal";
import { ExchangeRatesModal } from "./ExchangeRatesModal";

export { buildAccountPayload };

export function AccountsPanel() {
  const {
    accounts,
    addAccount,
    updateAccount,
    deleteAccount,
    reconcileAccountBalance,
    getNetWorthBreakdown,
    getAccount30DayNetFlow,
    exchangeRates,
    ratesUpdatedAt,
    updateExchangeRates,
    privacyMode,
  } = useStore(
    useShallow((s) => ({
      accounts: s.accounts,
      addAccount: s.addAccount,
      updateAccount: s.updateAccount,
      deleteAccount: s.deleteAccount,
      reconcileAccountBalance: s.reconcileAccountBalance,
      getNetWorthBreakdown: s.getNetWorthBreakdown,
      getAccount30DayNetFlow: s.getAccount30DayNetFlow,
      exchangeRates: s.exchangeRates,
      ratesUpdatedAt: s.ratesUpdatedAt,
      updateExchangeRates: s.updateExchangeRates,
      privacyMode: s.privacyMode,
    })),
  );
  const addToast = useToastStore((s) => s.addToast);
  const { tr, lang } = useT();

  const [showForm, setShowForm] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [form, setForm] = useState<AccountFormData>(DEFAULT_FORM);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<"all" | AccountType>("all");

  // Exchange rates editor modal state
  const [showRatesModal, setShowRatesModal] = useState(false);
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [fetchingLiveRates, setFetchingLiveRates] = useState(false);
  const [ratesError, setRatesError] = useState<string | null>(null);

  // Reconcile modal state
  const [reconcileAccount, setReconcileAccount] = useState<Account | null>(
    null,
  );
  const [actualBalanceInput, setActualBalanceInput] = useState("");
  const [reconcileNote, setReconcileNote] = useState("");

  const breakdown = getNetWorthBreakdown();
  const totalAssets = breakdown.liquidCash + breakdown.hardAssets;

  const typeCounts = accounts.reduce<Partial<Record<AccountType, number>>>(
    (acc, a) => {
      acc[a.type] = (acc[a.type] ?? 0) + 1;
      return acc;
    },
    {},
  );
  const typeKeys = Object.keys(typeCounts) as AccountType[];
  const activeFilter =
    typeFilter !== "all" && !typeCounts[typeFilter] ? "all" : typeFilter;
  const visibleAccounts =
    activeFilter === "all"
      ? accounts
      : accounts.filter((a) => a.type === activeFilter);

  const accountToDelete = confirmDelete
    ? accounts.find((a) => a.id === confirmDelete)
    : undefined;

  const openRatesModal = () => {
    const initial: Record<string, string> = {};
    for (const f of RATE_FIELDS) {
      const val = exchangeRates[f.key];
      initial[f.key] = val !== undefined ? String(val) : "";
    }
    setRateDrafts(initial);
    setRatesError(null);
    setShowRatesModal(true);
  };

  const handleFetchLiveRates = async () => {
    setFetchingLiveRates(true);
    setRatesError(null);
    try {
      const snap = await fetchLiveGoldAndFx(true);
      const nextDrafts: Record<string, string> = {
        ...rateDrafts,
        USD: String(Number(snap.usdEgp.toFixed(2))),
        EUR: String(Number(snap.eurEgp.toFixed(2))),
        SAR: String(Number(snap.sarEgp.toFixed(2))),
        GOLD_24K: String(Number(snap.gold24kEgp.toFixed(2))),
        GOLD_21K: String(Number(snap.gold21kEgp.toFixed(2))),
      };
      if (snap.gbpEgp && Number.isFinite(snap.gbpEgp)) {
        nextDrafts.GBP = String(Number(snap.gbpEgp.toFixed(2)));
      }
      if (snap.aedEgp && Number.isFinite(snap.aedEgp)) {
        nextDrafts.AED = String(Number(snap.aedEgp.toFixed(2)));
      }
      setRateDrafts(nextDrafts);
      addToast({
        type: "success",
        message: tr(
          "Live FX & Gold rates fetched — review and click Save Rates.",
          "تم جلب أسعار الصرف والذهب المباشرة — راجعها واضغط حفظ الأسعار.",
        ),
      });
    } catch (err) {
      setRatesError(
        err instanceof Error
          ? err.message
          : tr("Could not fetch live rates right now.", "تعذّر جلب الأسعار المباشرة حالياً."),
      );
    } finally {
      setFetchingLiveRates(false);
    }
  };

  const handleSaveRates = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed: Partial<ExchangeRates> = {};
    for (const f of RATE_FIELDS) {
      const raw = rateDrafts[f.key];
      const num = parseFloat(raw);
      if (!Number.isFinite(num) || num <= 0) {
        setRatesError(
          tr(`Enter a valid positive rate for ${f.key}.`, `أدخل سعراً موجباً صحيحاً لـ ${f.key}.`),
        );
        return;
      }
      parsed[f.key] = num;
    }
    updateExchangeRates(parsed);
    setShowRatesModal(false);
  };

  const openAdd = () => {
    setForm(DEFAULT_FORM);
    setEditingAccount(null);
    setShowForm(true);
  };

  const openEdit = (account: Account) => {
    setForm({
      name: account.name,
      type: account.type,
      balance: String(account.balance),
      currency: account.currency,
      color: account.color,
      brandTheme: account.brandTheme || "royal_blue",
      accountNumberMasked: account.accountNumberMasked ?? "",
    });
    setEditingAccount(account);
    setShowForm(true);
  };

  const openReconcile = (account: Account) => {
    setReconcileAccount(account);
    setActualBalanceInput(String(account.balance));
    setReconcileNote("");
  };

  const handleReconcileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reconcileAccount) return;
    const actual = parseFloat(actualBalanceInput);
    if (isNaN(actual)) return;

    reconcileAccountBalance(
      reconcileAccount.id,
      actual,
      reconcileNote || "Balance Reconciliation",
    );
    setReconcileAccount(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    const payload = buildAccountPayload(form, editingAccount);

    if (editingAccount) {
      updateAccount(editingAccount.id, payload);
    } else {
      addAccount(payload);
    }
    setShowForm(false);
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Compact Accounts Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SummaryTile
          label={tr("Total Account Balance", "إجمالي رصيد الحسابات")}
          amount={totalAssets}
          tone="text-white/55"
          icon={<Wallet size={16} className="text-blue-400" />}
          privacyMode={privacyMode}
        />
        <SummaryTile
          label={tr("Liquid Cash & Cards", "النقد والبطاقات الجارية")}
          amount={breakdown.liquidCash}
          tone="text-blue-300/85"
          icon={<CreditCard size={16} className="text-sky-400" />}
          privacyMode={privacyMode}
        />
        <SummaryTile
          label={tr("Savings & Investments", "الادخار والاستثمار")}
          amount={breakdown.hardAssets}
          tone="text-emerald-300/85"
          icon={<PiggyBank size={16} className="text-emerald-400" />}
          privacyMode={privacyMode}
        />
      </div>

      {/* Warning if any account/budget uses a currency without an exchange rate */}
      {breakdown.unpricedCurrencies && breakdown.unpricedCurrencies.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle size={14} className="text-amber-400 flex-shrink-0" />
            <span>
              {tr("Missing exchange rate for", "سعر الصرف غير متوفر لعملة")}{" "}
              <strong className="font-mono ltr-nums">
                {breakdown.unpricedCurrencies.join(", ")}
              </strong>{" "}
              {tr(
                "— excluded from EGP totals rather than counted 1:1.",
                "— تم استبعادها من إجمالي الجنيه بدلاً من احتسابها 1:1.",
              )}
            </span>
          </div>
          <Button size="sm" variant="ghost" onClick={openRatesModal}>
            {tr("Update Rates", "تحديث الأسعار")}
          </Button>
        </div>
      )}

      {/* Header and actions */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 className="section-title text-base sm:text-lg leading-tight">
            {tr("Cards, Wallets & Bank Accounts", "البطاقات والمحافظ والحسابات البنكية")}
          </h2>
          <p className="text-xs text-white/50">
            <span className="ltr-nums">{accounts.length}</span>{" "}
            {accounts.length === 1 ? tr("account", "حساب") : tr("accounts", "حسابات")} ·{" "}
            {tr("FX updated:", "تحديث الصرف:")}{" "}
            {ratesUpdatedAt
              ? formatRatesTimestamp(ratesUpdatedAt, lang)
              : tr("baseline defaults", "أسعار افتراضية")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            icon={<SlidersHorizontal size={14} />}
            onClick={openRatesModal}
            size="sm"
            className="border border-white/10"
          >
            {tr("Exchange Rates", "أسعار الصرف")}
          </Button>
          <Button
            icon={<Plus size={16} />}
            onClick={openAdd}
            size="sm"
            className={PRIMARY_BTN}
          >
            {tr("Add Account", "إضافة حساب")}
          </Button>
        </div>
      </div>

      {/* Type filter chips */}
      {typeKeys.length > 1 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5"
          role="group"
          aria-label={tr("Filter accounts by type", "تصفية الحسابات حسب النوع")}
        >
          {(["all", ...typeKeys] as const).map((key) => {
            const isActive = activeFilter === key;
            const count = key === "all" ? accounts.length : typeCounts[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setTypeFilter(key)}
                className={cn(
                  "flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
                  isActive
                    ? "bg-blue-500/20 border-blue-500/40 text-blue-200"
                    : "bg-white/[0.04] border-white/[0.08] text-white/70 hover:text-white hover:bg-white/[0.08]",
                )}
              >
                {key === "all" ? tr("All", "الكل") : translateAccountType(key, lang)}
                <span
                  className={cn(
                    "text-[10px] tabular-nums ltr-nums",
                    isActive ? "text-blue-200/80" : "text-white/50",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Skeuomorphic Bank & Wallet Cards Grid */}
      {accounts.length === 0 ? (
        <Card className="text-center py-10 sm:py-12">
          <Wallet size={36} className="mx-auto text-white/25 mb-3" />
          <p className="text-white/80 text-sm font-medium">
            {tr("No accounts yet", "لا توجد حسابات بعد")}
          </p>
          <p className="text-white/50 text-xs mt-1 mb-4">
            {tr(
              "Add your first bank account, wallet or gold vault to start tracking.",
              "أضف أول حساب بنكي أو محفظة إلكترونية أو كاش لبدء المتابعة.",
            )}
          </p>
          <Button
            icon={<Plus size={16} />}
            onClick={openAdd}
            size="sm"
            className={PRIMARY_BTN}
          >
            {tr("Add Account", "إضافة حساب")}
          </Button>
        </Card>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {visibleAccounts.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
              netFlow={getAccount30DayNetFlow(account.id)}
              exchangeRates={exchangeRates}
              totalAssets={totalAssets}
              privacyMode={privacyMode}
              onReconcile={openReconcile}
              onEdit={openEdit}
              onDelete={setConfirmDelete}
            />
          ))}
        </ul>
      )}

      {/* Adjust Balance Reconciliation Modal */}
      {reconcileAccount && (
        <ReconcileBalanceModal
          reconcileAccount={reconcileAccount}
          onClose={() => setReconcileAccount(null)}
          actualBalanceInput={actualBalanceInput}
          setActualBalanceInput={setActualBalanceInput}
          reconcileNote={reconcileNote}
          setReconcileNote={setReconcileNote}
          privacyMode={privacyMode}
          onSubmit={handleReconcileSubmit}
        />
      )}

      {/* Add / Edit Account Modal */}
      <AccountFormModal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        editingAccount={editingAccount}
        form={form}
        setForm={setForm}
        onSubmit={handleSubmit}
      />

      {/* Exchange Rates & Gold Prices Editor Modal */}
      <ExchangeRatesModal
        isOpen={showRatesModal}
        onClose={() => setShowRatesModal(false)}
        ratesUpdatedAt={ratesUpdatedAt}
        rateDrafts={rateDrafts}
        setRateDrafts={setRateDrafts}
        fetchingLiveRates={fetchingLiveRates}
        ratesError={ratesError}
        setRatesError={setRatesError}
        onFetchLiveRates={handleFetchLiveRates}
        onSubmit={handleSaveRates}
      />

      <ConfirmDialog
        isOpen={!!accountToDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteAccount(confirmDelete);
        }}
        title={tr("Delete Account?", "حذف الحساب؟")}
        message={tr(
          `This permanently deletes "${accountToDelete?.name ?? "this account"}" along with its transactions, recurring bills and IOUs. This cannot be undone.`,
          `سيؤدي هذا إلى حذف "${accountToDelete?.name ?? "هذا الحساب"}" نهائياً مع كافة معاملاته والفواتير والديون المرتبطة به. لا يمكن التراجع عن ذلك.`,
        )}
      />
    </div>
  );
}
