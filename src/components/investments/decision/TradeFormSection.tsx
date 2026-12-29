import { ArrowRightLeft, Calculator } from "lucide-react";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/FormFields";
import { cn, formatCurrency } from "../../../lib/utils";
import type { WatchlistItem } from "../../../types/investments";
import type { SimulationResult, TranslateFn } from "./helpers";

interface WatchlistConvertBannerProps {
  watchlistItem: WatchlistItem;
  cur: string;
  showBuyWatchlist: boolean;
  watchBuyQty: string;
  watchBuyPrice: string;
  tr: TranslateFn;
  onToggleBuyWatchlist: () => void;
  onChangeWatchBuyQty: (v: string) => void;
  onChangeWatchBuyPrice: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function WatchlistConvertBanner({
  watchlistItem,
  cur,
  showBuyWatchlist,
  watchBuyQty,
  watchBuyPrice,
  tr,
  onToggleBuyWatchlist,
  onChangeWatchBuyQty,
  onChangeWatchBuyPrice,
  onSubmit,
}: WatchlistConvertBannerProps) {
  return (
    <div className="p-3.5 rounded-xl bg-accent/10 border border-accent/25 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-ink">
          <strong className="text-ink">{tr("Watching this asset", "أصل في قائمة المتابعة")}</strong>
          {watchlistItem.targetBuyPrice ? (
            <span className="text-muted">
              {" "}
              · {tr("Your target entry:", "سعر الشراء المستهدف:")}{" "}
              <span className="font-mono text-accent font-semibold ltr-nums">
                {formatCurrency(watchlistItem.targetBuyPrice, cur)}
              </span>
            </span>
          ) : null}
        </div>
        <Button type="button" size="sm" onClick={onToggleBuyWatchlist} className="min-h-[38px]">
          <ArrowRightLeft size={13} />
          {tr("Buy & Move to Portfolio", "شراء ونقل إلى المحفظة")}
        </Button>
      </div>
      {showBuyWatchlist && (
        <form
          onSubmit={onSubmit}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end pt-2 border-t border-border"
        >
          <Input
            label={tr("Quantity Bought", "الكمية المشتراة")}
            type="number"
            step="any"
            value={watchBuyQty}
            onChange={(e) => onChangeWatchBuyQty(e.target.value)}
            placeholder={tr("e.g. 50", "مثال: 50")}
            required
          />
          <Input
            label={tr(`Buy Price (${cur})`, `سعر الشراء (${cur})`)}
            type="number"
            step="any"
            value={watchBuyPrice}
            onChange={(e) => onChangeWatchBuyPrice(e.target.value)}
            required
          />
          <Button type="submit" size="sm" className="min-h-[42px]">
            {tr("Confirm Purchase", "تأكيد الشراء")}
          </Button>
        </form>
      )}
    </div>
  );
}

interface TradeFormSectionProps {
  cur: string;
  livePrice: number;
  simAction: "buy" | "sell";
  simAmount: string;
  simPrice: string;
  simulation: SimulationResult | null;
  tr: TranslateFn;
  onChangeSimAction: (action: "buy" | "sell") => void;
  onChangeSimAmount: (v: string) => void;
  onChangeSimPrice: (v: string) => void;
  onCommitSimulation: () => void;
}

export function TradeFormSection({
  cur,
  livePrice,
  simAction,
  simAmount,
  simPrice,
  simulation,
  tr,
  onChangeSimAction,
  onChangeSimAmount,
  onChangeSimPrice,
  onCommitSimulation,
}: TradeFormSectionProps) {
  return (
    <div className="p-3.5 rounded-2xl bg-surface border border-border space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-ink flex items-center gap-1.5">
          <Calculator size={14} className="text-accent" />
          {tr(
            "What-If Decision Simulator (DCA / Partial Trim)",
            "محاكي القرار (شراء تعزيزي / بيع جزئي)",
          )}
        </h4>
        <div className="flex bg-card rounded-lg p-0.5 border border-border">
          <button
            type="button"
            onClick={() => onChangeSimAction("buy")}
            className={cn(
              "px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors",
              simAction === "buy"
                ? "bg-up/15 text-up border border-up/30"
                : "text-muted hover:text-ink border border-transparent",
            )}
          >
            {tr("Simulate Buy", "محاكاة شراء")}
          </button>
          <button
            type="button"
            onClick={() => onChangeSimAction("sell")}
            className={cn(
              "px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors",
              simAction === "sell"
                ? "bg-down/15 text-down border border-down/30"
                : "text-muted hover:text-ink border border-transparent",
            )}
          >
            {tr("Simulate Sell", "محاكاة بيع")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Input
          label={
            simAction === "buy"
              ? tr(`Cash to Invest (${cur})`, `المبلغ المراد استثماره (${cur})`)
              : tr(`Amount to Trim (${cur})`, `المبلغ المراد بيعه (${cur})`)
          }
          type="number"
          step="any"
          value={simAmount}
          onChange={(e) => onChangeSimAmount(e.target.value)}
          placeholder={tr("e.g. 10000", "مثال: 10000")}
        />
        <Input
          label={tr(
            `Execution Price (${cur}, defaults to live)`,
            `سعر التنفيذ (${cur}، افتراضياً المباشر)`,
          )}
          type="number"
          step="any"
          value={simPrice}
          onChange={(e) => onChangeSimPrice(e.target.value)}
          placeholder={String(livePrice)}
        />
      </div>

      {simulation && (
        <div className="p-3 rounded-xl bg-bg border border-border flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-1.5 text-xs">
            <div>
              <span className="text-muted block text-[10px]">
                {simAction === "buy"
                  ? tr("New Avg Cost", "متوسط التكلفة الجديد")
                  : tr("Realized P/L", "الربح / الخسارة المحققة")}
              </span>
              <span className="font-mono font-bold text-ink tabular-nums ltr-nums">
                {simAction === "buy"
                  ? formatCurrency(simulation.newAvg, cur)
                  : `${simulation.realizedPreview >= 0 ? "+" : "-"}${formatCurrency(Math.abs(simulation.realizedPreview), cur)}`}
              </span>
            </div>
            <div>
              <span className="text-muted block text-[10px]">
                {tr("New Quantity", "الكمية الجديدة")}
              </span>
              <span className="font-mono font-bold text-ink tabular-nums ltr-nums">
                {simulation.newQty.toFixed(2)} ({simAction === "buy" ? "+" : "-"}
                {simulation.qtyDelta.toFixed(2)})
              </span>
            </div>
            <div>
              <span className="text-muted block text-[10px]">
                {tr("New Portfolio Weight", "الوزن الجديد بالمحفظة")}
              </span>
              <span
                className={cn(
                  "font-mono font-bold tabular-nums ltr-nums",
                  simulation.exceedsCap ? "text-warn" : "text-up",
                )}
              >
                {simulation.newWeight.toFixed(1)}%
                {simulation.exceedsCap ? tr(" (Over cap)", " (فوق الحد)") : ""}
              </span>
            </div>
          </div>
          <Button type="button" size="sm" onClick={onCommitSimulation} className="min-h-[38px]">
            {tr("Commit Trade", "تنفيذ العملية")}
          </Button>
        </div>
      )}
    </div>
  );
}
