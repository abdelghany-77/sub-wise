import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { formatCurrency, getAccountBalanceCurrency, cn } from "../../lib/utils";
import type { Account, Iou } from "../../types";
import { useT } from "../../lib/i18n";
import { roundMoney } from "./iouUtils";

interface IouSettleModalProps {
  settlingIou: Iou | undefined;
  onClose: () => void;
  accounts: Account[];
  resolvedSettleAccountId: string;
  setSettleAccountId: (id: string) => void;
  settleAmountInput: string;
  setSettleAmountInput: (val: string) => void;
  parsedSettleAmount: number;
  settleAmountValid: boolean;
  blur: string | false;
  onSubmit: () => void;
}

export function IouSettleModal({
  settlingIou,
  onClose,
  accounts,
  resolvedSettleAccountId,
  setSettleAccountId,
  settleAmountInput,
  setSettleAmountInput,
  parsedSettleAmount,
  settleAmountValid,
  blur,
  onSubmit,
}: IouSettleModalProps) {
  const { t, tr } = useT();

  return (
    <Modal
      isOpen={!!settlingIou}
      onClose={onClose}
      title={tr("Settle IOU", "تسوية الدين")}
      size="sm"
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={onSubmit}
            disabled={!resolvedSettleAccountId || !settleAmountValid}
            className="bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            {settlingIou && settleAmountValid && parsedSettleAmount < settlingIou.amount - 0.001
              ? tr("Record Partial Payment", "تسجيل دفعة جزئية")
              : tr("Confirm Full Settlement", "تأكيد التسوية الكاملة")}
          </Button>
        </div>
      }
    >
      {settlingIou &&
        (() => {
          const settleCur = getAccountBalanceCurrency(
            accounts.find((a) => a.id === settlingIou.accountId),
          );
          const remainingAfter = settleAmountValid
            ? Math.max(0, roundMoney(settlingIou.amount - parsedSettleAmount))
            : settlingIou.amount;
          return (
            <div className="space-y-4">
              <div
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5",
                  settlingIou.type === "lent"
                    ? "bg-emerald-500/10 border-emerald-500/25"
                    : "bg-rose-500/10 border-rose-500/25",
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {settlingIou.personName}
                  </p>
                  <p className="text-xs text-white/50">
                    {settlingIou.type === "lent"
                      ? tr("Pays you back", "يسدّد لك")
                      : tr("You pay back", "تسدّد له")}
                  </p>
                </div>
                <span
                  className={cn(
                    "font-mono font-bold tabular-nums ltr-nums text-sm flex-shrink-0",
                    settlingIou.type === "lent" ? "text-emerald-400" : "text-rose-400",
                    blur,
                  )}
                >
                  {formatCurrency(settlingIou.amount, settleCur)}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="iou-settle-amount" className="label-base !mb-0">
                    {tr(`Amount to Settle (${settleCur})`, `مبلغ التسوية (${settleCur})`)}
                  </label>
                  <button
                    type="button"
                    onClick={() => setSettleAmountInput(String(settlingIou.amount))}
                    className="text-[11px] font-semibold text-blue-400 hover:text-blue-300"
                  >
                    {tr("Full amount", "المبلغ بالكامل")}
                  </button>
                </div>
                <input
                  id="iou-settle-amount"
                  type="number"
                  dir="ltr"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max={settlingIou.amount}
                  value={settleAmountInput}
                  onChange={(e) => setSettleAmountInput(e.target.value)}
                  className="input-base font-mono font-bold"
                />
                {!settleAmountValid && (
                  <p className="text-[11px] text-rose-400 mt-1">
                    {tr("Enter an amount between 0.01 and", "أدخل مبلغاً بين 0.01 و")}{" "}
                    <span className="ltr-nums">
                      {formatCurrency(settlingIou.amount, settleCur)}
                    </span>
                    .
                  </p>
                )}
                {settleAmountValid && remainingAfter > 0 && (
                  <p className="text-[11px] text-amber-300/90 mt-1">
                    {tr(
                      "Partial payment — remaining balance will be",
                      "دفعة جزئية — الرصيد المتبقي سيكون",
                    )}{" "}
                    <strong className={cn("font-mono ltr-nums", blur)}>
                      {formatCurrency(remainingAfter, settleCur)}
                    </strong>
                    .
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="iou-settle-account" className="label-base">
                  {settlingIou.type === "lent"
                    ? tr("Deposit into account", "الإيداع في حساب")
                    : tr("Pay from account", "الدفع من حساب")}
                </label>
                <select
                  id="iou-settle-account"
                  value={resolvedSettleAccountId}
                  onChange={(e) => setSettleAccountId(e.target.value)}
                  className="input-base"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id} className="bg-[#111827]">
                      {acc.name} ({getAccountBalanceCurrency(acc)})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-white/40 mt-1.5">
                  {tr(
                    "A transaction is logged and the account balance updates automatically.",
                    "سيتم تسجيل معاملة وتحديث رصيد الحساب تلقائياً.",
                  )}
                </p>
              </div>
            </div>
          );
        })()}
    </Modal>
  );
}
