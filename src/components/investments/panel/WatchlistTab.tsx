import { Plus } from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { Skeleton } from "../../ui/Skeleton";
import { Sparkline } from "../Sparkline";
import { VERDICT_META } from "../../../lib/taVerdictMeta";
import { cn, formatCurrency } from "../../../lib/utils";
import {
  getAssetClassLabel,
  type EvaluatedWatchlist,
  type TranslateFn,
} from "./types";

interface WatchlistTabProps {
  evaluatedWatchlist: EvaluatedWatchlist[];
  tr: TranslateFn;
  onSelectWatch: (id: string) => void;
  onAddWatchlist: () => void;
}

export function WatchlistTab({
  evaluatedWatchlist,
  tr,
  onSelectWatch,
  onAddWatchlist,
}: WatchlistTabProps) {
  return (
    <div className="space-y-3">
      {evaluatedWatchlist.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm text-white/60">
            {tr(
              "Your watchlist is empty. Add specific stocks or gold assets you're interested in to get live Buy Zone alerts before buying.",
              "قائمة المراقبة فارغة. أضف الأسهم أو الذهب التي تتابعها لتصلك تنبيهات عند الوصول لسعر الشراء المستهدف.",
            )}
          </p>
          <Button
            type="button"
            size="sm"
            icon={<Plus size={15} />}
            onClick={onAddWatchlist}
          >
            {tr("Add Stock to Watchlist", "أضف أصل للمراقبة")}
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {evaluatedWatchlist.map((ew) => {
            const { item, analysis } = ew;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectWatch(item.id)}
                className="glass-card-hover p-4 text-start space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white leading-snug line-clamp-2">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-white/45 mt-0.5">
                      <span className="font-mono text-white/65 ltr-nums">{item.symbol}</span> ·{" "}
                      {getAssetClassLabel(item.assetClass, tr)}
                    </p>
                  </div>
                  {analysis ? (
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-md text-[11px] font-bold border whitespace-nowrap flex-shrink-0",
                        VERDICT_META[analysis.verdict].badgeClass,
                      )}
                    >
                      {analysis.verdictLabel}
                    </span>
                  ) : (
                    <Skeleton className="h-5 w-20 rounded-md flex-shrink-0" />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-lg font-extrabold font-mono text-white tabular-nums ltr-nums">
                      {formatCurrency(ew.livePrice, item.currency)}
                    </span>
                    <span
                      className={cn(
                        "text-xs font-mono font-semibold tabular-nums ltr-nums",
                        ew.changePercent >= 0
                          ? "text-emerald-400"
                          : "text-rose-400",
                      )}
                    >
                      {ew.changePercent >= 0 ? "+" : ""}
                      {ew.changePercent.toFixed(2)}%
                    </span>
                  </div>
                  <div dir="ltr" className="flex-shrink-0">
                    <Sparkline candles={ew.candles} width={78} height={26} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-white/[0.06]">
                  <div>
                    <span className="text-white/45 block">{tr("Suggested Buy Zone", "منطقة الشراء المقترحة")}</span>
                    {analysis ? (
                      <span className="font-mono font-semibold text-emerald-300 tabular-nums ltr-nums">
                        {analysis.buyZone[0]} – {analysis.buyZone[1]}
                      </span>
                    ) : (
                      <Skeleton className="h-3.5 w-20 mt-0.5 rounded" />
                    )}
                  </div>
                  <div className="text-end">
                    <span className="text-white/45 block">
                      {item.targetBuyPrice
                        ? tr("Your Target Entry", "سعر الشراء المستهدف")
                        : tr("Target 1 / Stop", "هدف 1 / وقف خسارة")}
                    </span>
                    {item.targetBuyPrice ? (
                      <span className="font-mono font-semibold text-white/80 tabular-nums ltr-nums">
                        {formatCurrency(item.targetBuyPrice, item.currency)}
                      </span>
                    ) : analysis ? (
                      <span className="font-mono font-semibold text-white/80 tabular-nums ltr-nums">
                        {`${analysis.target1} / ${analysis.stopLoss}`}
                      </span>
                    ) : (
                      <Skeleton className="h-3.5 w-20 mt-0.5 ms-auto rounded" />
                    )}
                  </div>
                </div>

                {analysis ? (
                  <p className="text-[11px] text-white/55 line-clamp-2 leading-snug">
                    {analysis.actionSummary}
                  </p>
                ) : (
                  <Skeleton className="h-3.5 w-3/4 rounded" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
