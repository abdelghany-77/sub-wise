import {
  AlertTriangle,
  Edit3,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/FormFields";
import { cn, formatCurrency } from "../../../lib/utils";
import type { InvestmentHolding } from "../../../types/investments";
import type { TranslateFn } from "./helpers";

interface DecisionHeaderSectionProps {
  assetClassLabel: string;
  cur: string;
  updatedAt?: string | null;
  lang: string;
  price: number;
  changePercent: number;
  isFixed: boolean;
  holding?: InvestmentHolding | null;
  refreshing: boolean;
  errMsg?: string;
  showManualEdit: boolean;
  editManualPrice: string;
  editTargetExit: string;
  blur: string | false;
  tr: TranslateFn;
  onRefresh: () => void;
  onToggleManualEdit: () => void;
  onOpenDelete: () => void;
  onChangeManualPrice: (v: string) => void;
  onChangeTargetExit: (v: string) => void;
  onSaveManualOverrides: (e: React.FormEvent) => void;
}

export function DecisionHeaderSection({
  assetClassLabel,
  cur,
  updatedAt,
  lang,
  price,
  changePercent,
  isFixed,
  holding,
  refreshing,
  errMsg,
  showManualEdit,
  editManualPrice,
  editTargetExit,
  blur,
  tr,
  onRefresh,
  onToggleManualEdit,
  onOpenDelete,
  onChangeManualPrice,
  onChangeTargetExit,
  onSaveManualOverrides,
}: DecisionHeaderSectionProps) {
  return (
    <>
      {/* Top Metadata & Price Strip */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2 text-xs text-white/50 flex-wrap">
            <span>{assetClassLabel}</span>
            <span>·</span>
            <span className="ltr-nums">{cur}</span>
            {updatedAt && (
              <>
                <span>·</span>
                <span>
                  {tr("Updated", "آخر تحديث")}{" "}
                  <span className="ltr-nums">
                    {new Date(updatedAt).toLocaleTimeString(
                      lang === "ar" ? "ar-EG" : undefined,
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )}
                  </span>
                </span>
              </>
            )}
          </div>
          <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
            <span className={cn("text-2xl sm:text-3xl font-extrabold font-mono text-white tabular-nums ltr-nums break-words", blur)}>
              {formatCurrency(price, cur)}
            </span>
            {!isFixed && (
              <span
                className={cn(
                  "text-xs font-mono font-bold tabular-nums inline-flex items-center gap-0.5 ltr-nums",
                  changePercent >= 0 ? "text-emerald-400" : "text-rose-400",
                )}
              >
                {changePercent >= 0 ? (
                  <TrendingUp size={13} />
                ) : (
                  <TrendingDown size={13} />
                )}
                {changePercent >= 0 ? "+" : ""}
                {changePercent.toFixed(2)}% {tr("today", "اليوم")}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {!isFixed && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onRefresh}
              disabled={refreshing}
              className="min-h-[38px]"
            >
              <RefreshCw size={13} className={cn(refreshing && "animate-spin")} />
              {tr("Refresh", "تحديث")}
            </Button>
          )}
          {holding && !isFixed && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onToggleManualEdit}
              className="min-h-[38px]"
            >
              <Edit3 size={13} />
              {tr("Price / Target", "السعر / الهدف")}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onOpenDelete}
            className="min-h-[38px] text-rose-400 hover:bg-rose-500/15"
            aria-label={tr("Delete asset", "حذف الأصل")}
          >
            <Trash2 size={14} />
          </Button>
        </div>
      </div>

      {errMsg && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-center gap-2">
          <AlertTriangle size={14} className="flex-shrink-0 text-amber-400" />
          <span>
            {tr(
              `Live feed notice: ${errMsg}. Showing latest saved/manual price.`,
              `تنبيه البث المباشر: ${errMsg}. يتم عرض آخر سعر محفوظ أو يدوي.`,
            )}
          </span>
        </div>
      )}

      {/* Optional Manual Price / Exit Target Editor */}
      {showManualEdit && holding && (
        <form
          onSubmit={onSaveManualOverrides}
          className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.1] grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end"
        >
          <Input
            label={tr(`Manual Price Override (${cur})`, `تعديل السعر يدوياً (${cur})`)}
            type="number"
            step="any"
            value={editManualPrice}
            onChange={(e) => onChangeManualPrice(e.target.value)}
            placeholder={tr("Leave blank for live price", "اتركه فارغاً للسعر المباشر")}
          />
          <Input
            label={tr(`Personal Exit Target (${cur})`, `سعر البيع المستهدف (${cur})`)}
            type="number"
            step="any"
            value={editTargetExit}
            onChange={(e) => onChangeTargetExit(e.target.value)}
            placeholder={tr("Optional sell target", "هدف بيع اختياري")}
          />
          <Button type="submit" size="sm" className="min-h-[42px]">
            {tr("Save Settings", "حفظ الإعدادات")}
          </Button>
        </form>
      )}
    </>
  );
}
