import { RefreshCw } from "lucide-react";
import { cn } from "../../lib/utils";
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
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;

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
        label: isCoin ? "اسم العملة" : "اسم السبيكة",
        value:
          safeQty !== 1
            ? `${product.nameAr} × ${safeQty}`
            : product.nameAr,
        tone: "default",
      },
      {
        label: isCoin ? "سعر العملة" : "سعر السبيكة",
        value: `${fmtEgp(totalBuy)} ج.م`,
        sub:
          safeQty !== 1
            ? `سعر القطعة: ${fmtEgp(product.buyPrice)} ج.م`
            : "شامل المصنعية",
        tone: "highlight",
      },
      {
        label: "سعر الجرام",
        value: `${fmtEgp(product.gramSellPrice)} بيع - ${fmtEgp(product.gramBuyPrice)} شراء`,
        tone: "default",
      },
      {
        label: "سعر المصنعية للجرام",
        value: `${fmtEgp(product.makingChargePerGram)} ج.م`,
        tone: "amber",
      },
      {
        label: "الكاش باك",
        value: `${fmtEgp(product.cashbackPerGram)} ج.م / جرام`,
        tone: "emerald",
      },
      {
        label: "سعر إعادة البيع",
        value: `${fmtEgp(totalSealed)} ج.م`,
        sub:
          safeQty !== 1
            ? `بالغلاف · القطعة ${fmtEgp(product.resaleSealedPrice)}`
            : "بالغلاف (شامل الكاش باك)",
        tone: "emerald",
      },
      {
        label: "سعر إعادة البيع بدون غلاف",
        value: `${fmtEgp(totalUnsealed)} ج.م`,
        sub:
          safeQty !== 1
            ? `القطعة ${fmtEgp(product.resaleUnsealedPrice)}`
            : undefined,
        tone: "muted",
      },
    ];

    return (
      <div
        dir="rtl"
        className={cn(
          "rounded-xl bg-amber-500/[0.07] border border-amber-400/25 overflow-hidden text-right",
          className,
        )}
      >
        <div className="px-3.5 py-2.5 bg-amber-500/10 border-b border-amber-400/20 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-200 truncate">
              سعر {product.nameAr} عيار {product.karat} بالجنيه المصري
            </p>
            <p className="text-[10px] text-white/55 mt-0.5">
              أسعار الصاغة المصرية المباشرة · Sabayek Egypt
              {egyptMarket?.goldDollarEgp
                ? ` · دولار الذهب ${fmtEgp(egyptMarket.goldDollarEgp)} ج.م`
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
              <RefreshCw
                size={11}
                className={cn(isRefreshing && "animate-spin")}
              />
              <span>تحديث</span>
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
              <div className="text-left">
                <p
                  dir="ltr"
                  className={cn(
                    "font-mono tabular-nums font-bold",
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
                {r.sub && (
                  <p className="text-[10px] text-white/45 mt-0.5">{r.sub}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="px-3.5 py-2 bg-white/[0.025] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55">
          <span>تكلفة الشراء مقابل إعادة البيع (بالغلاف)</span>
          <span dir="ltr" className="font-mono tabular-nums text-amber-300/90">
            -{fmtEgp(spreadLoss)} ج.م ({spreadPct.toFixed(2)}%)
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
          // Break-even market buyback gram price needed so sealed resale == totalCostPaid
          const breakEvenGramBuyback =
            ownedGrams > 0
              ? Math.max(0, totalCostPaid / ownedGrams - product.cashbackPerGram)
              : product.gramBuyPrice;
          const isOwnedView = Boolean(holdingAvgCostPerGram && holdingAvgCostPerGram > 0);

          return (
            <div className="px-3.5 py-3 bg-[#0C121D]/75 border-t border-amber-400/20 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-200">
                  حاسبة صافي الربح ونقطة التعادل
                </span>
                <span className="text-[10px] text-white/45">
                  بعد المصنعية والكاش باك
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-[10px] text-white/50 block">نقطة التعادل (للجرام شراء)</span>
                  <span dir="ltr" className="font-mono font-bold text-amber-300 tabular-nums">
                    {fmtEgp(breakEvenGramBuyback)} ج.م
                  </span>
                </div>

                <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-[10px] text-white/50 block">
                    {isOwnedView ? "صافي الربح لو بعت اليوم (بالغلاف)" : "فرق البيع الفوري (بالغلاف)"}
                  </span>
                  <span
                    dir="ltr"
                    className={cn(
                      "font-mono font-bold tabular-nums",
                      sealedPnl >= 0 ? "text-emerald-400" : "text-rose-400",
                    )}
                  >
                    {sealedPnl >= 0 ? "+" : "-"}
                    {fmtEgp(Math.abs(sealedPnl))} ج.م ({sealedPnlPct >= 0 ? "+" : ""}
                    {sealedPnlPct.toFixed(1)}%)
                  </span>
                </div>

                <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-[10px] text-white/50 block">
                    {isOwnedView ? "لو بعت اليوم (بدون غلاف)" : "فرق البيع الفوري (بدون غلاف)"}
                  </span>
                  <span
                    dir="ltr"
                    className={cn(
                      "font-mono font-bold tabular-nums",
                      unsealedPnl >= 0 ? "text-emerald-400" : "text-rose-400",
                    )}
                  >
                    {unsealedPnl >= 0 ? "+" : "-"}
                    {fmtEgp(Math.abs(unsealedPnl))} ج.م ({unsealedPnlPct >= 0 ? "+" : ""}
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
        ? { label: "عيار 24", data: egyptMarket.karats.k24 }
        : goldSubtype === "gold_18k"
          ? { label: "عيار 18", data: egyptMarket.karats.k18 }
          : { label: "عيار 21", data: egyptMarket.karats.k21 };

    const hasQty = Number.isFinite(quantity) && quantity > 0;
    return (
      <div
        dir="rtl"
        className={cn(
          "rounded-xl bg-amber-500/[0.07] border border-amber-400/25 overflow-hidden text-right",
          className,
        )}
      >
        <div className="px-3.5 py-2.5 bg-amber-500/10 border-b border-amber-400/20 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-amber-200">
              سعر جرام الذهب {karatInfo.label} في مصر اليوم
            </p>
            <p className="text-[10px] text-white/55 mt-0.5">
              الصاغة المصرية · Sabayek Egypt
              {egyptMarket.goldDollarEgp
                ? ` · دولار الذهب ${fmtEgp(egyptMarket.goldDollarEgp)} ج.م`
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
              <RefreshCw
                size={11}
                className={cn(isRefreshing && "animate-spin")}
              />
              <span>تحديث</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-white/[0.06] text-xs">
          <div className="px-3.5 py-2 flex items-center justify-between gap-3">
            <span className="text-white/65">سعر الجرام</span>
            <span dir="ltr" className="font-mono font-bold text-white tabular-nums">
              {fmtEgp(karatInfo.data.sell)} بيع - {fmtEgp(karatInfo.data.buy)} شراء
            </span>
          </div>
          {hasQty && (
            <>
              <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                <span className="text-white/65">إجمالي قيمة البيع ({quantity} جرام)</span>
                <span dir="ltr" className="font-mono font-bold text-amber-200 tabular-nums">
                  {fmtEgp(karatInfo.data.sell * quantity)} ج.م
                </span>
              </div>
              <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                <span className="text-white/65">إجمالي قيمة إعادة البيع ({quantity} جرام)</span>
                <span dir="ltr" className="font-mono font-bold text-emerald-300 tabular-nums">
                  {fmtEgp(karatInfo.data.buy * quantity)} ج.م
                </span>
              </div>
              {holdingAvgCostPerGram && holdingAvgCostPerGram > 0 && (
                <div className="px-3.5 py-2.5 bg-[#0C121D]/75 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-white/75 font-semibold block">
                      صافي الربح لو بعت اليوم
                    </span>
                    <span className="text-[10px] text-white/45">
                      نقطة التعادل: {fmtEgp(holdingAvgCostPerGram)} ج.م / جرام
                    </span>
                  </div>
                  {(() => {
                    const net = (karatInfo.data.buy - holdingAvgCostPerGram) * quantity;
                    const pct =
                      holdingAvgCostPerGram > 0
                        ? ((karatInfo.data.buy - holdingAvgCostPerGram) / holdingAvgCostPerGram) * 100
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
                        {fmtEgp(Math.abs(net))} ج.م ({pct >= 0 ? "+" : ""}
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
