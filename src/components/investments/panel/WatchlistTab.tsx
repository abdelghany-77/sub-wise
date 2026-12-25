import { Plus } from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { Skeleton } from "../../ui/Skeleton";
import { Sparkline } from "../Sparkline";
import { getLocalizedVerdictLabel, VERDICT_META } from "../../../lib/taVerdictMeta";
import { cn, formatCurrency } from "../../../lib/utils";
import { getAssetClassLabel, type EvaluatedWatchlist, type TranslateFn } from "./types";

interface WatchlistTabProps {
  evaluatedWatchlist: EvaluatedWatchlist[];
  isRtl: boolean;
  tr: TranslateFn;
  onSelectWatch: (id: string) => void;
  onAddWatchlist: () => void;
}

export function WatchlistTab({
  evaluatedWatchlist,
  isRtl,
  tr,
  onSelectWatch,
  onAddWatchlist,
}: WatchlistTabProps) {
  return (
    <div className="space-y-3">
      {evaluatedWatchlist.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm text-muted">
            {tr(
              "Your watchlist is empty. Add stocks or gold assets to track entry zones and target prices.",
              "قائمة المراقبة فارغة. أضف الأسهم أو الذهب التي تتابعها لتصلك تنبيهات عند الوصول لسعر الشراء المستهدف.",
            )}
          </p>
          <Button type="button" size="sm" icon={<Plus size={15} />} onClick={onAddWatchlist}>
            {tr("Add Asset to Watchlist", "أضف أصل للمراقبة")}
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {evaluatedWatchlist.map((ew) => {
            const { item, analysis } = ew;
            const targetDistPct =
              item.targetBuyPrice && item.targetBuyPrice > 0 && ew.livePrice > 0
                ? ((ew.livePrice - item.targetBuyPrice) / item.targetBuyPrice) * 100
                : null;
            const range52 = analysis?.metrics.range52Position ?? null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectWatch(item.id)}
                className="glass-card-hover p-4 text-start space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink truncate">{item.name}</p>
                    <p className="text-[11px] text-muted mt-0.5">
                      <span className="font-semibold text-ink/80 ltr-nums">{item.symbol}</span> ·{" "}
                      {getAssetClassLabel(item.assetClass, tr)}
                    </p>
                  </div>
                  {analysis ? (
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap flex-shrink-0",
                        VERDICT_META[analysis.verdict].badgeClass,
                      )}
                    >
                      {getLocalizedVerdictLabel(analysis.verdict, false, isRtl, true)}
                    </span>
                  ) : (
                    <Skeleton className="h-5 w-20 rounded-md flex-shrink-0" />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-lg font-extrabold text-ink tabular-nums ltr-nums">
                      {formatCurrency(ew.livePrice, item.currency)}
                    </span>
                    <span
                      className={cn(
                        "text-xs font-semibold tabular-nums ltr-nums",
                        ew.changePercent >= 0 ? "text-up" : "text-down",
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

                {/* 52-week range position indicator */}
                {range52 !== null && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-muted">
                      <span>{tr("52W Range", "نطاق 52 أسبوع")}</span>
                      <span className="ltr-nums font-semibold text-ink">{range52}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-border overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full"
                        style={{ width: `${Math.min(100, Math.max(0, range52))}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-border">
                  <div>
                    <span className="text-muted block">{tr("Buy Zone", "منطقة الشراء")}</span>
                    {analysis ? (
                      <span className="font-semibold text-up tabular-nums ltr-nums">
                        {analysis.buyZone[0]} – {analysis.buyZone[1]}
                      </span>
                    ) : (
                      <Skeleton className="h-3.5 w-20 mt-0.5 rounded" />
                    )}
                  </div>
                  <div className="text-end">
                    <span className="text-muted block">
                      {item.targetBuyPrice
                        ? tr("Target Entry", "سعر الشراء المستهدف")
                        : tr("Target / Stop", "هدف / وقف خسارة")}
                    </span>
                    {item.targetBuyPrice ? (
                      <span className="font-semibold text-ink tabular-nums ltr-nums">
                        {formatCurrency(item.targetBuyPrice, item.currency)}
                        {targetDistPct !== null && (
                          <span
                            className={cn(
                              "ms-1 text-[10px]",
                              targetDistPct <= 0 ? "text-up" : "text-muted",
                            )}
                          >
                            (
                            {targetDistPct <= 0
                              ? tr("HIT", "وصل")
                              : `+${targetDistPct.toFixed(1)}%`}
                            )
                          </span>
                        )}
                      </span>
                    ) : analysis ? (
                      <span className="font-semibold text-ink tabular-nums ltr-nums">
                        {`${analysis.target1} / ${analysis.stopLoss}`}
                      </span>
                    ) : (
                      <Skeleton className="h-3.5 w-20 mt-0.5 ms-auto rounded" />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
