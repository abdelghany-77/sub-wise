import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
import { cn } from "../../lib/utils";
import { PRESET_COLORS, type Account, type SavingsGoal } from "../../types";
import { useT } from "../../lib/i18n";
import { CURRENCIES, type GoalFormState } from "./goalUtils";

interface GoalFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingGoal: SavingsGoal | null;
  form: GoalFormState;
  setForm: React.Dispatch<React.SetStateAction<GoalFormState>>;
  errors: Partial<Record<string, string>>;
  accounts: Account[];
  onSubmit: () => void;
}

export function GoalFormModal({
  isOpen,
  onClose,
  editingGoal,
  form,
  setForm,
  errors,
  accounts,
  onSubmit,
}: GoalFormModalProps) {
  const { t, tr } = useT();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingGoal
          ? tr("Edit Savings Goal", "تعديل هدف الادخار")
          : tr("New Savings Goal", "هدف ادخار جديد")
      }
      size="md"
      footer={
        <div className="flex gap-3">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            {t("common.cancel")}
          </Button>
          <Button onClick={onSubmit} className="flex-1">
            {editingGoal
              ? tr("Save Goal", "حفظ الهدف")
              : tr("Create Goal", "إنشاء الهدف")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Input
          label={tr("Goal Name", "اسم الهدف")}
          placeholder={tr("e.g. Emergency Fund, Vacation", "مثال: صندوق طوارئ، سفر")}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          error={errors.name}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={tr("Target Amount", "المبلغ المستهدف")}
            type="number"
            dir="ltr"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="0.00"
            value={form.targetAmount}
            onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
            error={errors.targetAmount}
          />
          <Select
            label={tr("Currency", "العملة")}
            value={form.currency}
            onChange={(e) => setForm({ ...form, currency: e.target.value })}
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          />
          <Input
            label={tr("Deadline (optional)", "الموعد النهائي (اختياري)")}
            type="date"
            dir="ltr"
            value={form.deadline}
            onChange={(e) => setForm({ ...form, deadline: e.target.value })}
          />
          <Select
            label={tr("Linked Account (optional)", "الحساب المرتبط (اختياري)")}
            value={form.accountId}
            onChange={(e) => setForm({ ...form, accountId: e.target.value })}
            options={[
              { value: "", label: tr("— None —", "— بدون —") },
              ...accounts.map((a) => ({
                value: a.id,
                label: `${a.name} (${a.currency})`,
              })),
            ]}
          />
        </div>

        <div>
          <label className="label-base" id="goal-color-label">
            {tr("Color", "اللون")}
          </label>
          <div
            className="flex gap-2 flex-wrap"
            role="group"
            aria-labelledby="goal-color-label"
          >
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm({ ...form, color: c })}
                aria-pressed={form.color === c}
                className={cn(
                  "w-8 h-8 rounded-lg transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60",
                  form.color === c
                    ? "ring-2 ring-white ring-offset-2 ring-offset-[#111827] scale-110"
                    : "opacity-60 hover:opacity-100",
                )}
                style={{ backgroundColor: c }}
                aria-label={tr(`Select color ${c}`, `اختيار اللون ${c}`)}
              />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
