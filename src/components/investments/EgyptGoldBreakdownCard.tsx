import { RefreshCw } from "lucide-react";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type {
  EgyptGoldMarketData,
  EgyptGoldProductQuote,
  GoldSubtype,
} from "../../types/investments";

interface EgyptGoldBreakdownCardProps {
  product?: EgyptGoldProductQuote | null;
  egyptMarket?: EgyptGoldMarketData | null;
  goldSubtype?: GoldSubtype;
  /** Number of coins/bars when product is set, or grams when custom karat */
  quantity?: number;
  /** User's average cost per gram (in EGP) for owned gold holdings to compute exact net P/L & break-even */
  holdingAvgCostPerGram?: number;
  /** User's total owned grams for this holding */
  holdingGrams?: number;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  className?: string;
}

function fmtEgp(v: number): string {
  if (!Number.isFinite(v)) return "0.00";
  return v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function EgyptGoldBreakdownCard({
  product,
  egyptMarket,
  goldSubtype,
  quantity = 1,
  holdingAvgCostPerGram,
  holdingGrams,
  isRefreshing = false,
  onRefresh,
  className,
}: EgyptGoldBreakdownCardProps) {
  const { tr, isRtl } = useT();
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
  const curUnit = isRtl ? "ج.م" : "EGP";

  // 1. Coin or 24K Bullion Bar full Sabayek-style table
  if (product) {
    const isCoin = product.kind === "coin";
    const totalBuy = product.buyPrice * safeQty;
    const totalSealed = product.resaleSealedPrice * safeQty;
    const totalUnsealed = product.resaleUnsealedPrice * safeQty;
    const spreadLoss = totalBuy - totalSealed;
    const spreadPct = totalBuy > 0 ? (spreadLoss / totalBuy) * 100 : 0;

    const rows: Array<{
      label: string;
      value: string;
      sub?: string;
      tone?: "default" | "highlight" | "emerald" | "amber" | "muted";
    }> = [
      {
        label: isCoin ? tr("Coin", "اسم العملة") : tr("Bullion Bar", "اسم السبيكة"),
        value: safeQty !== 1 ? `${product.nameAr} × ${safeQty}` : product.nameAr,
        tone: "default",
      },
      {
        label: isCoin ? tr("Buy Price", "سعر العملة") : tr("Bar Buy Price", "سعر السبيكة"),
        value: `${fmtEgp(totalBuy)} ${curUnit}`,
        sub:
          safeQty !== 1
            ? tr(
                `Per piece: ${fmtEgp(product.buyPrice)} EGP`,
                `سعر القطعة: ${fmtEgp(product.buyPrice)} ج.م`,
              )
            : tr("Incl. making charge", "شامل المصنعية"),
        tone: "highlight",
      },
      {
        label: tr("Gram Price (Sell / Buy)", "سعر الجرام"),
        value: isRtl
          ? `${fmtEgp(product.gramSellPrice)} بيع - ${fmtEgp(product.gramBuyPrice)} شراء`
          : `${fmtEgp(product.gramSellPrice)} / ${fmtEgp(product.gramBuyPrice)} EGP`,
        tone: "default",
      },
      {
        label: tr("Making Charge / g", "سعر المصنعية للجرام"),
        value: `${fmtEgp(product.makingChargePerGram)} ${curUnit}`,
        tone: "amber",
      },
      {
        label: tr("Cashback / g", "الكاش باك"),
        value: isRtl
          ? `${fmtEgp(product.cashbackPerGram)} ج.م / جرام`
          : `${fmtEgp(product.cashbackPerGram)} EGP / g`,
        tone: "emerald",
      },
      {
        label: tr("Resale Price (Sealed)", "سعر إعادة البيع"),
        value: `${fmtEgp(totalSealed)} ${curUnit}`,
        sub:
          safeQty !== 1
            ? tr(
                `Sealed · ${fmtEgp(product.resaleSealedPrice)} / pc`,
                `بالغلاف · القطعة ${fmtEgp(product.resaleSealedPrice)}`,
              )
            : tr("Sealed (incl. cashback)", "بالغلاف (شامل الكاش باك)"),
        tone: "emerald",
      },
      {
        label: tr("Resale (Unsealed)", "سعر إعادة البيع بدون غلاف"),
        value: `${fmtEgp(totalUnsealed)} ${curUnit}`,
        sub:
          safeQty !== 1
            ? tr(
                `${fmtEgp(product.resaleUnsealedPrice)} / pc`,
                `القطعة ${fmtEgp(product.resaleUnsealedPrice)}`,
              )
            : undefined,
        tone: "muted",
      },
    ];

    return (
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className={cn(
          "rounded-card bg-card border border-border overflow-hidden text-start",
          className,
        )}
      >
        <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink break-words">
              {isRtl
                ? `${product.nameAr} عيار ${product.karat}`
                : `${product.nameAr} (${product.karat}K)`}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {tr("Egypt Sagha · Sabayek Egypt", "الصاغة المصرية · Sabayek Egypt")}
              {egyptMarket?.goldDollarEgp
                ? isRtl
                  ? ` · دولار الذهب ${fmtEgp(egyptMarket.goldDollarEgp)} ج.م`
                  : ` · Gold USD ${fmtEgp(egyptMarket.goldDollarEgp)} EGP`
                : ""}
            </p>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="text-xs text-accent hover:text-ink inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-xl border border-border flex-shrink-0 transition-colors"
            >
              <RefreshCw size={12} className={cn(isRefreshing && "animate-spin")} />
              <span>{tr("Refresh", "تحديث")}</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-border">
          {rows.map((r) => (
            <div
              key={r.label}
              className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
            >
              <span className="text-muted font-medium">{r.label}</span>
              <div className="text-end min-w-0">
                <p
                  dir="ltr"
                  className={cn(
                    "tabular-nums font-semibold break-words",
                    r.tone === "highlight"
                      ? "text-ink text-sm font-bold"
                      : r.tone === "emerald"
                        ? "text-up"
                        : r.tone === "amber"
                          ? "text-ink"
                          : r.tone === "muted"
                            ? "text-muted"
                            : "text-ink",
                  )}
                >
                  {r.value}
                </p>
                {r.sub && <p className="text-[11px] text-muted mt-0.5">{r.sub}</p>}
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 py-2.5 bg-bg/50 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>{tr("Buy vs Sealed Spread", "فرق الشراء مقابل البيع")}</span>
          <span dir="ltr" className="tabular-nums font-semibold text-down">
            -{fmtEgp(spreadLoss)} {curUnit} ({spreadPct.toFixed(2)}%)
          </span>
        </div>

        {/* Quick Gold Profit & Break-Even Calculator (after making charge & cashback) */}
        {(() => {
          const ownedGrams =
            holdingGrams && holdingGrams > 0 ? holdingGrams : product.grams * safeQty;
          const totalCostPaid =
            holdingAvgCostPerGram && holdingAvgCostPerGram > 0
              ? holdingAvgCostPerGram * ownedGrams
              : totalBuy;
          const pieceCount = ownedGrams / product.grams;
          const sealedNow = product.resaleSealedPrice * pieceCount;
          const unsealedNow = product.resaleUnsealedPrice * pieceCount;
          const sealedPnl = sealedNow - totalCostPaid;
          const sealedPnlPct = totalCostPaid > 0 ? (sealedPnl / totalCostPaid) * 100 : 0;
          const unsealedPnl = unsealedNow - totalCostPaid;
          const unsealedPnlPct = totalCostPaid > 0 ? (unsealedPnl / totalCostPaid) * 100 : 0;
          const breakEvenGramBuyback =
            ownedGrams > 0
              ? Math.max(0, totalCostPaid / ownedGrams - product.cashbackPerGram)
              : product.gramBuyPrice;
          const isOwnedView = Boolean(holdingAvgCostPerGram && holdingAvgCostPerGram > 0);

          return (
            <div className="px-4 py-3.5 bg-bg border-t border-border space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-ink">
                  {tr("Net Profit & Break-Even", "صافي الربح ونقطة التعادل")}
                </span>
                <span className="text-[11px] text-muted">
                  {tr("After making charge & cashback", "بعد المصنعية والكاش باك")}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="p-2.5 rounded-xl bg-card border border-border">
                  <span className="text-[11px] text-muted block">
                    {tr("Break-Even / g", "نقطة التعادل / جرام")}
                  </span>
                  <span dir="ltr" className="font-bold text-ink tabular-nums mt-0.5 block">
                    {fmtEgp(breakEvenGramBuyback)} {curUnit}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-card border border-border">
                  <span className="text-[11px] text-muted block">
                    {isOwnedView
                      ? tr("Net P/L (Sealed)", "صافي الربح (بالغلاف)")
                      : tr("Instant diff (Sealed)", "فرق البيع (بالغلاف)")}
                  </span>
                  <span
                    dir="ltr"
                    className={cn(
                      "font-bold tabular-nums break-words mt-0.5 block",
                      sealedPnl >= 0 ? "text-up" : "text-down",
                    )}
                  >
                    {sealedPnl >= 0 ? "+" : "-"}
                    {fmtEgp(Math.abs(sealedPnl))} {curUnit} ({sealedPnlPct >= 0 ? "+" : ""}
                    {sealedPnlPct.toFixed(1)}%)
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-card border border-border">
                  <span className="text-[11px] text-muted block">
                    {isOwnedView
                      ? tr("Net P/L (Unsealed)", "صافي الربح (بدون غلاف)")
                      : tr("Instant diff (Unsealed)", "فرق البيع (بدون غلاف)")}
                  </span>
                  <span
                    dir="ltr"
                    className={cn(
                      "font-bold tabular-nums break-words mt-0.5 block",
                      unsealedPnl >= 0 ? "text-up" : "text-down",
                    )}
                  >
                    {unsealedPnl >= 0 ? "+" : "-"}
                    {fmtEgp(Math.abs(unsealedPnl))} {curUnit} ({unsealedPnlPct >= 0 ? "+" : ""}
                    {unsealedPnlPct.toFixed(1)}%)
                  </span>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  // 2. Plain Custom Karat Grams (24K / 21K / 18K) using live Egypt Sagha sell/buy
  if (egyptMarket && goldSubtype && goldSubtype !== "gold_fund") {
    const karatInfo =
      goldSubtype === "gold_24k"
        ? { labelAr: "عيار 24", labelEn: "24K", data: egyptMarket.karats.k24 }
        : goldSubtype === "gold_18k"
          ? { labelAr: "عيار 18", labelEn: "18K", data: egyptMarket.karats.k18 }
          : { labelAr: "عيار 21", labelEn: "21K", data: egyptMarket.karats.k21 };

    const hasQty = Number.isFinite(quantity) && quantity > 0;
    return (
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className={cn(
          "rounded-card bg-card border border-border overflow-hidden text-start",
          className,
        )}
      >
        <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-ink">
              {isRtl
                ? `سعر جرام الذهب ${karatInfo.labelAr}`
                : `Egypt ${karatInfo.labelEn} Gold Gram Price`}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {tr("Egypt Sagha · Sabayek Egypt", "الصاغة المصرية · Sabayek Egypt")}
              {egyptMarket.goldDollarEgp
                ? isRtl
                  ? ` · دولار الذهب ${fmtEgp(egyptMarket.goldDollarEgp)} ج.م`
                  : ` · Gold USD ${fmtEgp(egyptMarket.goldDollarEgp)} EGP`
                : ""}
            </p>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="text-xs text-accent hover:text-ink inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-xl border border-border transition-colors"
            >
              <RefreshCw size={12} className={cn(isRefreshing && "animate-spin")} />
              <span>{tr("Refresh", "تحديث")}</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-border text-xs">
          <div className="px-4 py-2.5 flex items-center justify-between gap-3">
            <span className="text-muted">{tr("Gram Price", "سعر الجرام")}</span>
            <span dir="ltr" className="font-semibold text-ink tabular-nums">
              {isRtl
                ? `${fmtEgp(karatInfo.data.sell)} بيع · ${fmtEgp(karatInfo.data.buy)} شراء`
                : `${fmtEgp(karatInfo.data.sell)} sell · ${fmtEgp(karatInfo.data.buy)} buy`}
            </span>
          </div>
          {hasQty && (
            <>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="text-muted">
                  {tr(`Sell Value (${quantity}g)`, `قيمة البيع (${quantity} جرام)`)}
                </span>
                <span dir="ltr" className="font-bold text-ink tabular-nums">
                  {fmtEgp(karatInfo.data.sell * quantity)} {curUnit}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="text-muted">
                  {tr(`Resale Value (${quantity}g)`, `قيمة إعادة البيع (${quantity} جرام)`)}
                </span>
                <span dir="ltr" className="font-bold text-up tabular-nums">
                  {fmtEgp(karatInfo.data.buy * quantity)} {curUnit}
                </span>
              </div>
              {holdingAvgCostPerGram && holdingAvgCostPerGram > 0 && (
                <div className="px-4 py-3 bg-bg flex items-center justify-between gap-3">
                  <div>
                    <span className="text-ink font-semibold block">
                      {tr("Net P/L if sold today", "صافي الربح اليوم")}
                    </span>
                    <span className="text-[11px] text-muted">
                      {tr("Break-even:", "نقطة التعادل:")}{" "}
                      <span className="tabular-nums ltr-nums">{fmtEgp(holdingAvgCostPerGram)}</span>{" "}
                      {curUnit}/{tr("g", "جرام")}
                    </span>
                  </div>
                  {(() => {
                    const net = (karatInfo.data.buy - holdingAvgCostPerGram) * quantity;
                    const pct =
                      holdingAvgCostPerGram > 0
                        ? ((karatInfo.data.buy - holdingAvgCostPerGram) / holdingAvgCostPerGram) *
                          100
                        : 0;
                    return (
                      <span
                        dir="ltr"
                        className={cn(
                          "font-bold tabular-nums",
                          net >= 0 ? "text-up" : "text-down",
                        )}
                      >
                        {net >= 0 ? "+" : "-"}
                        {fmtEgp(Math.abs(net))} {curUnit} ({pct >= 0 ? "+" : ""}
                        {pct.toFixed(1)}%)
                      </span>
                    );
                  })()}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return null;
}
