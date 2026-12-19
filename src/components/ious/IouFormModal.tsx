import type { FormEvent } from "react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { getAccountBalanceCurrency, cn } from "../../lib/utils";
import type { Account, Iou, IouType } from "../../types";
import { useT } from "../../lib/i18n";
import { FOCUS_RING } from "./iouUtils";

interface IouFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingIou: Iou | null;
  accounts: Account[];
  type: IouType;
  setType: (type: IouType) => void;
  personName: string;
  setPersonName: (val: string) => void;
  amount: string;
  setAmount: (val: string) => void;
  dueDate: string;
  setDueDate: (val: string) => void;
  formAccountId: string;
  setAccountId: (val: string) => void;
  note: string;
  setNote: (val: string) => void;
  deductFromAccount: boolean;
  setDeductFromAccount: (val: boolean) => void;
  onSubmit: (e: FormEvent) => void;
}

export function IouFormModal({
  isOpen,
  onClose,
  editingIou,
  accounts,
  type,
  setType,
  personName,
  setPersonName,
  amount,
  setAmount,
  dueDate,
  setDueDate,
  formAccountId,
  setAccountId,
  note,
  setNote,
  deductFromAccount,
  setDeductFromAccount,
  onSubmit,
}: IouFormModalProps) {
  const { t, tr } = useT();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingIou
          ? tr(`Edit IOU · ${editingIou.personName}`, `تعديل دين · ${editingIou.personName}`)
          : tr("Record IOU", "تسجيل دين أو سلفة")
      }
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            form="iou-form"
            disabled={accounts.length === 0}
            className="bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            {editingIou
              ? tr("Save Changes", "حفظ التعديلات")
              : tr("Save Record", "حفظ السجل")}
          </Button>
        </div>
      }
    >
      <form id="iou-form" onSubmit={onSubmit} className="space-y-4">
        <div
          role="group"
          aria-label={tr("IOU type", "نوع الدين")}
          className="grid grid-cols-2 gap-2 bg-white/[0.05] p-1 rounded-xl"
        >
          <button
            type="button"
            aria-pressed={type === "lent"}
            onClick={() => setType("lent")}
            className={cn(
              "py-2.5 rounded-lg text-xs font-semibold transition-all",
              FOCUS_RING,
              type === "lent"
                ? "bg-emerald-600 text-white shadow-md"
                : "text-white/50 hover:text-white",
            )}
          >
            {tr("I Lent Money", "أقرضت مالاً")}
          </button>
          <button
            type="button"
            aria-pressed={type === "borrowed"}
            onClick={() => setType("borrowed")}
            className={cn(
              "py-2.5 rounded-lg text-xs font-semibold transition-all",
              FOCUS_RING,
              type === "borrowed"
                ? "bg-rose-600 text-white shadow-md"
                : "text-white/50 hover:text-white",
            )}
          >
            {tr("I Borrowed Money", "اقترضت مالاً")}
          </button>
        </div>

        <div>
          <label htmlFor="iou-person" className="label-base">
            {tr("Person / Counterparty", "الشخص / الطرف الآخر")}
          </label>
          <input
            id="iou-person"
            type="text"
            required
            placeholder={tr("e.g. Ahmed Tarek, Omar Adel", "مثال: أحمد طارق، عمر عادل")}
            value={personName}
            onChange={(e) => setPersonName(e.target.value)}
            className="input-base"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="iou-amount" className="label-base">
              {tr("Amount", "المبلغ")} (
              {getAccountBalanceCurrency(
                accounts.find((a) => a.id === formAccountId),
              )}
              )
            </label>
            <input
              id="iou-amount"
              type="number"
              dir="ltr"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input-base font-mono font-bold"
            />
          </div>
          <div>
            <label htmlFor="iou-due" className="label-base">
              {tr("Due Date (Optional)", "تاريخ السداد (اختياري)")}
            </label>
            <input
              id="iou-due"
              type="date"
              dir="ltr"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="input-base"
            />
          </div>
        </div>

        <div>
          <label htmlFor="iou-account" className="label-base">
            {tr("Linked Account", "الحساب المرتبط")}
          </label>
          {accounts.length === 0 ? (
            <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
              {tr(
                "Add an account first to record an IOU.",
                "أضف حساباً أولاً لتتمكن من تسجيل دين.",
              )}
            </p>
          ) : (
            <select
              id="iou-account"
              value={formAccountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="input-base"
              required
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id} className="bg-[#111827]">
                  {acc.name} ({getAccountBalanceCurrency(acc)})
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label htmlFor="iou-note" className="label-base">
            {tr("Note / Reason", "ملاحظة / السبب")}
          </label>
          <input
            id="iou-note"
            type="text"
            placeholder={tr("e.g. Dinner split, emergency loan", "مثال: تقسيم فاتورة، سلفة طارئة")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="input-base"
          />
        </div>

        {!editingIou && (
          <label className="flex items-start gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={deductFromAccount}
              onChange={(e) => setDeductFromAccount(e.target.checked)}
              className="mt-0.5 rounded border-white/20 bg-white/10 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-xs text-white/70">
              {type === "lent"
                ? tr(
                    "Deduct money from account now (keeps account balance accurate)",
                    "خصم المبلغ من الحساب الآن (للحفاظ على دقة الرصيد)",
                  )
                : tr(
                    "Add borrowed cash to account balance now",
                    "إضافة المبلغ المقترض إلى رصيد الحساب الآن",
                  )}
            </span>
          </label>
        )}
      </form>
    </Modal>
  );
}
