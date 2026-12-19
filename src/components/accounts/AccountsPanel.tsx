import { useState } from "react";
import {
  Wallet,
  Plus,
  Edit2,
  Trash2,
  Scale,
  ArrowUpRight,
  ArrowDownLeft,
  Check,
  CreditCard,
  Landmark,
  Banknote,
  PiggyBank,
  TrendingUp,
  RefreshCw,
  SlidersHorizontal,
  AlertTriangle,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { MoneyValue } from "../ui/MoneyValue";
import { Input, Select } from "../ui/FormFields";
import { tryAccountBalanceInBase, formatCurrency, cn } from "../../lib/utils";
import { fetchLiveGoldAndFx } from "../../lib/marketClient";
import { translateAccountType, useT } from "../../lib/i18n";
import type {
  Account,
  AccountType,
  CardBrandTheme,
  ExchangeRates,
} from "../../types";
import {
  ACCOUNT_TYPE_LABELS,
  ASSET_TYPE_LABELS,
  CARD_THEMES,
} from "../../types";

function getAccountTypeIcon(type: AccountType): LucideIcon {
  switch (type) {
    case "debit_card":
      return CreditCard;
    case "card":
      return CreditCard;
    case "bank":
      return Landmark;
    case "wallet":
      return Wallet;
    case "cash":
      return Banknote;
    case "savings":
      return PiggyBank;
    case "investment":
      return TrendingUp;
    default:
      return CreditCard;
  }
}

function getAccountTypeBadgeClass(type: AccountType): string {
  switch (type) {
    case "debit_card":
      return "bg-cyan-500/30 text-cyan-200 border-cyan-400/40 shadow-sm shadow-cyan-950/40";
    case "card":
      return "bg-amber-500/25 text-amber-200 border-amber-400/35";
    case "bank":
      return "bg-purple-500/25 text-purple-200 border-purple-400/35";
    case "wallet":
      return "bg-sky-500/25 text-sky-200 border-sky-400/35";
    case "cash":
      return "bg-emerald-500/25 text-emerald-200 border-emerald-400/35";
    case "savings":
      return "bg-emerald-500/25 text-emerald-200 border-emerald-400/35";
    case "investment":
      return "bg-pink-500/25 text-pink-200 border-pink-400/35";
    default:
      return "bg-black/25 text-white/80 border-white/15";
  }
}

function ContactlessChip({ chipColor = "#F59E0B" }: { chipColor?: string }) {
  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      <svg
        width="30"
        height="21"
        viewBox="0 0 34 24"
        fill="none"
        className="drop-shadow"
      >
        <rect
          width="34"
          height="24"
          rx="4"
          fill={chipColor}
          fillOpacity="0.9"
        />
        <rect
          x="1"
          y="1"
          width="32"
          height="22"
          rx="3"
          stroke="#000"
          strokeOpacity="0.25"
          strokeWidth="0.8"
        />
        <path
          d="M0 8H13V16H0"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        <path
          d="M21 8H34V16H21"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        <path
          d="M13 12H21"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        <path
          d="M13 0V24"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        <path
          d="M21 0V24"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
      </svg>
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        className="text-white/50 drop-shadow"
      >
        <path
          d="M8.5 16.5C9.5 15.5 10 14 10 12C10 10 9.5 8.5 8.5 7.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M12 19C13.5 17 14.5 14.5 14.5 12C14.5 9.5 13.5 7 12 5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M15.5 21.5C17.5 19 19 15.5 19 12C19 8.5 17.5 5 15.5 2.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

interface AccountFormData {
  name: string;
  type: AccountType;
  balance: string;
  currency: string;
  color: string;
  brandTheme: CardBrandTheme;
  accountNumberMasked: string;
}

const DEFAULT_FORM: AccountFormData = {
  name: "",
  type: "bank",
  balance: "",
  currency: "EGP",
  color: "#3b82f6",
  brandTheme: "royal_blue",
  accountNumberMasked: "",
};

const RATE_FIELDS: {
  key: keyof Pick<
    ExchangeRates,
    "USD" | "EUR" | "GBP" | "SAR" | "AED" | "GOLD_24K" | "GOLD_21K"
  >;
  label: string;
  labelAr: string;
  unit: string;
  unitAr: string;
}[] = [
  { key: "USD", label: "USD — US Dollar", labelAr: "USD — دولار أمريكي", unit: "EGP / 1 USD", unitAr: "ج.م / 1 دولار" },
  { key: "EUR", label: "EUR — Euro", labelAr: "EUR — يورو", unit: "EGP / 1 EUR", unitAr: "ج.م / 1 يورو" },
  { key: "GBP", label: "GBP — British Pound", labelAr: "GBP — جنيه إسترليني", unit: "EGP / 1 GBP", unitAr: "ج.م / 1 إسترليني" },
  { key: "SAR", label: "SAR — Saudi Riyal", labelAr: "SAR — ريال سعودي", unit: "EGP / 1 SAR", unitAr: "ج.م / 1 ريال" },
  { key: "AED", label: "AED — UAE Dirham", labelAr: "AED — درهم إماراتي", unit: "EGP / 1 AED", unitAr: "ج.م / 1 درهم" },
  { key: "GOLD_24K", label: "Gold 24K Bullion", labelAr: "ذهب عيار 24", unit: "EGP / gram", unitAr: "ج.م / جرام" },
  { key: "GOLD_21K", label: "Gold 21K Bullion", labelAr: "ذهب عيار 21", unit: "EGP / gram", unitAr: "ج.م / جرام" },
];

const PRIMARY_BTN = "bg-blue-600 hover:bg-blue-500 text-white";

const iconBtn =
  "p-2.5 sm:p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 transition-colors";

/** Non-standard assets (gold / FX) store `balance` as the EGP-converted value. */
function getDisplayCurrency(account: Account) {
  return account.assetType && account.assetType !== "standard"
    ? "EGP"
    : account.currency;
}

/**
 * Builds the account create/update payload.
 * Crucially preserves `assetType`, `unitBalance`, `exchangeRateToBase`, and native `currency`
 * when editing a non-standard vault (Gold / Foreign Currency) account.
 */
export function buildAccountPayload(
  form: AccountFormData,
  editingAccount: Account | null,
): Omit<Account, "id" | "createdAt"> {
  const parsedBalance = parseFloat(form.balance);
  const nextBalance = Number.isFinite(parsedBalance) ? parsedBalance : 0;

  const isNonStandardVault =
    !!editingAccount &&
    !!editingAccount.assetType &&
    editingAccount.assetType !== "standard";

  if (isNonStandardVault && editingAccount) {
    const rate = editingAccount.exchangeRateToBase;
    const balanceUnchanged = Math.abs(nextBalance - editingAccount.balance) < 1e-6;
    const preservedUnits = balanceUnchanged
      ? editingAccount.unitBalance
      : rate && rate > 0
        ? nextBalance / rate
        : editingAccount.unitBalance;

    return {
      name: form.name.trim(),
      type: form.type,
      assetType: editingAccount.assetType,
      unitBalance: preservedUnits,
      exchangeRateToBase: editingAccount.exchangeRateToBase,
      balance: nextBalance,
      currency: editingAccount.currency,
      color: form.color,
      brandTheme: form.brandTheme,
      accountNumberMasked: form.accountNumberMasked,
    };
  }

  return {
    name: form.name.trim(),
    type: form.type,
    assetType: editingAccount?.assetType ?? "standard",
    unitBalance: editingAccount?.unitBalance,
    exchangeRateToBase: editingAccount?.exchangeRateToBase,
    balance: nextBalance,
    currency: form.currency,
    color: form.color,
    brandTheme: form.brandTheme,
    accountNumberMasked: form.accountNumberMasked,
  };
}

function formatRatesTimestamp(iso: string | null, lang: "en" | "ar"): string {
  if (!iso) {
    return lang === "ar"
      ? "أسعار افتراضية أساسية (لم يتم التحديث بعد)"
      : "Default baseline rates (not synced yet)";
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return lang === "ar" ? "تم التحديث مؤخراً" : "Updated recently";
  }
  return d.toLocaleString(lang === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function SummaryTile({
  label,
  amount,
  tone,
  icon,
  privacyMode,
}: {
  label: string;
  amount: number;
  tone: string;
  icon: React.ReactNode;
  privacyMode: boolean;
}) {
  return (
    <div className="glass-card px-4 py-4 min-w-0 flex items-center justify-between gap-3">
      <div className="min-w-0 space-y-1.5">
        <span className={cn("text-xs font-medium block leading-snug", tone)}>
          {label}
        </span>
        <MoneyValue
          amount={amount}
          currency="EGP"
          size="lg"
          privacyMode={privacyMode}
          className="font-bold text-[#F5F7FA]"
        />
      </div>
      <div className="w-9 h-9 rounded-xl bg-white/[0.045] border border-white/[0.07] flex items-center justify-center flex-shrink-0 text-white/60">
        {icon}
      </div>
    </div>
  );
}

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
  const { t, tr, lang } = useT();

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

  const actualParsed = parseFloat(actualBalanceInput);
  const reconcileDiff =
    reconcileAccount && !isNaN(actualParsed)
      ? actualParsed - reconcileAccount.balance
      : null;
  const reconcileCurrency = reconcileAccount
    ? getDisplayCurrency(reconcileAccount)
    : "EGP";

  const isEditingVault =
    !!editingAccount &&
    !!editingAccount.assetType &&
    editingAccount.assetType !== "standard";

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
          {visibleAccounts.map((account) => {
            const themeKey = (account.brandTheme ||
              "royal_blue") as CardBrandTheme;
            const theme = CARD_THEMES[themeKey] || CARD_THEMES.royal_blue;
            const netFlow = getAccount30DayNetFlow(account.id);
            const displayCurrency = getDisplayCurrency(account);
            const balanceInBase = tryAccountBalanceInBase(account, exchangeRates);
            const share =
              totalAssets > 0 && balanceInBase !== null
                ? Math.min(
                    100,
                    (Math.max(0, balanceInBase) / totalAssets) * 100,
                  )
                : 0;

            return (
              <li
                key={account.id}
                className={cn(
                  "group relative rounded-2xl p-3.5 sm:p-4 overflow-hidden transition-all duration-300 motion-reduce:transition-none hover:-translate-y-0.5 hover:shadow-xl flex flex-col gap-2.5 border border-white/15 bg-gradient-to-tr",
                  theme.gradient,
                )}
                style={{
                  boxShadow: `0 8px 24px -10px ${theme.glow}`,
                }}
              >
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.22),transparent_60%)] pointer-events-none" />
                <div className="absolute -bottom-10 -end-10 w-40 h-40 rounded-full bg-white/[0.03] pointer-events-none blur-xl" />

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <ContactlessChip chipColor={theme.chipColor} />

                  <div className="flex items-center bg-black/40 backdrop-blur-md rounded-xl p-0.5 border border-white/15 shadow-sm opacity-100 sm:opacity-60 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => openReconcile(account)}
                      className={iconBtn}
                      title={tr("Adjust / reconcile real balance", "مطابقة الرصيد الفعلي")}
                      aria-label={tr(
                        `Reconcile balance of ${account.name}`,
                        `مطابقة رصيد ${account.name}`,
                      )}
                    >
                      <Scale size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(account)}
                      className={iconBtn}
                      title={tr("Edit account details", "تعديل بيانات الحساب")}
                      aria-label={tr(`Edit ${account.name}`, `تعديل ${account.name}`)}
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(account.id)}
                      className={cn(
                        iconBtn,
                        "hover:bg-rose-500/25 hover:text-rose-300",
                      )}
                      title={tr("Delete account", "حذف الحساب")}
                      aria-label={tr(`Delete ${account.name}`, `حذف ${account.name}`)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="relative z-10 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <h3
                      className="text-sm font-semibold text-white truncate drop-shadow"
                      title={account.name}
                    >
                      {account.name}
                    </h3>
                    {(() => {
                      const TypeIcon = getAccountTypeIcon(account.type);
                      return (
                        <span
                          className={cn(
                            "flex-shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-bold uppercase tracking-wide border",
                            getAccountTypeBadgeClass(account.type),
                          )}
                        >
                          <TypeIcon size={10} strokeWidth={2.5} />
                          <span>{translateAccountType(account.type, lang)}</span>
                        </span>
                      );
                    })()}
                  </div>
                  <span className="font-mono text-xs tracking-[0.15em] text-white/70 drop-shadow block truncate ltr-nums">
                    {account.accountNumberMasked || "•••• ••••"}
                  </span>
                </div>

                <div className="relative z-10 pt-3 border-t border-white/15 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
                  <div className="min-w-0">
                    <MoneyValue
                      amount={account.balance}
                      currency={displayCurrency}
                      size="xl"
                      privacyMode={privacyMode}
                      className="font-bold text-white"
                    />
                    {account.unitBalance !== undefined &&
                      account.assetType !== "standard" && (
                        <span
                          className={cn(
                            "text-[11px] text-amber-200/90 font-mono ltr-nums block mt-0.5",
                            privacyMode && "privacy-blur",
                          )}
                        >
                          {tr("Vault:", "الخزينة:")} {account.unitBalance.toLocaleString()}{" "}
                          {account.assetType?.includes("gold")
                            ? tr("g", "جم")
                            : account.currency}
                        </span>
                      )}
                  </div>

                  <div
                    className={cn(
                      "inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border backdrop-blur-md ms-auto ltr-nums",
                      netFlow >= 0
                        ? "bg-emerald-500/25 text-emerald-200 border-emerald-400/40"
                        : "bg-rose-500/25 text-rose-200 border-rose-400/40",
                      privacyMode && "privacy-blur",
                    )}
                    title={tr("Net flow in the last 30 days", "صافي التدفق آخر 30 يوم")}
                  >
                    {netFlow >= 0 ? (
                      <ArrowUpRight size={12} />
                    ) : (
                      <ArrowDownLeft size={12} />
                    )}
                    <span>
                      <span className="sr-only">
                        {tr("30-day net flow ", "صافي التدفق خلال 30 يوم ")}
                      </span>
                      {netFlow >= 0 ? "+" : "-"}
                      {formatCurrency(netFlow, displayCurrency)}
                    </span>
                  </div>
                </div>

                {totalAssets > 0 && (
                  <div
                    className="relative z-10 flex items-center gap-2"
                    title={tr(
                      `${share.toFixed(1)}% of total assets`,
                      `${share.toFixed(1)}% من إجمالي الأصول`,
                    )}
                  >
                    <div
                      className="flex-1 h-1 rounded-full bg-black/30 overflow-hidden"
                      role="progressbar"
                      aria-label={tr(
                        `${account.name} share of total assets`,
                        `نسبة ${account.name} من إجمالي الأصول`,
                      )}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(share)}
                    >
                      <div
                        className="h-full rounded-full bg-white/70"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-white/70 tabular-nums ltr-nums whitespace-nowrap">
                      {share.toFixed(share >= 10 || share === 0 ? 0 : 1)}%{" "}
                      {tr("of assets", "من الأصول")}
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Adjust Balance Reconciliation Modal */}
      {reconcileAccount && (
        <Modal
          isOpen
          onClose={() => setReconcileAccount(null)}
          title={tr(
            `Adjust Real Balance · ${reconcileAccount.name}`,
            `مطابقة الرصيد الفعلي · ${reconcileAccount.name}`,
          )}
        >
          <form onSubmit={handleReconcileSubmit} className="space-y-3">
            <p className="text-xs text-white/60">
              {tr(
                "Enter the exact balance shown in your real bank app or wallet. Walleteer will log a reconciliation transaction for the difference.",
                "أدخل الرصيد الدقيق الظاهر في تطبيق البنك أو المحفظة، وسيتم تسجيل معاملة تسوية تلقائياً بالفرق.",
              )}
            </p>

            <div className="bg-white/[0.03] px-3 py-2 rounded-xl border border-white/[0.06] flex items-center justify-between gap-2 text-xs font-mono">
              <span className="text-white/60 font-sans">
                {tr("Recorded Balance", "الرصيد المسجل")}
              </span>
              <span
                className={cn(
                  "font-bold text-white ltr-nums break-words",
                  privacyMode && "privacy-blur",
                )}
              >
                {reconcileAccount.balance < 0 ? "-" : ""}
                {formatCurrency(reconcileAccount.balance, reconcileCurrency)}
              </span>
            </div>

            <Input
              label={tr("Actual Current Balance", "الرصيد الفعلي الحالي")}
              type="number"
              step="0.01"
              required
              inputMode="decimal"
              placeholder="0.00"
              value={actualBalanceInput}
              onChange={(e) => setActualBalanceInput(e.target.value)}
              className="text-lg font-bold font-mono"
            />

            {reconcileDiff !== null && (
              <div className="px-3 py-2 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between gap-2 text-xs">
                <span className="text-blue-300">
                  {tr("Adjustment Difference", "فرق التسوية")}
                </span>
                <span
                  className={cn(
                    "font-mono font-bold ltr-nums",
                    reconcileDiff >= 0 ? "text-emerald-400" : "text-rose-400",
                  )}
                >
                  {reconcileDiff >= 0 ? "+" : "-"}
                  {formatCurrency(reconcileDiff, reconcileCurrency)}
                </span>
              </div>
            )}

            <Input
              label={tr("Note (Optional)", "ملاحظة (اختياري)")}
              type="text"
              placeholder={tr(
                "e.g. Month-end bank statement sync",
                "مثال: مطابقة كشف الحساب الشهري",
              )}
              value={reconcileNote}
              onChange={(e) => setReconcileNote(e.target.value)}
            />

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setReconcileAccount(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={reconcileDiff === null}
                className={PRIMARY_BTN}
              >
                {tr("Apply & Reconcile", "تطبيق ومطابقة")}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Add / Edit Account Modal */}
      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={
          editingAccount
            ? tr("Edit Account", "تعديل الحساب")
            : tr("Add Account", "إضافة حساب")
        }
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            label={tr("Account Name", "اسم الحساب")}
            placeholder={tr(
              "e.g. CIB Bank, Vodafone Cash, Pocket Wallet",
              "مثال: بنك CIB، فودافون كاش، المحفظة النقدية",
            )}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />

          <Select
            label={tr("Account Type", "نوع الحساب")}
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as AccountType })
            }
            options={(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map(
              (value) => ({
                value,
                label: translateAccountType(value, lang),
              }),
            )}
          />

          {isEditingVault && editingAccount?.assetType && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 space-y-0.5">
              <p className="font-semibold">
                {ASSET_TYPE_LABELS[editingAccount.assetType]}
              </p>
              <p className="text-[11px] text-amber-200/75 font-mono ltr-nums">
                {tr(
                  `Vault units (${editingAccount.unitBalance?.toFixed(2) ?? "—"}) & rate (${editingAccount.exchangeRateToBase ?? "—"} EGP) are preserved on save.`,
                  `يتم الاحتفاظ بوحدات الخزينة (${editingAccount.unitBalance?.toFixed(2) ?? "—"}) وسعر الصرف (${editingAccount.exchangeRateToBase ?? "—"} ج.م) عند الحفظ.`,
                )}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={
                isEditingVault
                  ? tr("Current Value (EGP)", "القيمة الحالية (ج.م)")
                  : editingAccount
                    ? tr("Current Balance", "الرصيد الحالي")
                    : tr("Starting Balance", "الرصيد الافتتاحي")
              }
              type="number"
              step="0.01"
              inputMode="decimal"
              placeholder="0.00"
              value={form.balance}
              onChange={(e) => setForm({ ...form, balance: e.target.value })}
              required
            />

            <Select
              label={tr("Currency", "العملة")}
              value={form.currency}
              disabled={isEditingVault}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              options={[
                { value: "EGP", label: tr("EGP — Egyptian Pound", "EGP — جنيه مصري") },
                { value: "USD", label: tr("USD — US Dollar", "USD — دولار أمريكي") },
                { value: "EUR", label: tr("EUR — Euro", "EUR — يورو") },
                { value: "GBP", label: tr("GBP — British Pound", "GBP — جنيه إسترليني") },
                { value: "SAR", label: tr("SAR — Saudi Riyal", "SAR — ريال سعودي") },
                { value: "AED", label: tr("AED — UAE Dirham", "AED — درهم إماراتي") },
              ]}
            />
          </div>

          <div>
            <span className="label-base">{tr("Card Theme", "لون وتصميم البطاقة")}</span>
            <div
              className="grid grid-cols-2 sm:grid-cols-3 gap-2"
              role="group"
              aria-label={tr("Card theme", "لون البطاقة")}
            >
              {Object.values(CARD_THEMES).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  aria-pressed={form.brandTheme === theme.id}
                  onClick={() => setForm({ ...form, brandTheme: theme.id })}
                  className={cn(
                    "px-2.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-1 transition-all bg-gradient-to-r focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
                    theme.gradient,
                    form.brandTheme === theme.id
                      ? "ring-2 ring-white border-white"
                      : "border-white/10 opacity-70 hover:opacity-100",
                  )}
                >
                  <span className="truncate text-white drop-shadow">
                    {theme.name}
                  </span>
                  {form.brandTheme === theme.id && (
                    <Check size={14} className="text-white flex-shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <Input
            label={tr("Masked Number / Label on Card", "رقم مختصر / تسمية على البطاقة")}
            type="text"
            placeholder={tr("e.g. •••• 4829 or 010 •••• 9102", "مثال: •••• 4829 أو 010 •••• 9102")}
            value={form.accountNumberMasked}
            onChange={(e) =>
              setForm({ ...form, accountNumberMasked: e.target.value })
            }
            className="font-mono"
          />

          <div className="flex gap-3 pt-3 border-t border-white/[0.08]">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowForm(false)}
              className="flex-1"
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" className={cn("flex-1", PRIMARY_BTN)}>
              {editingAccount
                ? tr("Save Changes", "حفظ التعديلات")
                : tr("Create Account", "إنشاء الحساب")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Exchange Rates & Gold Prices Editor Modal */}
      <Modal
        isOpen={showRatesModal}
        onClose={() => setShowRatesModal(false)}
        title={tr("Exchange Rates & Gold Valuation", "أسعار الصرف وتقييم الذهب")}
        size="md"
      >
        <form onSubmit={handleSaveRates} className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs">
            <div className="flex items-center gap-2 text-white/60 min-w-0">
              <Clock size={13} className="text-blue-400 flex-shrink-0" />
              <span className="truncate">
                {tr("Last updated:", "آخر تحديث:")}{" "}
                <strong className="text-white font-mono ltr-nums">
                  {formatRatesTimestamp(ratesUpdatedAt, lang)}
                </strong>
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleFetchLiveRates}
              disabled={fetchingLiveRates}
              icon={
                <RefreshCw
                  size={13}
                  className={cn(fetchingLiveRates && "animate-spin")}
                />
              }
              className="border border-blue-500/30 text-blue-300 hover:bg-blue-500/15"
            >
              {fetchingLiveRates
                ? tr("Fetching...", "جارٍ التحديث...")
                : tr("Fetch Live Rates", "جلب الأسعار المباشرة")}
            </Button>
          </div>

          {ratesError && (
            <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
              {ratesError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {RATE_FIELDS.map((f) => (
              <div key={f.key}>
                <Input
                  label={`${lang === "ar" ? f.labelAr : f.label} (${lang === "ar" ? f.unitAr : f.unit})`}
                  type="number"
                  step="any"
                  min="0.0001"
                  inputMode="decimal"
                  required
                  value={rateDrafts[f.key] ?? ""}
                  onChange={(e) => {
                    setRateDrafts({ ...rateDrafts, [f.key]: e.target.value });
                    if (ratesError) setRatesError(null);
                  }}
                  className="font-mono font-bold"
                />
              </div>
            ))}
          </div>

          <p className="text-[11px] text-white/45">
            {tr(
              "Saving immediately updates EGP net worth, multi-currency budgets, cross-currency transfers, and any Gold / Foreign Currency vaults.",
              "الحفظ يحدّث فوراً صافي الثروة بالجنيه والميزانيات متعددة العملات والتحويلات وخزائن الذهب والعملات.",
            )}
          </p>

          <div className="flex gap-3 pt-3 border-t border-white/[0.08]">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowRatesModal(false)}
              className="flex-1"
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" className={cn("flex-1", PRIMARY_BTN)}>
              {tr("Save Rates", "حفظ الأسعار")}
            </Button>
          </div>
        </form>
      </Modal>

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
