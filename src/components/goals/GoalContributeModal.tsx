import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input } from "../ui/FormFields";
import { formatCurrency, cn } from "../../lib/utils";
import type { Account, SavingsGoal } from "../../types";
import { useT } from "../../lib/i18n";
import { QUICK_AMOUNTS } from "./goalUtils";

interface GoalContributeModalProps {
  goal: SavingsGoal | undefined;
  accounts: Account[];
  amount: string;
  onAmountChange: (val: string) => void;
  error: string;
  onClearError: () => void;
  fromAccountId: string;
  onFromAccountChange: (val: string) => void;
  remaining: number;
  suggestion: number;
  privacyMode: boolean;
  onClose: () => void;
  onSubmit: () => void;
}

export function GoalContributeModal({
  goal: contributeGoal,
  accounts,
  amount: contributeAmount,
  onAmountChange,
  error: contributeError,
  onClearError,
  fromAccountId: contributeFrom,
  onFromAccountChange,
  remaining: contributeRemaining,
  suggestion: contributeSuggestion,
  privacyMode,
  onClose,
  onSubmit,
}: GoalContributeModalProps) {
  const { t, tr } = useT();
  const blur = privacyMode && "privacy-blur";

  return (
    <Modal
      isOpen={!!contributeGoal}
      onClose={onClose}
      title={
        contributeGoal
          ? tr(`Add to ${contributeGoal.name}`, `إضافة إلى ${contributeGoal.name}`)
          : tr("Add Funds", "إضافة مبلغ")
      }
      size="sm"
      footer={
        <div className="flex gap-3">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            {t("common.cancel")}
          </Button>
          <Button variant="income" onClick={onSubmit} className="flex-1">
            {tr("Add Funds", "إضافة المبلغ")}
          </Button>
        </div>
      }
    >
      {contributeGoal && (
        <div className="space-y-4">
          <p className="text-sm text-white/50">
            <span className={cn("font-mono text-white/80 ltr-nums", blur)}>
              {formatCurrency(contributeRemaining, contributeGoal.currency)}
            </span>{" "}
            {tr("left to reach your target.", "متبقي للوصول إلى هدفك.")}
          </p>
          <Input
            label={tr(
              `Amount (${contributeGoal.currency})`,
              `المبلغ (${contributeGoal.currency})`,
            )}
            type="number"
            dir="ltr"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="0.00"
            value={contributeAmount}
            onChange={(e) => {
              onAmountChange(e.target.value);
              onClearError();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") onSubmit();
            }}
            error={contributeError}
            autoFocus
          />
          {contributeGoal.accountId && (
            <label className="block space-y-1">
              <span className="label-base !mb-0">
                {tr("Move money from", "تحويل المبلغ من")}
              </span>
              <select
                className="input-base text-sm [&>option]:bg-[#111827]"
                value={contributeFrom}
                onChange={(e) => {
                  onFromAccountChange(e.target.value);
                  onClearError();
                }}
              >
                <option value="">
                  {tr(
                    "Just track it (don't move money)",
                    "متابعة فقط (بدون تحويل أموال)",
                  )}
                </option>
                {accounts
                  .filter((a) => a.id !== contributeGoal.accountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
              <span className="text-[11px] text-white/40">
                {tr(
                  `Creates a transfer into ${accounts.find((a) => a.id === contributeGoal.accountId)?.name ?? "the linked account"}.`,
                  `يُنشئ تحويلاً إلى ${accounts.find((a) => a.id === contributeGoal.accountId)?.name ?? "الحساب المرتبط"}.`,
                )}
              </span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            {contributeSuggestion > 0 && (
              <button
                type="button"
                onClick={() => onAmountChange(String(contributeSuggestion))}
                className="px-2.5 py-1 rounded-full text-xs border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition-colors"
              >
                {tr("Monthly need", "الاحتياج الشهري")} ·{" "}
                <span className="ltr-nums">
                  {contributeSuggestion.toLocaleString("en-US")}
                </span>
              </button>
            )}
            {QUICK_AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => onAmountChange(String(a))}
                className="px-2.5 py-1 rounded-full text-xs border border-white/[0.1] bg-white/[0.04] text-white/70 hover:bg-white/[0.09] transition-colors ltr-nums"
              >
                {a.toLocaleString("en-US")}
              </button>
            ))}
            {contributeRemaining > 0 && (
              <button
                type="button"
                onClick={() => onAmountChange(String(contributeRemaining))}
                className="px-2.5 py-1 rounded-full text-xs border border-white/[0.1] bg-white/[0.04] text-white/70 hover:bg-white/[0.09] transition-colors"
              >
                {tr("Fill remaining", "إكمال المتبقي")}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
