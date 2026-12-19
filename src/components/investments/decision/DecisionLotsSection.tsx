import { Plus } from "lucide-react";
import { Button } from "../../ui/Button";
import { Input, Select } from "../../ui/FormFields";
import { cn, formatCurrency, formatDate } from "../../../lib/utils";
import type { InvestmentHolding } from "../../../types/investments";
import { getLotTypeLabel, type TranslateFn } from "./helpers";

interface DecisionLotsSectionProps {
  holding: InvestmentHolding;
  cur: string;
  showTradeForm: boolean;
  tradeType: "buy" | "sell" | "dividend";
  tradeQty: string;
  tradePrice: string;
  tradeFee: string;
  tradeDate: string;
  tradeNote: string;
  blur: string | false;
  tr: TranslateFn;
  onToggleTradeForm: () => void;
  onChangeTradeType: (t: "buy" | "sell" | "dividend") => void;
  onChangeTradeQty: (v: string) => void;
  onChangeTradePrice: (v: string) => void;
  onChangeTradeFee: (v: string) => void;
  onChangeTradeDate: (v: string) => void;
  onChangeTradeNote: (v: string) => void;
  onSubmitTrade: (e: React.FormEvent) => void;
}

export function DecisionLotsSection({
  holding,
  cur,
  showTradeForm,
  tradeType,
  tradeQty,
  tradePrice,
  tradeFee,
  tradeDate,
  tradeNote,
  blur,
  tr,
  onToggleTradeForm,
  onChangeTradeType,
  onChangeTradeQty,
  onChangeTradePrice,
  onChangeTradeFee,
  onChangeTradeDate,
  onChangeTradeNote,
  onSubmitTrade,
}: DecisionLotsSectionProps) {
  return (
    <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h4 className="text-xs font-semibold text-white">
          {tr("Position Activity & Lots", "سجل عمليات الأصل")} ({holding.lots.length})
        </h4>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onToggleTradeForm}
          className="min-h-[36px]"
        >
          <Plus size={13} />
          {tr("Log Buy / Sell / Dividend", "تسجيل شراء / بيع / توزيعات")}
        </Button>
      </div>

      {showTradeForm && (
        <form
          onSubmit={onSubmitTrade}
          className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.09] space-y-2.5"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <Select
              label={tr("Action", "نوع العملية")}
              value={tradeType}
              onChange={(e) => onChangeTradeType(e.target.value as "buy" | "sell" | "dividend")}
              options={[
                { value: "buy", label: tr("Buy / Add", "شراء / إضافة") },
                { value: "sell", label: tr("Sell / Trim", "بيع / تخفيف") },
                { value: "dividend", label: tr("Dividend / Coupon", "توزيعات / كوبون") },
              ]}
            />
            {tradeType !== "dividend" && (
              <Input
                label={tr("Quantity", "الكمية")}
                type="number"
                step="any"
                value={tradeQty}
                onChange={(e) => onChangeTradeQty(e.target.value)}
                required
              />
            )}
            <Input
              label={
                tradeType === "dividend"
                  ? tr(`Total Payout (${cur})`, `إجمالي التوزيع (${cur})`)
                  : tr(`Price / Unit (${cur})`, `سعر الوحدة (${cur})`)
              }
              type="number"
              step="any"
              value={tradePrice}
              onChange={(e) => onChangeTradePrice(e.target.value)}
              required
            />
            <Input
              label={tr("Date", "التاريخ")}
              type="date"
              value={tradeDate}
              onChange={(e) => onChangeTradeDate(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
            <Input
              label={tr("Brokerage Fee (optional)", "عمولة السمسرة (اختياري)")}
              type="number"
              step="any"
              value={tradeFee}
              onChange={(e) => onChangeTradeFee(e.target.value)}
              placeholder="0"
            />
            <Input
              label={tr("Note", "ملاحظة")}
              value={tradeNote}
              onChange={(e) => onChangeTradeNote(e.target.value)}
              placeholder={tr("Optional note", "ملاحظة اختيارية")}
            />
            <Button type="submit" size="sm" className="min-h-[42px]">
              {tr("Save Entry", "حفظ العملية")}
            </Button>
          </div>
        </form>
      )}

      <div className="divide-y divide-white/[0.05] max-h-44 overflow-y-auto">
        {(Array.isArray(holding.lots) ? holding.lots : []).map((lot) => (
          <div key={lot.id} className="py-2 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span
                className={cn(
                  "font-semibold",
                  lot.type === "buy"
                    ? "text-emerald-400"
                    : lot.type === "sell"
                      ? "text-rose-400"
                      : "text-amber-300",
                )}
              >
                {getLotTypeLabel(lot.type, tr)}
              </span>
              <span className="text-white/45">
                {" "}
                · <span className="ltr-nums">{formatDate(lot.date)}</span>
                {lot.note ? ` · ${lot.note}` : ""}
              </span>
            </div>
            <div
              className={cn(
                "font-mono text-end tabular-nums ltr-nums text-white/80 whitespace-nowrap",
                blur,
              )}
            >
              {lot.type === "dividend"
                ? `+${formatCurrency(lot.price * Math.max(1, lot.quantity), cur)}`
                : `${lot.quantity} @ ${formatCurrency(lot.price, cur)}`}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
