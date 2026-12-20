import { todayISO, normalizeDigits } from "../../lib/utils";
import type { Account, TransactionType } from "../../types";

export interface TxFormData {
  type: TransactionType;
  amount: string;
  toAmount: string;
  category: string;
  note: string;
  date: string;
  accountId: string;
  toAccountId: string;
  isRecurring: boolean;
  recurrenceFrequency: "daily" | "weekly" | "monthly" | "yearly";
  recurrenceEndDate: string;
  tags: string[];
  hasReceipt?: boolean;
}

export const DEFAULT_TX_FORM: TxFormData = {
  type: "expense",
  amount: "",
  toAmount: "",
  category: "",
  note: "",
  date: todayISO(),
  accountId: "",
  toAccountId: "",
  isRecurring: false,
  recurrenceFrequency: "monthly",
  recurrenceEndDate: "",
  tags: [],
};

interface ValidateTxParams {
  form: TxFormData;
  isCrossCurrencyTransfer: boolean;
  selectedAccount: Account | undefined;
  availableBalance: number | null;
  displayCurrency: string;
  tr: (en: string, ar: string) => string;
}

export function validateTxForm({
  form,
  isCrossCurrencyTransfer,
  selectedAccount,
  availableBalance,
  displayCurrency,
  tr,
}: ValidateTxParams): Partial<Record<string, string>> {
  const e: Partial<Record<string, string>> = {};
  const amountNum = Number(normalizeDigits(form.amount));
  const toAmountNum = Number(normalizeDigits(form.toAmount));
  if (!form.amount || isNaN(amountNum) || amountNum <= 0)
    e.amount = tr("Enter a valid amount", "أدخل مبلغاً صحيحاً");
  if (!form.accountId) e.accountId = tr("Select an account", "اختر حساباً");
  if (form.type !== "transfer" && !form.category) e.category = tr("Select a category", "اختر فئة");
  if (form.type === "transfer" && !form.toAccountId)
    e.toAccountId = tr("Select destination account", "اختر الحساب المحوّل إليه");
  if (form.type === "transfer" && form.accountId === form.toAccountId)
    e.toAccountId = tr(
      "Source and destination must differ",
      "يجب أن يختلف حساب المصدر عن حساب الوجهة",
    );
  if (isCrossCurrencyTransfer && (!form.toAmount || isNaN(toAmountNum) || toAmountNum <= 0)) {
    e.toAmount = tr("Enter a valid destination amount", "أدخل مبلغاً صحيحاً للحساب المستلم");
  }

  if (
    (form.type === "expense" || form.type === "transfer") &&
    selectedAccount &&
    selectedAccount.type !== "card" &&
    availableBalance !== null &&
    form.amount &&
    !isNaN(amountNum) &&
    amountNum > 0 &&
    amountNum > availableBalance
  ) {
    const formattedAvail = `${displayCurrency} ${availableBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    e.amount = tr(
      `Insufficient funds (${formattedAvail} available)`,
      `الرصيد غير كافٍ (المتاح ${formattedAvail})`,
    );
  }

  return e;
}

export function buildTxPayload(form: TxFormData, isCrossCurrencyTransfer: boolean) {
  const amountNum = Number(normalizeDigits(form.amount));
  const toAmountNum = Number(normalizeDigits(form.toAmount));
  return {
    type: form.type,
    amount: amountNum,
    toAmount: isCrossCurrencyTransfer && toAmountNum > 0 ? toAmountNum : undefined,
    category: form.type === "transfer" ? "Transfer" : form.category,
    note: form.note,
    date: form.date,
    accountId: form.accountId,
    toAccountId: form.type === "transfer" ? form.toAccountId : undefined,
    isRecurring: form.isRecurring || undefined,
    recurrenceFrequency: form.isRecurring ? form.recurrenceFrequency : undefined,
    recurrenceEndDate:
      form.isRecurring && form.recurrenceEndDate ? form.recurrenceEndDate : undefined,
    tags: form.tags.length > 0 ? form.tags : undefined,
    hasReceipt: form.hasReceipt,
  };
}
