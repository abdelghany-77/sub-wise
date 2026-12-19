import { ChevronDown, ChevronUp } from "lucide-react";
import { Input } from "../../ui/FormFields";
import type { GoldFormPreset } from "../../../lib/goldPresets";
import type { InvestmentAssetClass } from "../../../types/investments";
import type { GoldHoldingMetrics, TranslateFn } from "./types";

interface HoldingDetailsStepProps {
  mode: "holding" | "watchlist";
  assetClass: InvestmentAssetClass;
  isPieceBasedGold: boolean;
  goldPreset: GoldFormPreset;
  goldMetrics: GoldHoldingMetrics;
  currency: string;
  quantity: string;
  date: string;
  showCustomPrice: boolean;
  avgCost: string;
  liveHintPrice: number | null;
  targetExitPrice: string;
  targetBuyPrice: string;
  notes: string;
  tr: TranslateFn;
  onChangeQuantity: (v: string) => void;
  onChangeDate: (v: string) => void;
  onToggleCustomPrice: () => void;
  onChangeAvgCost: (v: string) => void;
  onChangeTargetExitPrice: (v: string) => void;
  onChangeTargetBuyPrice: (v: string) => void;
  onChangeNotes: (v: string) => void;
}

export function HoldingDetailsStep({
  mode,
  assetClass,
  isPieceBasedGold,
  goldPreset,
  goldMetrics,
  currency,
  quantity,
  date,
  showCustomPrice,
  avgCost,
  liveHintPrice,
  targetExitPrice,
  targetBuyPrice,
  notes,
  tr,
  onChangeQuantity,
  onChangeDate,
  onToggleCustomPrice,
  onChangeAvgCost,
  onChangeTargetExitPrice,
  onChangeTargetBuyPrice,
  onChangeNotes,
}: HoldingDetailsStepProps) {
  if (mode === "holding") {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!isPieceBasedGold && (
            <Input
              label={
                assetClass === "gold"
                  ? goldPreset.isFund
                    ? tr("Units / Shares Owned", "عدد الوثائق")
                    : tr("Weight in Grams", "الوزن بالجرام")
                  : tr("Quantity / Shares", "عدد الأسهم / الكمية")
              }
              type="number"
              step="any"
              min="0.000001"
              value={quantity}
              onChange={(e) => onChangeQuantity(e.target.value)}
              placeholder={assetClass === "gold" ? "10" : "100"}
              required
            />
          )}
          <Input
            label={tr("Purchase Date", "تاريخ الشراء")}
            type="date"
            value={date}
            onChange={(e) => onChangeDate(e.target.value)}
          />
        </div>

        <div className="rounded-xl bg-white/[0.02] border border-white/[0.07] overflow-hidden">
          <button
            type="button"
            onClick={onToggleCustomPrice}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs text-white/65 hover:text-white transition-colors"
          >
            <span>
              {avgCost
                ? tr(
                    `Custom buy price set: ${avgCost} ${currency}`,
                    `سعر شراء مخصص: ${avgCost} ${currency}`,
                  )
                : tr(
                    "Optional: Bought earlier at a different price? (Defaults to live price)",
                    "اختياري: اشتريت بسعر سابق مختلف؟ (الافتراضي السعر المباشر)",
                  )}
            </span>
            {showCustomPrice ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {showCustomPrice && (
            <div className="px-3.5 pb-3.5 pt-1 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-white/[0.06]">
              <Input
                label={
                  isPieceBasedGold
                    ? tr(`Buy Price / Piece (${currency})`, `سعر شراء القطعة (${currency})`)
                    : assetClass === "gold" && !goldPreset.isFund
                      ? tr(`Buy Price / Gram (${currency})`, `سعر شراء الجرام (${currency})`)
                      : tr(`Avg Buy Price (${currency})`, `متوسط سعر الشراء (${currency})`)
                }
                type="number"
                step="any"
                min="0.000001"
                value={avgCost}
                onChange={(e) => onChangeAvgCost(e.target.value)}
                placeholder={
                  isPieceBasedGold && goldMetrics.liveUnitPriceEgp !== null
                    ? `${tr("Auto", "تلقائي")}: ${goldMetrics.liveUnitPriceEgp}`
                    : liveHintPrice !== null
                      ? `${tr("Auto", "تلقائي")}: ${liveHintPrice}`
                      : tr("Leave blank for live price", "اتركه فارغاً للسعر المباشر")
                }
              />
              <Input
                label={tr(`Personal Target Sell (${currency})`, `سعر البيع المستهدف (${currency})`)}
                type="number"
                step="any"
                value={targetExitPrice}
                onChange={(e) => onChangeTargetExitPrice(e.target.value)}
                placeholder={tr("Optional take-profit", "اختياري")}
              />
              <Input
                label={tr("Notes (optional)", "ملاحظات (اختياري)")}
                value={notes}
                onChange={(e) => onChangeNotes(e.target.value)}
                placeholder={tr("Thesis or broker", "الوسيط أو الملاحظة")}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <Input
        label={tr(
          `Target Buy Price (${currency}, optional)`,
          `سعر الشراء المستهدف (${currency}، اختياري)`,
        )}
        type="number"
        step="any"
        value={targetBuyPrice}
        onChange={(e) => onChangeTargetBuyPrice(e.target.value)}
        placeholder={tr("Alert when price reaches this level", "تنبيه عند وصول السعر لهذا المستوى")}
      />
      <Input
        label={tr("Why are you watching this? (optional)", "سبب المراقبة (اختياري)")}
        value={notes}
        onChange={(e) => onChangeNotes(e.target.value)}
        placeholder={tr("e.g. Waiting for pullback to support", "مثال: بانتظار تصحيح السعر")}
      />
    </div>
  );
}
