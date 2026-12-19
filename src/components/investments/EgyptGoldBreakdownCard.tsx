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
          "rounded-xl bg-amber-500/[0.07] border border-amber-400/25 overflow-hidden text-start",
          className,
        )}
      >
        <div className="px-3.5 py-2.5 bg-amber-500/10 border-b border-amber-400/20 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-200 break-words">
              {isRtl
                ? `سعر ${product.nameAr} عيار ${product.karat} بالجنيه المصري`
                : `${product.nameAr} (${product.karat}K) — Live Egypt Sagha`}
            </p>
            <p className="text-[10px] text-white/55 mt-0.5">
              {tr(
                "Live Egypt Sagha · Sabayek Egypt",
                "أسعار الصاغة المصرية المباشرة · Sabayek Egypt",
              )}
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
              className="text-[11px] text-amber-200/90 hover:text-white inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.07] flex-shrink-0"
            >
              <RefreshCw size={11} className={cn(isRefreshing && "animate-spin")} />
              <span>{tr("Refresh", "تحديث")}</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-white/[0.06]">
          {rows.map((r) => (
            <div
              key={r.label}
              className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
            >
              <span className="text-white/65 font-medium">{r.label}</span>
              <div className="text-end min-w-0">
                <p
                  dir="ltr"
                  className={cn(
                    "font-mono tabular-nums font-bold break-words",
                    r.tone === "highlight"
                      ? "text-amber-200 text-sm"
                      : r.tone === "emerald"
                        ? "text-emerald-300"
                        : r.tone === "amber"
                          ? "text-amber-300/90"
                          : r.tone === "muted"
                            ? "text-white/70"
                            : "text-white",
                  )}
                >
                  {r.value}
                </p>
                {r.sub && <p className="text-[10px] text-white/45 mt-0.5">{r.sub}</p>}
              </div>
            </div>
          ))}
        </div>

        <div className="px-3.5 py-2 bg-white/[0.025] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55">
          <span>
            {tr("Buy vs Sealed Resale Spread", "تكلفة الشراء مقابل إعادة البيع (بالغلاف)")}
          </span>
          <span dir="ltr" className="font-mono tabular-nums text-amber-300/90">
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
            <div className="px-3.5 py-3 bg-[#0C121D]/75 border-t border-amber-400/20 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-amber-200">
                  {tr("Net Profit & Break-Even Calculator", "حاسبة صافي الربح ونقطة التعادل")}
                </span>
                <span className="text-[10px] text-white/45">
                  {tr("After making charge & cashback", "بعد المصنعية والكاش باك")}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-[10px] text-white/50 block">
                    {tr("Break-Even (gram buyback)", "نقطة التعادل (للجرام شراء)")}
                  </span>
                  <span dir="ltr" className="font-mono font-bold text-amber-300 tabular-nums">
                    {fmtEgp(breakEvenGramBuyback)} {curUnit}
                  </span>
                </div>

                <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-[10px] text-white/50 block">
                    {isOwnedView
                      ? tr("Net P/L if sold today (Sealed)", "صافي الربح لو بعت اليوم (بالغلاف)")
                      : tr("Instant resale diff (Sealed)", "فرق البيع الفوري (بالغلاف)")}
                  </span>
                  <span
                    dir="ltr"
                    className={cn(
                      "font-mono font-bold tabular-nums break-words",
                      sealedPnl >= 0 ? "text-emerald-400" : "text-rose-400",
                    )}
                  >
                    {sealedPnl >= 0 ? "+" : "-"}
                    {fmtEgp(Math.abs(sealedPnl))} {curUnit} ({sealedPnlPct >= 0 ? "+" : ""}
                    {sealedPnlPct.toFixed(1)}%)
                  </span>
                </div>

                <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-[10px] text-white/50 block">
                    {isOwnedView
                      ? tr("If sold today (Unsealed)", "لو بعت اليوم (بدون غلاف)")
                      : tr("Instant resale diff (Unsealed)", "فرق البيع الفوري (بدون غلاف)")}
                  </span>
                  <span
                    dir="ltr"
                    className={cn(
                      "font-mono font-bold tabular-nums break-words",
                      unsealedPnl >= 0 ? "text-emerald-400" : "text-rose-400",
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
          "rounded-xl bg-amber-500/[0.07] border border-amber-400/25 overflow-hidden text-start",
          className,
        )}
      >
        <div className="px-3.5 py-2.5 bg-amber-500/10 border-b border-amber-400/20 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-amber-200">
              {isRtl
                ? `سعر جرام الذهب ${karatInfo.labelAr} في مصر اليوم`
                : `Egypt ${karatInfo.labelEn} Gold Gram Price Today`}
            </p>
            <p className="text-[10px] text-white/55 mt-0.5">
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
              className="text-[11px] text-amber-200/90 hover:text-white inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.07]"
            >
              <RefreshCw size={11} className={cn(isRefreshing && "animate-spin")} />
              <span>{tr("Refresh", "تحديث")}</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-white/[0.06] text-xs">
          <div className="px-3.5 py-2 flex items-center justify-between gap-3">
            <span className="text-white/65">{tr("Gram Price", "سعر الجرام")}</span>
            <span dir="ltr" className="font-mono font-bold text-white tabular-nums">
              {isRtl
                ? `${fmtEgp(karatInfo.data.sell)} بيع - ${fmtEgp(karatInfo.data.buy)} شراء`
                : `${fmtEgp(karatInfo.data.sell)} sell · ${fmtEgp(karatInfo.data.buy)} buy`}
            </span>
          </div>
          {hasQty && (
            <>
              <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                <span className="text-white/65">
                  {tr(`Total Sell Value (${quantity}g)`, `إجمالي قيمة البيع (${quantity} جرام)`)}
                </span>
                <span dir="ltr" className="font-mono font-bold text-amber-200 tabular-nums">
                  {fmtEgp(karatInfo.data.sell * quantity)} {curUnit}
                </span>
              </div>
              <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                <span className="text-white/65">
                  {tr(
                    `Total Resale Value (${quantity}g)`,
                    `إجمالي قيمة إعادة البيع (${quantity} جرام)`,
                  )}
                </span>
                <span dir="ltr" className="font-mono font-bold text-emerald-300 tabular-nums">
                  {fmtEgp(karatInfo.data.buy * quantity)} {curUnit}
                </span>
              </div>
              {holdingAvgCostPerGram && holdingAvgCostPerGram > 0 && (
                <div className="px-3.5 py-2.5 bg-[#0C121D]/75 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-white/75 font-semibold block">
                      {tr("Net P/L if sold today", "صافي الربح لو بعت اليوم")}
                    </span>
                    <span className="text-[10px] text-white/45">
                      {tr("Break-even:", "نقطة التعادل:")}{" "}
                      <span className="font-mono ltr-nums">{fmtEgp(holdingAvgCostPerGram)}</span>{" "}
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
                          "font-mono font-bold tabular-nums",
                          net >= 0 ? "text-emerald-400" : "text-rose-400",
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
