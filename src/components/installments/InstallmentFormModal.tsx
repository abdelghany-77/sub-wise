import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
import { cn, formatCurrency, getAccountBalanceCurrency } from "../../lib/utils";
import type { Account, Installment } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";
import { QUICK_PROVIDERS } from "./installmentUtils";

interface InstallmentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingPlan: Installment | null;
  name: string;
  setName: (v: string) => void;
  provider: string;
  setProvider: (v: string) => void;
  monthlyAmount: string;
  setMonthlyAmount: (v: string) => void;
  totalMonths: string;
  setTotalMonths: (v: string) => void;
  paidMonths: string;
  setPaidMonths: (v: string) => void;
  nextDueDate: string;
  setNextDueDate: (v: string) => void;
  accountId: string;
  setAccountId: (v: string) => void;
  category: string;
  setCategory: (v: string) => void;
  note: string;
  setNote: (v: string) => void;
  accounts: Account[];
  expenseCategories: string[];
  previewTotal: number;
  onSubmit: (e: React.FormEvent) => void;
}

export function InstallmentFormModal({
  isOpen,
  onClose,
  editingPlan,
  name,
  setName,
  provider,
  setProvider,
  monthlyAmount,
  setMonthlyAmount,
  totalMonths,
  setTotalMonths,
  paidMonths,
  setPaidMonths,
  nextDueDate,
  setNextDueDate,
  accountId,
  setAccountId,
  category,
  setCategory,
  note,
  setNote,
  accounts,
  expenseCategories,
  previewTotal,
  onSubmit,
}: InstallmentFormModalProps) {
  const { t, tr, lang } = useT();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingPlan
          ? tr(`Edit · ${editingPlan.name}`, `تعديل · ${editingPlan.name}`)
          : tr("New Installment Plan", "خطة تقسيط جديدة")
      }
    >
      <form onSubmit={onSubmit} className="space-y-3.5">
        <Input
          label={tr("Plan / Purchase Name", "اسم القسط / المشتريات")}
          type="text"
          required
          placeholder={tr(
            "e.g. iPhone 16 Pro, Laptop, Home Appliances",
            "مثال: آيفون، لابتوب، أجهزة منزلية",
          )}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div>
          <Input
            label={tr("Provider (ValU, Bank, Sympl...)", "جهة التقسيط (فاليو، بنك، سيمبل...)")}
            type="text"
            placeholder={tr("e.g. ValU, CIB Installments", "مثال: ValU، تقسيط CIB")}
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
          />
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {QUICK_PROVIDERS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProvider(p)}
                className={cn(
                  "px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors",
                  provider === p
                    ? "bg-violet-500/25 border-violet-400/40 text-violet-200"
                    : "bg-white/[0.03] border-white/[0.08] text-white/50 hover:text-white",
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label={tr("Monthly Payment", "القسط الشهري")}
            type="number"
            dir="ltr"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            required
            placeholder="0.00"
            value={monthlyAmount}
            onChange={(e) => setMonthlyAmount(e.target.value)}
            className="font-mono font-bold"
          />
          <Input
            label={tr("Total Months", "إجمالي الشهور")}
            type="number"
            dir="ltr"
            inputMode="numeric"
            min="1"
            max="120"
            required
            value={totalMonths}
            onChange={(e) => setTotalMonths(e.target.value)}
            className="font-mono"
          />
          <Input
            label={tr("Already Paid", "المدفوع مسبقاً")}
            type="number"
            dir="ltr"
            inputMode="numeric"
            min="0"
            max={totalMonths || "120"}
            value={paidMonths}
            onChange={(e) => setPaidMonths(e.target.value)}
            className="font-mono"
          />
        </div>

        {previewTotal > 0 && (
          <div className="px-3 py-2 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-between text-xs">
            <span className="text-violet-200/80">
              {tr("Total Plan Value", "إجمالي قيمة الخطة")}
            </span>
            <span className="font-mono font-bold text-violet-200 ltr-nums">
              {formatCurrency(
                previewTotal,
                getAccountBalanceCurrency(
                  accounts.find((a) => a.id === accountId),
                ),
              )}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label={tr("Pay From Account", "الدفع من حساب")}
            value={accountId}
            required
            onChange={(e) => setAccountId(e.target.value)}
            options={accounts.map((a) => ({
              value: a.id,
              label: `${a.name} (${getAccountBalanceCurrency(a)})`,
            }))}
          />
          <Input
            label={tr("Next Due Date", "تاريخ الاستحقاق القادم")}
            type="date"
            dir="ltr"
            required
            value={nextDueDate}
            onChange={(e) => setNextDueDate(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label={tr("Category", "الفئة")}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={expenseCategories.map((c) => ({
              value: c,
              label: translateCategory(c, lang),
            }))}
          />
          <Input
            label={tr("Note (Optional)", "ملاحظة (اختياري)")}
            type="text"
            placeholder={tr("e.g. 0% interest promo", "مثال: عرض بدون فوائد")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            disabled={accounts.length === 0}
            className="bg-violet-600 hover:bg-violet-500 text-white"
          >
            {editingPlan
              ? tr("Save Changes", "حفظ التعديلات")
              : tr("Add Installment", "إضافة القسط")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
