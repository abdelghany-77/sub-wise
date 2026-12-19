import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
import type { Budget } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";
import { CURRENCIES, type BudgetFormState } from "./budgetUtils";

interface BudgetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingBudget: Budget | null;
  form: BudgetFormState;
  setForm: React.Dispatch<React.SetStateAction<BudgetFormState>>;
  errors: Partial<Record<string, string>>;
  expenseCategoryOptions: string[];
  onSubmit: () => void;
}

export function BudgetFormModal({
  isOpen,
  onClose,
  editingBudget,
  form,
  setForm,
  errors,
  expenseCategoryOptions,
  onSubmit,
}: BudgetFormModalProps) {
  const { t, tr, lang } = useT();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingBudget
          ? tr("Edit Budget", "تعديل الميزانية")
          : tr("New Budget", "ميزانية جديدة")
      }
      size="sm"
      footer={
        <div className="flex gap-3">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            {t("common.cancel")}
          </Button>
          <Button onClick={onSubmit} className="flex-1">
            {editingBudget
              ? tr("Save Budget", "حفظ الميزانية")
              : tr("Add Budget", "إضافة الميزانية")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Select
          label={tr("Category", "الفئة")}
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
          options={[
            { value: "", label: tr("— Select category —", "— اختر فئة —") },
            ...expenseCategoryOptions.map((c) => ({
              value: c,
              label: translateCategory(c, lang),
            })),
          ]}
          error={errors.category}
        />
        <Input
          label={tr("Monthly Limit", "الحد الشهري")}
          type="number"
          dir="ltr"
          inputMode="decimal"
          min="0"
          step="any"
          placeholder="0.00"
          value={form.limit}
          onChange={(e) => setForm({ ...form, limit: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSubmit();
          }}
          error={errors.limit}
        />
        <Select
          label={tr("Currency", "العملة")}
          value={form.currency}
          onChange={(e) => setForm({ ...form, currency: e.target.value })}
          options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        />

        <div className="pt-2 border-t border-white/[0.08]">
          <label className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] cursor-pointer transition-colors">
            <input
              type="checkbox"
              checked={form.deductFromNetWorth}
              onChange={(e) =>
                setForm({ ...form, deductFromNetWorth: e.target.checked })
              }
              className="mt-1 w-4 h-4 rounded border-white/20 bg-white/10 text-blue-500 focus:ring-blue-500/50"
            />
            <div className="flex-1 text-xs">
              <span className="font-semibold text-white block">
                {tr(
                  "Committed Monthly Spend (Auto-deduct from Net Worth)",
                  "إنفاق شهري ملتزم (خصم تلقائي من صافي الثروة)",
                )}
              </span>
              <span className="text-white/50 block mt-0.5 leading-relaxed">
                {tr(
                  "Will this budget be spent each month? Check to automatically subtract this allocation from your Net Worth calculation.",
                  "هل سيتم إنفاق هذه الميزانية شهرياً؟ فعّل الخيار لخصمها تلقائياً من حساب صافي الثروة.",
                )}
              </span>
            </div>
          </label>
        </div>
      </div>
    </Modal>
  );
}
