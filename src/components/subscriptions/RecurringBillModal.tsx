import type { FormEvent } from "react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
import { getAccountBalanceCurrency, cn } from "../../lib/utils";
import type { Account, RecurringBill } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";
import type { BillStatus } from "./subscriptionUtils";

interface RecurringBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingBill: RecurringBill | null;
  type: "expense" | "income";
  onSwitchType: (next: "expense" | "income") => void;
  name: string;
  setName: (val: string) => void;
  amount: string;
  setAmount: (val: string) => void;
  frequency: "monthly" | "yearly";
  setFrequency: (val: "monthly" | "yearly") => void;
  category: string;
  setCategory: (val: string) => void;
  categoryList: string[];
  accountId: string;
  setAccountId: (val: string) => void;
  accounts: Account[];
  nextDueDate: string;
  setNextDueDate: (val: string) => void;
  status: BillStatus;
  setStatus: (val: BillStatus) => void;
  onSubmit: (e: FormEvent) => void;
}

export function RecurringBillModal({
  isOpen,
  onClose,
  editingBill,
  type,
  onSwitchType,
  name,
  setName,
  amount,
  setAmount,
  frequency,
  setFrequency,
  category,
  setCategory,
  categoryList,
  accountId,
  setAccountId,
  accounts,
  nextDueDate,
  setNextDueDate,
  status,
  setStatus,
  onSubmit,
}: RecurringBillModalProps) {
  const { t, tr, lang } = useT();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingBill
          ? tr(`Edit · ${editingBill.name}`, `تعديل · ${editingBill.name}`)
          : tr("Add recurring bill", "إضافة فاتورة متكررة")
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 bg-white/[0.05] p-1 rounded-xl">
          <button
            type="button"
            aria-pressed={type === "expense"}
            onClick={() => onSwitchType("expense")}
            className={cn(
              "py-2 rounded-lg text-xs font-semibold transition-all",
              type === "expense"
                ? "bg-rose-500 text-white shadow-md"
                : "text-white/50 hover:text-white",
            )}
          >
            {tr("Expense / Outflow", "مصروف / فاتورة")}
          </button>
          <button
            type="button"
            aria-pressed={type === "income"}
            onClick={() => onSwitchType("income")}
            className={cn(
              "py-2 rounded-lg text-xs font-semibold transition-all",
              type === "income"
                ? "bg-emerald-500 text-white shadow-md"
                : "text-white/50 hover:text-white",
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
          <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
            {tr(
              "Create an account first, then you can attach recurring bills to it.",
              "أنشئ حساباً أولاً لكي تتمكن من ربط الفواتير المتكررة به.",
            )}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.08]">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            disabled={accounts.length === 0}
            className="bg-blue-600 hover:bg-blue-500 text-white"
          >
            {editingBill
              ? tr("Save changes", "حفظ التعديلات")
              : tr("Add bill", "إضافة الفاتورة")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
