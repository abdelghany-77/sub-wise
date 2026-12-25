import { useState } from "react";
import { ChevronDown, ChevronRight, Coins, Landmark, Plus, TrendingUp } from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { Sparkline } from "../Sparkline";
import { getLocalizedVerdictLabel, VERDICT_META } from "../../../lib/taVerdictMeta";
import { DEFAULT_EGX_FEE_RATE_PCT } from "../../../lib/egxFees";
import { cn, formatCurrency } from "../../../lib/utils";
import type { InvestorProfile } from "../../../types/investments";
import {
  getAssetClassLabel,
  type EvaluatedHolding,
  type GroupTotals,
  type HoldingGroupFilter,
  type HoldingSortKey,
  type PortfolioTotals,
  type TranslateFn,
} from "./types";

interface HoldingsTabProps {
  holdingsCount: number;
  filteredHoldings: EvaluatedHolding[];
  closedHoldings: EvaluatedHolding[];
  separatedSections: {
    stocks: EvaluatedHolding[];
    gold: EvaluatedHolding[];
    other: EvaluatedHolding[];
  };
  groupFilter: HoldingGroupFilter;
  onChangeGroupFilter: (f: HoldingGroupFilter) => void;
  sortKey: HoldingSortKey;
  onChangeSortKey: (k: HoldingSortKey) => void;
  groupTotals: GroupTotals;
  totals: PortfolioTotals;
  profile: InvestorProfile;
  dispCur: string;
  privacyMode: boolean;
  blur: string | false;
  isRtl: boolean;
  tr: TranslateFn;
  onSelectHolding: (id: string) => void;
  onAddFirstHolding: () => void;
}

export function HoldingsTab({
  holdingsCount,
  filteredHoldings,
  closedHoldings,
  separatedSections,
  groupFilter,
  onChangeGroupFilter,
  sortKey,
  onChangeSortKey,
  groupTotals,
  totals,
  profile,
  dispCur,
  blur,
  isRtl,
  tr,
  onSelectHolding,
  onAddFirstHolding,
}: HoldingsTabProps) {
  const [showClosed, setShowClosed] = useState(false);

  const hasMultipleGroups =
    Number(groupTotals.stocks.count > 0) +
      Number(groupTotals.gold.count > 0) +
      Number(groupTotals.other.count > 0) >
    1;

  return (
    <div className="space-y-3.5">
      {/* Compact Filter Chips + Sort Controls */}
      {holdingsCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {hasMultipleGroups ? (
            <div className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-xl bg-card border border-border">
              {[
                {
                  id: "all" as const,
                  label: tr(`All (${totals.activeCount})`, `الكل (${totals.activeCount})`),
                  show: true,
                },
                {
                  id: "stocks" as const,
                  label: tr(
                    `Stocks (${groupTotals.stocks.count})`,
                    `الأسهم (${groupTotals.stocks.count})`,
                  ),
                  show: groupTotals.stocks.count > 0,
                },
                {
                  id: "gold" as const,
                  label: tr(
                    `Gold (${groupTotals.gold.count})`,
                    `الذهب (${groupTotals.gold.count})`,
                  ),
                  show: groupTotals.gold.count > 0,
                },
                {
                  id: "other" as const,
                  label: tr(
                    `CDs & Crypto (${groupTotals.other.count})`,
                    `شهادات وكريبتو (${groupTotals.other.count})`,
                  ),
                  show: groupTotals.other.count > 0,
                },
              ]
                .filter((item) => item.show)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeGroupFilter(item.id)}
                    className={cn(
                      "px-2.5 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors",
                      groupFilter === item.id
                        ? "bg-accent text-on-accent"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-1.5 text-xs ms-auto">
            <span className="text-muted text-[11px]">{tr("Sort:", "الترتيب:")}</span>
            <select
              value={sortKey}
              onChange={(e) => onChangeSortKey(e.target.value as HoldingSortKey)}
              aria-label={tr("Sort holdings", "ترتيب الأصول")}
              className="bg-card border border-border rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink focus:outline-none focus:border-accent"
            >
              <option value="value">{tr("Value", "القيمة")}</option>
              <option value="pnl_pct">{tr("P/L %", "الربح %")}</option>
              <option value="today_pct">{tr("Today %", "اليوم %")}</option>
              <option value="weight">{tr("Weight %", "الوزن %")}</option>
            </select>
          </div>
        </div>
      )}

      {filteredHoldings.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm text-muted">
            {totals.activeCount === 0
              ? tr("You haven't added any active holdings yet.", "لا توجد أصول نشطة في محفظتك بعد.")
              : tr("No holdings match your current filter.", "لا توجد أصول تطابق البحث الحالي.")}
          </p>
          {totals.activeCount === 0 && (
            <Button type="button" size="sm" icon={<Plus size={15} />} onClick={onAddFirstHolding}>
              {tr("Add Your First Holding", "أضف أول أصل")}
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-3.5">
          {(
            [
              {
                key: "stocks",
                title: tr("Stocks", "الأسهم"),
                subtitle: tr("EGX & Global", "البورصة المصرية والعالمية"),
                items: separatedSections.stocks,
                subtotal: groupTotals.stocks,
                icon: <TrendingUp size={15} className="text-accent" />,
                extraMeta: totals.anyEgxFeesApplied
                  ? tr(
                      `Net after ${profile.egxFeeRatePct ?? DEFAULT_EGX_FEE_RATE_PCT}% EGX fee`,
                      `صافي بعد عمولة ${profile.egxFeeRatePct ?? DEFAULT_EGX_FEE_RATE_PCT}%`,
                    )
                  : undefined,
              },
              {
                key: "gold",
                title: tr("Gold", "الذهب"),
                subtitle: tr("Bars, Coins & Karats", "سبائك وجنيهات وعيارات"),
                items: separatedSections.gold,
                subtotal: groupTotals.gold,
                icon: <Coins size={15} className="text-amber-600 dark:text-amber-400" />,
                extraMeta:
                  groupTotals.gold.totalGrams > 0
                    ? tr(
                        `${groupTotals.gold.totalGrams.toLocaleString()}g total`,
                        `إجمالي ${groupTotals.gold.totalGrams.toLocaleString()} جم`,
                      )
                    : undefined,
              },
              {
                key: "other",
                title: tr("CDs & Crypto", "الشهادات والعملات الرقمية"),
                subtitle: tr("Fixed Income & Digital", "شهادات بنكية وأصول رقمية"),
                items: separatedSections.other,
                subtotal: groupTotals.other,
                icon: <Landmark size={15} className="text-up" />,
                extraMeta: undefined,
              },
            ] as const
          )
            .filter((sec) => sec.items.length > 0)
            .map((sec) => (
              <Card key={sec.key} padding="sm" className="!p-0 overflow-hidden">
                {/* Section Header */}
                <div className="px-4 py-2.5 border-b border-border bg-bg/60 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {sec.icon}
                    <h3 className="text-sm font-bold text-ink">{sec.title}</h3>
                    <span className="text-[11px] text-muted hidden xs:inline">{sec.subtitle}</span>
                    {sec.extraMeta && (
                      <span className="text-[10px] text-muted hidden sm:inline">
                        · {sec.extraMeta}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 text-xs tabular-nums ms-auto">
                    <span className={cn("font-bold text-ink ltr-nums", blur)}>
                      {formatCurrency(sec.subtotal.value, dispCur)}
                    </span>
                    <span
                      className={cn(
                        "font-semibold ltr-nums",
                        sec.subtotal.pnl >= 0 ? "text-up" : "text-down",
                        blur,
                      )}
                    >
                      {sec.subtotal.pnl >= 0 ? "+" : "-"}
                      {formatCurrency(Math.abs(sec.subtotal.pnl), dispCur)} (
                      {sec.subtotal.pnlPct >= 0 ? "+" : ""}
                      {sec.subtotal.pnlPct.toFixed(1)}%)
                    </span>
                  </div>
                </div>

                {/* Desktop Table Labels */}
                <div className="hidden lg:grid lg:grid-cols-12 gap-3 px-4 py-2 text-[11px] font-medium text-muted border-b border-border bg-bg/30">
                  <div className="col-span-3">{tr("Asset & Weight", "الأصل والوزن")}</div>
                  <div className="col-span-2 text-center">{tr("30D Trend", "حركة 30 يوم")}</div>
                  <div className="col-span-2 text-end">{tr("Live Price", "السعر المباشر")}</div>
                  <div className="col-span-2 text-end">{tr("Value & P/L", "القيمة والربح")}</div>
                  <div className="col-span-3 text-end">
                    {tr("Signal & Zone", "الإشارة والمنطقة")}
                  </div>
                </div>

                <div className="divide-y divide-border">
                  {sec.items.map((eh) => {
                    const { holding } = eh;
                    const isFixed = holding.assetClass === "fixed_income";
                    const differsCurrency =
                      holding.currency.toUpperCase() !== dispCur.toUpperCase();

                    return (
                      <button
                        key={holding.id}
                        type="button"
                        onClick={() => onSelectHolding(holding.id)}
                        className="w-full text-start px-4 py-3 hover:bg-bg/60 transition-colors grid grid-cols-1 lg:grid-cols-12 gap-2 lg:gap-3 items-center"
                      >
                        {/* Asset Identity + Weight Bar */}
                        <div className="lg:col-span-3 flex items-center justify-between lg:justify-start gap-2.5 min-w-0">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-ink truncate">{holding.name}</p>
                            <p className="text-[11px] text-muted mt-0.5 flex items-center gap-1 flex-wrap">
                              <span className="font-semibold text-ink/80 ltr-nums">
                                {holding.symbol}
                              </span>
                              <span>·</span>
                              <span className="ltr-nums">
                                {isFixed
                                  ? holding.fixedIncome?.institution
                                  : holding.assetClass === "gold" &&
                                      holding.goldSubtype !== "gold_fund"
                                    ? `${holding.quantity.toLocaleString()}${isRtl ? " جم" : "g"}`
                                    : `${holding.quantity.toLocaleString()} ${tr("sh", "سهم")}`}
                              </span>
                              <span>·</span>
                              <span>{getAssetClassLabel(holding.assetClass, tr)}</span>
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="w-16 h-1 rounded-full bg-border overflow-hidden">
                                <div
                                  className="h-full bg-accent rounded-full"
                                  style={{ width: `${Math.min(100, eh.weightPct)}%` }}
                                />
                              </div>
                              <span className="text-[10px] text-muted ltr-nums tabular-nums">
                                {eh.weightPct.toFixed(1)}%
                              </span>
                            </div>
                          </div>

                          {!isFixed && (
                            <div className="lg:hidden flex-shrink-0" dir="ltr">
                              <Sparkline candles={eh.candles} width={64} height={24} />
                            </div>
                          )}
                        </div>

                        {/* Sparkline */}
                        <div
                          className="hidden lg:flex lg:col-span-2 items-center justify-center"
                          dir="ltr"
                        >
                          {!isFixed ? (
                            <Sparkline candles={eh.candles} width={82} height={28} />
                          ) : (
                            <span className="text-xs font-bold text-up ltr-nums">
                              {holding.fixedIncome?.annualYieldPct}% APY
                            </span>
                          )}
                        </div>

                        {/* Live Price & Avg Cost */}
                        <div className="lg:col-span-2 flex items-center justify-between lg:block lg:text-end text-xs gap-2">
                          <span className="lg:hidden text-muted">
                            {isFixed
                              ? tr("Yield / Maturity", "العائد / الاستحقاق")
                              : tr("Live Price", "السعر المباشر")}
                          </span>
                          {isFixed && eh.cdAnalysis ? (
                            <div className="text-end">
                              <p className="font-bold text-up tabular-nums ltr-nums">
                                {holding.fixedIncome?.annualYieldPct}% / {tr("yr", "سنة")}
                              </p>
                              <p className="text-[11px] text-muted">
                                {tr(
                                  `${eh.cdAnalysis.daysRemaining}d left`,
                                  `متبقي ${eh.cdAnalysis.daysRemaining} يوم`,
                                )}
                              </p>
                            </div>
                          ) : (
                            <div className="text-end min-w-0">
                              <p
                                className={cn(
                                  "text-sm font-bold text-ink tabular-nums ltr-nums",
                                  blur,
                                )}
                              >
                                {formatCurrency(eh.livePrice, holding.currency)}
                              </p>
                              <p className="text-[11px] tabular-nums flex items-center justify-end gap-1 flex-wrap mt-0.5">
                                <span
                                  className={cn(
                                    "ltr-nums font-semibold",
                                    eh.changePercent >= 0 ? "text-up" : "text-down",
                                  )}
                                >
                                  {eh.changePercent >= 0 ? "+" : ""}
                                  {eh.changePercent.toFixed(2)}%
                                </span>
                                <span className={cn("text-muted ltr-nums", blur)}>
                                  · {tr("Avg", "م")}{" "}
                                  {formatCurrency(
                                    eh.breakEvenPrice ?? holding.avgCost,
                                    holding.currency,
                                  )}
                                </span>
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Value & Net P/L (shows converted display currency if different!) */}
                        <div className="lg:col-span-2 flex items-center justify-between lg:block lg:text-end text-xs gap-2">
                          <span className="lg:hidden text-muted">
                            {tr("Value & P/L", "القيمة والربح")}
                          </span>
                          <div className="text-end min-w-0">
                            <p
                              className={cn(
                                "text-sm font-bold text-ink tabular-nums ltr-nums",
                                blur,
                              )}
                            >
                              {formatCurrency(eh.valueNative, holding.currency)}
                            </p>
                            {differsCurrency && (
                              <p
                                className={cn("text-[10px] text-muted ltr-nums tabular-nums", blur)}
                              >
                                ≈ {formatCurrency(eh.valueDisplay, dispCur)}
                              </p>
                            )}
                            {isFixed && eh.cdAnalysis ? (
                              <p
                                className={cn(
                                  "text-[11px] font-semibold text-up tabular-nums ltr-nums",
                                  blur,
                                )}
                              >
                                +
                                {formatCurrency(
                                  eh.cdAnalysis.accruedInterestToDate,
                                  holding.currency,
                                )}{" "}
                                {tr("accrued", "مستحق")}
                              </p>
                            ) : (
                              <p
                                className={cn(
                                  "text-[11px] font-semibold tabular-nums ltr-nums",
                                  eh.pnlNative >= 0 ? "text-up" : "text-down",
                                  blur,
                                )}
                              >
                                {eh.pnlNative >= 0 ? "+" : "-"}
                                {formatCurrency(Math.abs(eh.pnlNative), holding.currency)} (
                                {eh.pnlPct >= 0 ? "+" : ""}
                                {eh.pnlPct.toFixed(1)}%)
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Localized Signal Badge */}
                        <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-2">
                          {eh.marketAnalysis ? (
                            <div className="lg:text-end min-w-0">
                              <span
                                className={cn(
                                  "inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border",
                                  VERDICT_META[eh.marketAnalysis.verdict].badgeClass,
                                )}
                              >
                                {getLocalizedVerdictLabel(
                                  eh.marketAnalysis.verdict,
                                  true,
                                  isRtl,
                                  true,
                                )}
                              </span>
                              <p className="text-[11px] text-muted tabular-nums mt-0.5 ltr-nums">
                                {tr("Buy", "شراء")} {eh.marketAnalysis.buyZone[0]}–
                                {eh.marketAnalysis.buyZone[1]}
                              </p>
                            </div>
                          ) : eh.cdAnalysis ? (
                            <div className="lg:text-end min-w-0">
                              <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border bg-up/15 text-up border-up/30">
                                {eh.cdAnalysis.verdictLabel}
                              </span>
                              <p className="text-[11px] text-muted mt-0.5 ltr-nums">
                                {tr("Real yield", "عائد حقيقي")}{" "}
                                {eh.cdAnalysis.realYieldPct >= 0 ? "+" : ""}
                                {eh.cdAnalysis.realYieldPct}%
                              </p>
                            </div>
                          ) : null}
                          <ChevronRight
                            size={15}
                            className={cn("text-muted flex-shrink-0", isRtl && "rotate-180")}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Card>
            ))}
        </div>
      )}

      {/* Collapsible Closed Positions (Realized History) */}
      {closedHoldings.length > 0 && (
        <Card padding="sm" className="!p-0 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowClosed((v) => !v)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-muted hover:text-ink transition-colors"
          >
            <span>
              {tr(
                `Closed Positions (${closedHoldings.length})`,
                `المراكز المغلقة (${closedHoldings.length})`,
              )}
            </span>
            <ChevronDown
              size={14}
              className={cn("transition-transform", showClosed && "rotate-180")}
            />
          </button>
          {showClosed && (
            <div className="divide-y divide-border border-t border-border">
              {closedHoldings.map((eh) => (
                <button
                  key={eh.holding.id}
                  type="button"
                  onClick={() => onSelectHolding(eh.holding.id)}
                  className="w-full px-4 py-2.5 flex items-center justify-between text-xs hover:bg-bg/50 transition-colors"
                >
                  <div className="text-start">
                    <span className="font-semibold text-ink">{eh.holding.name}</span>
                    <span className="text-muted ms-2 ltr-nums">{eh.holding.symbol}</span>
                  </div>
                  <div className={cn("flex items-center gap-3 tabular-nums ltr-nums", blur)}>
                    <span
                      className={cn(
                        "font-semibold",
                        eh.holding.realizedPnl >= 0 ? "text-up" : "text-down",
                      )}
                    >
                      {tr("Realized", "محقق")}: {eh.holding.realizedPnl >= 0 ? "+" : ""}
                      {formatCurrency(eh.holding.realizedPnl, eh.holding.currency)}
                    </span>
                    {eh.holding.dividendsReceived > 0 && (
                      <span className="text-accent">
                        +{formatCurrency(eh.holding.dividendsReceived, eh.holding.currency)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
