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
            </>
          )}
        </div>
      </div>
    );
  }

  return null;
}
