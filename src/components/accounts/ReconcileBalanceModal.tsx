import type { FormEvent } from "react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input } from "../ui/FormFields";
import { formatCurrency, cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type { Account } from "../../types";
import { PRIMARY_BTN, getDisplayCurrency } from "./accountUtils";

interface ReconcileBalanceModalProps {
  reconcileAccount: Account;
  onClose: () => void;
  actualBalanceInput: string;
  setActualBalanceInput: (val: string) => void;
  reconcileNote: string;
  setReconcileNote: (val: string) => void;
  privacyMode: boolean;
  onSubmit: (e: FormEvent) => void;
}

export function ReconcileBalanceModal({
  reconcileAccount,
  onClose,
  actualBalanceInput,
  setActualBalanceInput,
  reconcileNote,
  setReconcileNote,
  privacyMode,
  onSubmit,
}: ReconcileBalanceModalProps) {
  const { t, tr } = useT();

  const actualParsed = parseFloat(actualBalanceInput);
  const reconcileDiff = !isNaN(actualParsed)
    ? actualParsed - reconcileAccount.balance
    : null;
  const reconcileCurrency = getDisplayCurrency(reconcileAccount);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={tr(
        `Adjust Real Balance · ${reconcileAccount.name}`,
        `مطابقة الرصيد الفعلي · ${reconcileAccount.name}`,
      )}
    >
      <form onSubmit={onSubmit} className="space-y-3">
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
          <Button type="button" variant="ghost" onClick={onClose}>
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
  );
}
