import { Check } from "lucide-react";
import { cn, getCurrencySymbol } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type { Account } from "../../types";

interface TransferFieldsSectionProps {
  accounts: Account[];
  sourceAccountId: string;
  toAccountId: string;
  onSelectDestination: (accountId: string) => void;
  isCrossCurrencyTransfer: boolean;
  displayCurrency: string;
  destCurrency: string;
  toAmount: string;
  onToAmountChange: (value: string) => void;
  toAccountError?: string;
  toAmountError?: string;
}

export function TransferFieldsSection({
  accounts,
  sourceAccountId,
  toAccountId,
  onSelectDestination,
  isCrossCurrencyTransfer,
  displayCurrency,
  destCurrency,
  toAmount,
  onToAmountChange,
  toAccountError,
  toAmountError,
}: TransferFieldsSectionProps) {
  const { tr } = useT();

  return (
    <div className="space-y-3">
      <div>
        <span className="text-[11px] font-semibold text-white/50 uppercase tracking-wider block mb-1.5">
          {tr("To Destination Account", "إلى حساب الوجهة")}
        </span>
        <div className="flex gap-2 overflow-x-auto pb-1.5 scrollbar-thin">
          {accounts
            .filter((a) => a.id !== sourceAccountId)
            .map((acc) => {
              const isSelected = toAccountId === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onSelectDestination(acc.id)}
                  className={cn(
                    "px-3 py-2 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all flex-shrink-0 border",
                    isSelected
                      ? "bg-sky-600 text-white border-sky-400 shadow-md shadow-sky-900/40"
                      : "bg-white/[0.04] text-white/60 hover:text-white border-white/[0.08]",
                  )}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: acc.color }}
                  />
                  <span>{acc.name}</span>
                  {isSelected && <Check size={12} strokeWidth={3} />}
                </button>
              );
            })}
        </div>
        {toAccountError && (
          <p className="text-xs text-rose-400 mt-1">{toAccountError}</p>
        )}
      </div>

      {isCrossCurrencyTransfer && (
        <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/25 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="transfer-dest-amount"
              className="text-[11px] font-semibold text-sky-300 uppercase tracking-wider"
            >
              {tr(
                `Destination Receives (${destCurrency})`,
                `المبلغ المستلم (${destCurrency})`,
              )}
            </label>
            <span className="text-[10px] text-white/45 ltr-nums">
              {displayCurrency} → {destCurrency}
            </span>
          </div>
          <div dir="ltr" className="flex items-center gap-2">
            <span className="text-sm font-bold text-sky-300 font-mono">
              {getCurrencySymbol(destCurrency)}
            </span>
            <input
              id="transfer-dest-amount"
              type="number"
              step="any"
              inputMode="decimal"
              value={toAmount}
              onChange={(e) => onToAmountChange(e.target.value)}
              placeholder="0.00"
              className="input-base py-1.5 font-mono font-bold text-sm"
            />
          </div>
          {toAmountError && (
            <p className="text-xs text-rose-400">{toAmountError}</p>
          )}
        </div>
      )}
    </div>
  );
}
