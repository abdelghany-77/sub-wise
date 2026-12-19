import { ChevronRight, Coins, Landmark, Layers, Plus, TrendingUp } from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { MoneyValue } from "../../ui/MoneyValue";
import { Sparkline } from "../Sparkline";
import { VERDICT_META } from "../../../lib/taVerdictMeta";
import { DEFAULT_EGX_FEE_RATE_PCT } from "../../../lib/egxFees";
import { cn, formatCurrency } from "../../../lib/utils";
import type { InvestorProfile } from "../../../types/investments";
import {
  getAssetClassLabel,
  type EvaluatedHolding,
  type GroupTotals,
  type HoldingGroupFilter,
  type PortfolioTotals,
  type TranslateFn,
} from "./types";

interface HoldingsTabProps {
  holdingsCount: number;
  filteredHoldings: EvaluatedHolding[];
  separatedSections: {
    stocks: EvaluatedHolding[];
    gold: EvaluatedHolding[];
    other: EvaluatedHolding[];
  };
  groupFilter: HoldingGroupFilter;
  onChangeGroupFilter: (f: HoldingGroupFilter) => void;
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
  separatedSections,
  groupFilter,
  onChangeGroupFilter,
  groupTotals,
  totals,
  profile,
  dispCur,
  privacyMode,
  blur,
  isRtl,
  tr,
  onSelectHolding,
  onAddFirstHolding,
}: HoldingsTabProps) {
  return (
    <div className="space-y-4">
      {/* Segmented group filter: Combined Separated | Stocks | Gold | CDs & Crypto */}
      {Number(groupTotals.stocks.count > 0) +
        Number(groupTotals.gold.count > 0) +
        Number(groupTotals.other.count > 0) >
        1 && (
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07]">
          {[
            {
              id: "all" as const,
              label: tr(`All Separated (${holdingsCount})`, `الكل مفصول (${holdingsCount})`),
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
              label: tr(`Gold (${groupTotals.gold.count})`, `الذهب (${groupTotals.gold.count})`),
              show: groupTotals.gold.count > 0,
            },
            {
              id: "other" as const,
              label: tr(
                `CDs & Crypto (${groupTotals.other.count})`,
                `الشهادات والكريبتو (${groupTotals.other.count})`,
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
                  "px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-medium whitespace-nowrap transition-colors",
                  groupFilter === item.id
                    ? "bg-white/[0.12] text-white font-semibold"
                    : "text-white/55 hover:text-white",
                )}
              >
                {item.label}
              </button>
            ))}
        </div>
      )}

      {filteredHoldings.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm text-white/60">
            {holdingsCount === 0
              ? tr("You haven't added any owned holdings yet.", "لم تُضف أي أصول استثمارية بعد.")
              : tr("No holdings match your current filter.", "لا توجد أصول تطابق البحث الحالي.")}
          </p>
          {holdingsCount === 0 && (
            <Button type="button" size="sm" icon={<Plus size={15} />} onClick={onAddFirstHolding}>
              {tr("Add Your First Holding", "أضف أول أصل")}
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Helper renderer for each separated asset section */}
          {(
            [
              {
                key: "stocks",
                title: tr("Stocks", "الأسهم"),
                subtitle: tr("EGX & Global", "البورصة المصرية والعالمية"),
                items: separatedSections.stocks,
                subtotal: groupTotals.stocks,
                icon: <TrendingUp size={15} className="text-blue-400" />,
                headerBg: "bg-blue-500/[0.06] border-blue-500/15",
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
                icon: <Coins size={15} className="text-amber-400" />,
                headerBg: "bg-amber-500/[0.06] border-amber-500/15",
                extraMeta:
                  groupTotals.gold.totalGrams > 0
                    ? tr(
                        `${groupTotals.gold.totalGrams.toLocaleString()}g total`,
                        `إجمالي ${groupTotals.gold.totalGrams.toLocaleString()} جرام`,
                      )
                    : undefined,
              },
              {
                key: "other",
                title: tr("CDs & Crypto", "الشهادات والعملات الرقمية"),
                subtitle: tr("Fixed Income & Digital", "شهادات بنكية وأصول رقمية"),
                items: separatedSections.other,
                subtotal: groupTotals.other,
                icon: <Landmark size={15} className="text-emerald-400" />,
                headerBg: "bg-emerald-500/[0.06] border-emerald-500/15",
                extraMeta: undefined,
              },
            ] as const
          )
            .filter((sec) => sec.items.length > 0)
            .map((sec) => (
              <Card key={sec.key} padding="sm" className="!p-0 overflow-hidden">
                {/* Section Header with Subtotal */}
                <div
                  className={cn(
                    "px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2",
                    sec.headerBg,
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {sec.icon}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-white">{sec.title}</h3>
                        <span className="text-xs text-white/50">{sec.subtitle}</span>
                        {sec.extraMeta && (
                          <span className="text-[11px] font-mono text-white/45">
                            · {sec.extraMeta}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-mono tabular-nums ms-auto">
                    <span className={cn("font-bold text-white ltr-nums", blur)}>
                      {formatCurrency(sec.subtotal.value, dispCur)}
                    </span>
                    <span
                      className={cn(
                        "font-semibold ltr-nums",
                        sec.subtotal.pnl >= 0 ? "text-emerald-400" : "text-rose-400",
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

                {/* Desktop Table Column Labels */}
                <div className="hidden lg:grid lg:grid-cols-12 gap-3 px-4 py-2 text-[11px] font-medium text-white/40 bg-white/[0.015] border-b border-white/[0.05]">
                  <div className="col-span-3">{tr("Asset", "الأصل")}</div>
                  <div className="col-span-2 text-center">{tr("30D Trend", "حركة 30 يوم")}</div>
                  <div className="col-span-2 text-end">{tr("Live Price", "السعر المباشر")}</div>
                  <div className="col-span-2 text-end">{tr("Value & P/L", "القيمة والربح")}</div>
                  <div className="col-span-3 text-end">
                    {tr("Signal & Zone", "الإشارة والمنطقة")}
                  </div>
                </div>

                <div className="divide-y divide-white/[0.055]">
                  {sec.items.map((eh) => {
                    const { holding } = eh;
                    const isFixed = holding.assetClass === "fixed_income";

                    return (
                      <button
                        key={holding.id}
                        type="button"
                        onClick={() => onSelectHolding(holding.id)}
                        className="w-full text-start px-4 py-3.5 hover:bg-white/[0.03] transition-colors grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:gap-3 items-center min-h-[68px]"
                      >
                        {/* Asset Identity */}
                        <div className="lg:col-span-3 flex items-center justify-between lg:justify-start gap-2.5 min-w-0">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white leading-snug line-clamp-2">
                              {holding.name}
                            </p>
                            <p className="text-[11px] text-white/45 mt-0.5 flex items-center gap-1 flex-wrap">
                              <span className="font-mono text-white/65 ltr-nums">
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
                          </div>

                          {/* Mobile Inline Sparkline */}
                          {!isFixed && (
                            <div className="lg:hidden flex-shrink-0" dir="ltr">
                              <Sparkline candles={eh.candles} width={68} height={24} />
                            </div>
                          )}
                        </div>

                        {/* Desktop 30-Day Sparkline */}
                        <div
                          className="hidden lg:flex lg:col-span-2 items-center justify-center"
                          dir="ltr"
                        >
                          {!isFixed ? (
                            <Sparkline candles={eh.candles} width={84} height={28} />
                          ) : (
                            <span className="text-[11px] font-mono text-emerald-400/80 ltr-nums">
                              {holding.fixedIncome?.annualYieldPct}% APY
                            </span>
                          )}
                        </div>

                        {/* Live Price & Avg Cost */}
                        <div className="lg:col-span-2 flex items-center justify-between lg:block lg:text-end text-xs gap-2">
                          <span className="lg:hidden text-white/45">
                            {isFixed
                              ? tr("Yield / Maturity", "العائد / الاستحقاق")
                              : tr("Live Price", "السعر المباشر")}
                          </span>
                          {isFixed && eh.cdAnalysis ? (
                            <div className="text-end">
                              <p className="font-mono font-bold text-emerald-400 tabular-nums ltr-nums">
                                {holding.fixedIncome?.annualYieldPct}% / {tr("yr", "سنة")}
                              </p>
                              <p className="text-[11px] text-white/45 font-mono">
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
                                  "text-[15px] font-bold text-[#F5F7FA] tabular-nums ltr-nums break-words",
                                  blur,
                                )}
                              >
                                {formatCurrency(eh.livePrice, holding.currency)}
                              </p>
                              <p className="text-xs tabular-nums flex items-center justify-end gap-1.5 flex-wrap mt-0.5">
                                <span
                                  className={cn(
                                    "ltr-nums font-semibold",
                                    eh.changePercent >= 0 ? "text-emerald-300" : "text-rose-300",
                                  )}
                                >
                                  {eh.changePercent >= 0 ? "+" : ""}
                                  {eh.changePercent.toFixed(2)}%
                                </span>
                                <span className={cn("text-white/45 ltr-nums", blur)}>
                                  · {tr("Avg", "متوسط")}{" "}
                                  {formatCurrency(holding.avgCost, holding.currency)}
                                </span>
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Current Value & Net P/L */}
                        <div className="lg:col-span-2 flex items-center justify-between lg:block lg:text-end text-xs gap-2">
                          <span className="lg:hidden text-white/45">
                            {tr("Value & P/L", "القيمة والربح")}
                          </span>
                          <div className="text-end min-w-0">
                            <p
                              className={cn(
                                "text-[15px] font-bold text-[#F5F7FA] tabular-nums ltr-nums break-words",
                                blur,
                              )}
                            >
                              {formatCurrency(eh.valueNative, holding.currency)}
                            </p>
                            {isFixed && eh.cdAnalysis ? (
                              <p
                                className={cn(
                                  "text-xs text-emerald-300 tabular-nums ltr-nums mt-0.5",
                                  blur,
                                )}
                              >
                                +
                                {formatCurrency(
                                  eh.cdAnalysis.accruedInterestToDate,
                                  holding.currency,
                                )}{" "}
                                <span>{tr("accrued", "مستحق")}</span>
                              </p>
                            ) : (
                              <p
                                className={cn(
                                  "text-xs font-semibold tabular-nums ltr-nums break-words mt-0.5",
                                  eh.pnlNative >= 0 ? "text-emerald-300" : "text-rose-300",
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

                        {/* Decision Signal & Buy Zone */}
                        <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-2">
                          {eh.marketAnalysis ? (
                            <div className="lg:text-end min-w-0">
                              <span
                                className={cn(
                                  "inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border",
                                  VERDICT_META[eh.marketAnalysis.verdict].badgeClass,
                                )}
                              >
                                {eh.marketAnalysis.verdictLabel}
                              </span>
                              <p className="text-[11px] text-white/45 font-mono tabular-nums mt-0.5 ltr-nums">
                                {tr("Buy", "شراء")} {eh.marketAnalysis.buyZone[0]}–
                                {eh.marketAnalysis.buyZone[1]}
                              </p>
                            </div>
                          ) : eh.cdAnalysis ? (
                            <div className="lg:text-end min-w-0">
                              <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/25">
                                {eh.cdAnalysis.verdictLabel}
                              </span>
                              <p className="text-[11px] text-white/45 mt-0.5 ltr-nums">
                                {tr("Real yield", "عائد حقيقي")}{" "}
                                {eh.cdAnalysis.realYieldPct >= 0 ? "+" : ""}
                                {eh.cdAnalysis.realYieldPct}%
                              </p>
                            </div>
                          ) : null}
                          <ChevronRight
                            size={16}
                            className={cn("text-white/30 flex-shrink-0", isRtl && "rotate-180")}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Card>
            ))}

          {/* Combined Portfolio Grand Total Summary Footer */}
          {groupFilter === "all" && holdingsCount > 0 && (
            <Card className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Layers size={16} className="text-blue-300 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#F1F3F6]">
                      {tr("Combined Investments Total", "الإجمالي المجمّع للاستثمارات")}
                    </p>
                    <p
                      className={cn(
                        "text-xs text-white/55 tabular-nums mt-1 flex flex-wrap items-center gap-2",
                        blur,
                      )}
                    >
                      {groupTotals.stocks.count > 0 && (
                        <span className="ltr-nums">
                          {tr("Stocks", "الأسهم")}:{" "}
                          {formatCurrency(groupTotals.stocks.value, dispCur)}
                        </span>
                      )}
                      {groupTotals.stocks.count > 0 && groupTotals.gold.count > 0 && <span>+</span>}
                      {groupTotals.gold.count > 0 && (
                        <span className="ltr-nums">
                          {tr("Gold", "الذهب")}: {formatCurrency(groupTotals.gold.value, dispCur)}
                        </span>
                      )}
                      {(groupTotals.stocks.count > 0 || groupTotals.gold.count > 0) &&
                        groupTotals.other.count > 0 && <span>+</span>}
                      {groupTotals.other.count > 0 && (
                        <span className="ltr-nums">
                          {tr("Other", "أخرى")}: {formatCurrency(groupTotals.other.value, dispCur)}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="text-end tabular-nums ms-auto space-y-1">
                  <MoneyValue
                    amount={totals.totalValue}
                    currency={dispCur}
                    size="lg"
                    privacyMode={privacyMode}
                    className="font-bold text-[#F5F7FA]"
                  />
                  <p
                    className={cn(
                      "text-[13px] font-semibold ltr-nums",
                      totals.totalUnrealized >= 0 ? "text-emerald-300" : "text-rose-300",
                      blur,
                    )}
                  >
                    {totals.totalUnrealized >= 0 ? "+" : "-"}
                    {formatCurrency(Math.abs(totals.totalUnrealized), dispCur)} (
                    {totals.totalUnrealizedPct >= 0 ? "+" : ""}
                    {totals.totalUnrealizedPct.toFixed(2)}%)
                  </p>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
