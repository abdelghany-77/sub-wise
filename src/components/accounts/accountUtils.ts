import {
  CreditCard,
  Landmark,
  Wallet,
  Banknote,
  PiggyBank,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { normalizeDigits } from "../../lib/utils";
import {
  DEFAULT_ACCOUNT_COLOR,
  type Account,
  type AccountType,
  type CardBrandTheme,
  type ExchangeRates,
} from "../../types";

export interface AccountFormData {
  name: string;
  type: AccountType;
  balance: string;
  currency: string;
  color: string;
  brandTheme: CardBrandTheme;
  accountNumberMasked: string;
}

export const DEFAULT_FORM: AccountFormData = {
  name: "",
  type: "bank",
  balance: "",
  currency: "EGP",
  color: DEFAULT_ACCOUNT_COLOR,
  brandTheme: "royal_blue",
  accountNumberMasked: "",
};

export const RATE_FIELDS: {
  key: keyof Pick<ExchangeRates, "USD" | "EUR" | "GBP" | "SAR" | "AED" | "GOLD_24K" | "GOLD_21K">;
  label: string;
  labelAr: string;
  unit: string;
  unitAr: string;
}[] = [
  {
    key: "USD",
    label: "USD — US Dollar",
    labelAr: "USD — دولار أمريكي",
    unit: "EGP / 1 USD",
    unitAr: "ج.م / 1 دولار",
  },
  {
    key: "EUR",
    label: "EUR — Euro",
    labelAr: "EUR — يورو",
    unit: "EGP / 1 EUR",
    unitAr: "ج.م / 1 يورو",
  },
  {
    key: "GBP",
    label: "GBP — British Pound",
    labelAr: "GBP — جنيه إسترليني",
    unit: "EGP / 1 GBP",
    unitAr: "ج.م / 1 إسترليني",
  },
  {
    key: "SAR",
    label: "SAR — Saudi Riyal",
    labelAr: "SAR — ريال سعودي",
    unit: "EGP / 1 SAR",
    unitAr: "ج.م / 1 ريال",
  },
  {
    key: "AED",
    label: "AED — UAE Dirham",
    labelAr: "AED — درهم إماراتي",
    unit: "EGP / 1 AED",
    unitAr: "ج.م / 1 درهم",
  },
  {
    key: "GOLD_24K",
    label: "Gold 24K Bullion",
    labelAr: "ذهب عيار 24",
    unit: "EGP / gram",
    unitAr: "ج.م / جرام",
  },
  {
    key: "GOLD_21K",
    label: "Gold 21K Bullion",
    labelAr: "ذهب عيار 21",
    unit: "EGP / gram",
    unitAr: "ج.م / جرام",
  },
];

export const PRIMARY_BTN = "bg-blue-600 hover:bg-blue-500 text-white";

export const ICON_BTN =
  "p-2.5 sm:p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 transition-colors";

export function getAccountTypeIcon(type: AccountType): LucideIcon {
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

export function getAccountTypeBadgeClass(type: AccountType): string {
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

/** Non-standard assets (gold / FX) store `balance` as the EGP-converted value. */
export function getDisplayCurrency(account: Account) {
  return account.assetType && account.assetType !== "standard" ? "EGP" : account.currency;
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
  const parsedBalance = parseFloat(normalizeDigits(form.balance));
  const nextBalance = Number.isFinite(parsedBalance) ? parsedBalance : 0;

  const isNonStandardVault =
    !!editingAccount && !!editingAccount.assetType && editingAccount.assetType !== "standard";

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

export function formatRatesTimestamp(iso: string | null, lang: "en" | "ar"): string {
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
