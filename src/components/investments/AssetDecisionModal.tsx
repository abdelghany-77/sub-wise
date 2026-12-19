import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  RefreshCw,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Calculator,
  Plus,
  Trash2,
  ArrowRightLeft,
  Landmark,
  Edit3,
} from "lucide-react";
import { Modal } from "../ui/Modal";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
import { useShallow } from "zustand/react/shallow";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import { VERDICT_META } from "../../lib/taVerdictMeta";
import {
  useFixedIncomeAnalysis,
  useMarketAnalysis,
} from "../../lib/taWorkerClient";
import { cn, formatCurrency, formatDate, todayISO } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import {
  type InvestmentHolding,
  type WatchlistItem,
} from "../../types/investments";
import { resolveEgyptGoldProductId } from "../../lib/egyptGoldParser";
import { calculateEgxNetMetrics } from "../../lib/egxFees";
import { EgyptGoldBreakdownCard } from "./EgyptGoldBreakdownCard";

interface AssetDecisionModalProps {
  holding?: InvestmentHolding | null;
  watchlistItem?: WatchlistItem | null;
  totalPortfolioDisplayValue: number;
  onClose: () => void;
}

type ChartRange = "1M" | "3M" | "6M" | "1Y";

export function AssetDecisionModal({
  holding,
  watchlistItem,
  totalPortfolioDisplayValue,
  onClose,
}: AssetDecisionModalProps) {
  const {
    profile,
    goldFx,
    getLiveAssetPriceAndCandles,
    convertToDisplayCurrency,
    refreshSingleSymbol,
    refreshAllMarketData,
    recordTrade,
    updateHolding,
    deleteHolding,
    removeFromWatchlist,
    convertWatchlistToHolding,
    symbolErrors,
  } = useInvestmentsStore(
    useShallow((s) => ({
      profile: s.profile,
      goldFx: s.goldFx,
      getLiveAssetPriceAndCandles: s.getLiveAssetPriceAndCandles,
      convertToDisplayCurrency: s.convertToDisplayCurrency,
      refreshSingleSymbol: s.refreshSingleSymbol,
      refreshAllMarketData: s.refreshAllMarketData,
      recordTrade: s.recordTrade,
      updateHolding: s.updateHolding,
      deleteHolding: s.deleteHolding,
      removeFromWatchlist: s.removeFromWatchlist,
      convertWatchlistToHolding: s.convertWatchlistToHolding,
      symbolErrors: s.symbolErrors,
    })),
  );
  const privacyMode = useStore((s) => s.privacyMode);
  const addToast = useToastStore((s) => s.addToast);
  const { tr, lang } = useT();

  const [chartRange, setChartRange] = useState<ChartRange>("6M");
  const [refreshing, setRefreshing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // What-If DCA / Trim Simulator state
  const [simAction, setSimAction] = useState<"buy" | "sell">("buy");
  const [simAmount, setSimAmount] = useState("");
  const [simPrice, setSimPrice] = useState("");

  // Quick Log Trade / Dividend state
  const [showTradeForm, setShowTradeForm] = useState(false);
  const [tradeType, setTradeType] = useState<"buy" | "sell" | "dividend">("buy");
  const [tradeQty, setTradeQty] = useState("");
  const [tradePrice, setTradePrice] = useState("");
  const [tradeFee, setTradeFee] = useState("");
  const [tradeDate, setTradeDate] = useState(todayISO());
  const [tradeNote, setTradeNote] = useState("");

  // Manual Price / Target Exit quick editor
  const [showManualEdit, setShowManualEdit] = useState(false);
  const [editManualPrice, setEditManualPrice] = useState("");
  const [editTargetExit, setEditTargetExit] = useState("");

  // Convert Watchlist -> Holding mini form
  const [showBuyWatchlist, setShowBuyWatchlist] = useState(false);
  const [watchBuyQty, setWatchBuyQty] = useState("");
  const [watchBuyPrice, setWatchBuyPrice] = useState("");

  const activeItem = holding ?? watchlistItem;
  const isOpen = Boolean(activeItem);
  const isOwned = Boolean(holding);
  const blur = privacyMode && "privacy-blur";

  const live = activeItem
    ? getLiveAssetPriceAndCandles({
        assetClass: activeItem.assetClass,
        symbol: activeItem.symbol,
        currency: activeItem.currency,
        goldSubtype: activeItem.goldSubtype,
        goldProductId: activeItem.goldProductId,
        manualPrice: holding?.manualPrice,
        avgCost: holding?.avgCost,
        fixedIncome: holding?.fixedIncome,
      })
    : null;

  const egyptGoldProductId =
    activeItem?.assetClass === "gold"
      ? resolveEgyptGoldProductId(activeItem.symbol, activeItem.goldProductId)
      : null;
  const egyptGoldProduct =
    egyptGoldProductId && goldFx?.egyptMarket?.products
      ? goldFx.egyptMarket.products[egyptGoldProductId] ?? null
      : null;

  const isFixed = activeItem?.assetClass === "fixed_income";

  const egxNet =
    holding && live && holding.assetClass === "egx_stock"
      ? calculateEgxNetMetrics({
          quantity: holding.quantity,
          avgCost: holding.avgCost,
          livePrice: live.price,
          feeRatePct: profile.egxFeeRatePct,
          includeFees: profile.includeEgxFees !== false,
        })
      : null;

  const currentValNative =
    holding && live
      ? isFixed
        ? holding.fixedIncome?.principal ?? holding.avgCost
        : holding.quantity * live.price
      : 0;
  const costBasisNative = holding
    ? isFixed
      ? holding.fixedIncome?.principal ?? holding.avgCost
      : holding.quantity * holding.avgCost
    : 0;
  const unrealizedPnlNative = egxNet?.feesApplied
    ? egxNet.netPnl
    : currentValNative - costBasisNative;
  const unrealizedPnlPct = egxNet?.feesApplied
    ? egxNet.netPnlPct
    : costBasisNative > 0
      ? (unrealizedPnlNative / costBasisNative) * 100
      : 0;

  const currentValDisplay = activeItem
    ? convertToDisplayCurrency(currentValNative, activeItem.currency)
    : 0;
  const portfolioWeightPct =
    totalPortfolioDisplayValue > 0 && isOwned
      ? (currentValDisplay / totalPortfolioDisplayValue) * 100
      : 0;

  // 5-Factor Technical Decision Analysis (offloaded to Web Worker)
  const marketInput = useMemo(() => {
    if (!activeItem || !live || isFixed) return null;
    return {
      candles: live.candles,
      currentPrice: live.price,
      fiftyTwoWeekHigh: live.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: live.fiftyTwoWeekLow,
      riskProfile: profile.riskProfile,
      isOwned,
      avgCost: holding?.avgCost,
      portfolioWeightPct,
      maxSingleAssetPct: profile.maxSingleAssetPct,
      targetBuyPrice: watchlistItem?.targetBuyPrice,
      targetExitPrice: holding?.targetExitPrice,
    };
  }, [
    activeItem,
    live,
    isFixed,
    profile.riskProfile,
    profile.maxSingleAssetPct,
    isOwned,
    holding?.avgCost,
    holding?.targetExitPrice,
    portfolioWeightPct,
    watchlistItem?.targetBuyPrice,
  ]);
  const { data: analysis } = useMarketAnalysis(marketInput);

  // Fixed Income Analysis (offloaded to Web Worker)
  const { data: cdAnalysis } = useFixedIncomeAnalysis(
    holding?.fixedIncome,
    profile.inflationRatePct,
  );

  // Chart data slice by range
  const chartData = useMemo(() => {
    const candles = Array.isArray(live?.candles) ? live.candles : [];
    if (candles.length === 0) return [];
    const sliceMap: Record<ChartRange, number> = {
      "1M": 22,
      "3M": 66,
      "6M": 132,
      "1Y": 260,
    };
    const count = sliceMap[chartRange];
    return candles.slice(-count).map((c) => ({
      date: c.date.slice(5), // MM-DD
      fullDate: c.date,
      close: c.close,
    }));
  }, [live, chartRange]);

  // What-If DCA / Partial Sell Simulator calculation
  const simulation = useMemo(() => {
    if (!holding || !live || isFixed) return null;
    const p = parseFloat(simPrice) || live.price;
    const amt = parseFloat(simAmount);
    if (!Number.isFinite(amt) || amt <= 0 || p <= 0) return null;

    if (simAction === "buy") {
      const addedQty = amt / p;
      const newQty = holding.quantity + addedQty;
      const newTotalCost = holding.quantity * holding.avgCost + amt;
      const newAvg = newQty > 0 ? newTotalCost / newQty : holding.avgCost;
      const addedDisplay = convertToDisplayCurrency(amt, holding.currency);
      const newWeight =
        totalPortfolioDisplayValue + addedDisplay > 0
          ? ((currentValDisplay + addedDisplay) /
              (totalPortfolioDisplayValue + addedDisplay)) *
            100
          : 100;
      const breakEvenChangePct =
        live.price > 0 ? ((newAvg - live.price) / live.price) * 100 : 0;

      return {
        qtyDelta: addedQty,
        priceUsed: p,
        newQty,
        newAvg,
        newWeight,
        breakEvenChangePct,
        realizedPreview: 0,
        exceedsCap: newWeight > profile.maxSingleAssetPct,
      };
    } else {
      const sellQty = Math.min(holding.quantity, amt / p);
      const newQty = Math.max(0, holding.quantity - sellQty);
      const realizedPreview = (p - holding.avgCost) * sellQty;
      const reducedDisplay = convertToDisplayCurrency(
        sellQty * live.price,
        holding.currency,
      );
      const remainingTotal = Math.max(1, totalPortfolioDisplayValue - reducedDisplay);
      const newWeight = ((currentValDisplay - reducedDisplay) / remainingTotal) * 100;

      return {
        qtyDelta: sellQty,
        priceUsed: p,
        newQty,
        newAvg: holding.avgCost,
        newWeight: Math.max(0, newWeight),
        breakEvenChangePct: 0,
        realizedPreview,
        exceedsCap: false,
      };
    }
  }, [
    holding,
    live,
    isFixed,
    simPrice,
    simAmount,
    simAction,
    convertToDisplayCurrency,
    currentValDisplay,
    totalPortfolioDisplayValue,
    profile.maxSingleAssetPct,
  ]);

  if (!activeItem || !live) return null;

  const handleRefreshAsset = async () => {
    setRefreshing(true);
    try {
      if (activeItem.assetClass === "gold") {
        await refreshAllMarketData(true);
      } else {
        await refreshSingleSymbol(activeItem.symbol, true);
      }
      addToast({
        type: "success",
        message: tr(
          `Refreshed live data for ${activeItem.symbol}`,
          `تم تحديث البيانات المباشرة لـ ${activeItem.symbol}`,
        ),
      });
    } finally {
      setRefreshing(false);
    }
  };

  const handleCommitSimulation = () => {
    if (!holding || !simulation) return;
    recordTrade(holding.id, {
      type: simAction,
      quantity: Number(simulation.qtyDelta.toFixed(6)),
      price: simulation.priceUsed,
      date: todayISO(),
      note:
        simAction === "buy"
          ? tr("DCA / Buy from simulator", "شراء / تعزيز من المحاكي")
          : tr("Partial trim from simulator", "بيع جزئي من المحاكي"),
    });
    setSimAmount("");
    addToast({
      type: "success",
      message:
        simAction === "buy"
          ? tr(
              `Recorded buy of ${simulation.qtyDelta.toFixed(2)} units — avg cost updated.`,
              `تم تسجيل شراء ${simulation.qtyDelta.toFixed(2)} وحدة وتحديث متوسط التكلفة.`,
            )
          : tr(
              `Recorded partial sell of ${simulation.qtyDelta.toFixed(2)} units.`,
              `تم تسجيل بيع جزئي لـ ${simulation.qtyDelta.toFixed(2)} وحدة.`,
            ),
    });
  };

  const handleRecordTradeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!holding) return;
    const q = parseFloat(tradeQty);
    const p = parseFloat(tradePrice);
    const f = parseFloat(tradeFee) || 0;
    if (!Number.isFinite(p) || p <= 0) {
      addToast({
        type: "error",
        message: tr("Enter a valid price / amount.", "أدخل سعراً أو مبلغاً صحيحاً."),
      });
      return;
    }
    if (tradeType !== "dividend" && (!Number.isFinite(q) || q <= 0)) {
      addToast({
        type: "error",
        message: tr("Enter a valid quantity.", "أدخل كمية صحيحة."),
      });
      return;
    }
    recordTrade(holding.id, {
      type: tradeType,
      quantity: tradeType === "dividend" ? (Number.isFinite(q) && q > 0 ? q : 1) : q,
      price: p,
      fee: f > 0 ? f : undefined,
      date: tradeDate,
      note: tradeNote.trim() || undefined,
    });
    setShowTradeForm(false);
    setTradeQty("");
    setTradePrice("");
    setTradeFee("");
    setTradeNote("");
    addToast({
      type: "success",
      message: tr("Transaction logged to holding history.", "تم تسجيل العملية في سجل الأصل."),
    });
  };

  const handleSaveManualOverrides = (e: React.FormEvent) => {
    e.preventDefault();
    if (!holding) return;
    const mVal = parseFloat(editManualPrice);
    const tVal = parseFloat(editTargetExit);
    updateHolding(holding.id, {
      manualPrice: Number.isFinite(mVal) && mVal > 0 ? mVal : undefined,
      targetExitPrice: Number.isFinite(tVal) && tVal > 0 ? tVal : undefined,
    });
    setShowManualEdit(false);
    addToast({
      type: "success",
      message: tr("Updated price & target settings.", "تم تحديث إعدادات السعر والهدف."),
    });
  };

  const handleBuyWatchlist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!watchlistItem) return;
    const q = parseFloat(watchBuyQty);
    const p = parseFloat(watchBuyPrice) || live.price;
    if (!Number.isFinite(q) || q <= 0 || p <= 0) {
      addToast({
        type: "error",
        message: tr(
          "Enter valid quantity and purchase price.",
          "أدخل كمية وسعر شراء صحيحين.",
        ),
      });
      return;
    }
    convertWatchlistToHolding(watchlistItem.id, q, p, todayISO());
    addToast({
      type: "success",
      message: tr(
        `Moved ${watchlistItem.name} to your portfolio!`,
        `تم نقل ${watchlistItem.name} إلى محفظتك!`,
      ),
    });
    onClose();
  };

  const handleDeleteConfirm = () => {
    if (holding) {
      deleteHolding(holding.id);
      addToast({
        type: "info",
        message: tr(
          `Removed ${holding.name} from portfolio.`,
          `تم حذف ${holding.name} من المحفظة.`,
        ),
      });
    } else if (watchlistItem) {
      removeFromWatchlist(watchlistItem.id);
      addToast({
        type: "info",
        message: tr(
          `Removed ${watchlistItem.name} from watchlist.`,
          `تم حذف ${watchlistItem.name} من قائمة المتابعة.`,
        ),
      });
    }
    setConfirmDelete(false);
    onClose();
  };

  const assetClassLabel =
    activeItem.assetClass === "egx_stock"
      ? tr("Egyptian Stock (EGX)", "أسهم البورصة المصرية")
      : activeItem.assetClass === "global_stock"
        ? tr("Global Stock / ETF", "أسهم عالمية / صناديق")
        : activeItem.assetClass === "gold"
          ? tr("Gold & Bullion", "ذهب وسبائك")
          : activeItem.assetClass === "fixed_income"
            ? tr("Bank CD / Fixed Income", "شهادات بنكية / دخل ثابت")
            : tr("Cryptocurrency", "عملات رقمية");

  const trendLabel = (dir: string) =>
    dir === "uptrend"
      ? tr("Uptrend", "صاعد")
      : dir === "downtrend"
        ? tr("Downtrend", "هابط")
        : tr("Sideways", "عرضي");

  const volatilityLabel = (tier: string) =>
    tier === "low"
      ? tr("Low", "منخفض")
      : tier === "high"
        ? tr("High", "مرتفع")
        : tr("Medium", "متوسط");

  const profileLabel = (risk: string) =>
    risk === "conservative"
      ? tr("Conservative", "متحفظ")
      : risk === "aggressive"
        ? tr("Aggressive", "جريء")
        : tr("Balanced", "متوازن");

  const lotTypeLabel = (type: string) =>
    type === "buy"
      ? tr("Buy", "شراء")
      : type === "sell"
        ? tr("Sell", "بيع")
        : tr("Dividend", "توزيعات");

  const errMsg = symbolErrors[activeItem.symbol];
  const cur = activeItem.currency;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={`${activeItem.name} (${activeItem.symbol})`}
        size="lg"
      >
        <div className="space-y-4">
          {/* Top Metadata & Price Strip */}
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
            <div>
              <div className="flex items-center gap-2 text-xs text-white/50 flex-wrap">
                <span>{assetClassLabel}</span>
                <span>·</span>
                <span className="ltr-nums">{cur}</span>
                {live.updatedAt && (
                  <>
                    <span>·</span>
                    <span>
                      {tr("Updated", "آخر تحديث")}{" "}
                      <span className="ltr-nums">
                        {new Date(live.updatedAt).toLocaleTimeString(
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
                  {formatCurrency(live.price, cur)}
                </span>
                {!isFixed && (
                  <span
                    className={cn(
                      "text-xs font-mono font-bold tabular-nums inline-flex items-center gap-0.5 ltr-nums",
                      live.changePercent >= 0 ? "text-emerald-400" : "text-rose-400",
                    )}
                  >
                    {live.changePercent >= 0 ? (
                      <TrendingUp size={13} />
                    ) : (
                      <TrendingDown size={13} />
                    )}
                    {live.changePercent >= 0 ? "+" : ""}
                    {live.changePercent.toFixed(2)}% {tr("today", "اليوم")}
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
                  onClick={handleRefreshAsset}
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
                  onClick={() => {
                    setEditManualPrice(holding.manualPrice ? String(holding.manualPrice) : "");
                    setEditTargetExit(
                      holding.targetExitPrice ? String(holding.targetExitPrice) : "",
                    );
                    setShowManualEdit((v) => !v);
                  }}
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
                onClick={() => setConfirmDelete(true)}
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
              onSubmit={handleSaveManualOverrides}
              className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.1] grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end"
            >
              <Input
                label={tr(`Manual Price Override (${cur})`, `تعديل السعر يدوياً (${cur})`)}
                type="number"
                step="any"
                value={editManualPrice}
                onChange={(e) => setEditManualPrice(e.target.value)}
                placeholder={tr("Leave blank for live price", "اتركه فارغاً للسعر المباشر")}
              />
              <Input
                label={tr(`Personal Exit Target (${cur})`, `سعر البيع المستهدف (${cur})`)}
                type="number"
                step="any"
                value={editTargetExit}
                onChange={(e) => setEditTargetExit(e.target.value)}
                placeholder={tr("Optional sell target", "هدف بيع اختياري")}
              />
              <Button type="submit" size="sm" className="min-h-[42px]">
                {tr("Save Settings", "حفظ الإعدادات")}
              </Button>
            </form>
          )}

          {/* FIXED INCOME / BANK CD VIEW */}
          {isFixed && cdAnalysis && holding?.fixedIncome ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-500/[0.07] border border-emerald-500/25 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                    <Landmark size={15} />
                    {cdAnalysis.verdictLabel}
                  </span>
                  <span className="text-xs font-mono text-white/60 ltr-nums">
                    {holding.fixedIncome.institution} · {holding.fixedIncome.annualYieldPct}%{" "}
                    {tr("/ yr", "سنوياً")}
                  </span>
                </div>
                <p className="text-xs text-white/80 leading-relaxed">
                  {cdAnalysis.actionSummary}
                </p>
                <div className="pt-2">
                  <div className="flex justify-between gap-2 flex-wrap text-[11px] text-white/50 mb-1">
                    <span>
                      {tr("Maturity Progress", "تقدم الاستحقاق")}{" "}
                      <span className="ltr-nums">({cdAnalysis.progressPct}%)</span>
                    </span>
                    <span className="font-mono ltr-nums">
                      {tr(
                        `${cdAnalysis.daysRemaining}d left · Matures ${formatDate(cdAnalysis.maturityDate)}`,
                        `متبقي ${cdAnalysis.daysRemaining} يوم · الاستحقاق ${formatDate(cdAnalysis.maturityDate)}`,
                      )}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${cdAnalysis.progressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
                  <p className="text-[11px] text-white/45">{tr("Principal", "أصل المبلغ")}</p>
                  <p className={cn("text-sm font-bold font-mono text-white mt-0.5 tabular-nums ltr-nums break-words", blur)}>
                    {formatCurrency(cdAnalysis.principal, cur)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
                  <p className="text-[11px] text-white/45">
                    {tr("Est. Monthly Income", "العائد الشهري المتوقع")}
                  </p>
                  <p className={cn("text-sm font-bold font-mono text-emerald-400 mt-0.5 tabular-nums ltr-nums break-words", blur)}>
                    +{formatCurrency(cdAnalysis.monthlyIncome, cur)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
                  <p className="text-[11px] text-white/45">
                    {tr("Accrued to Date", "العائد المتراكم حتى اليوم")}
                  </p>
                  <p className={cn("text-sm font-bold font-mono text-sky-300 mt-0.5 tabular-nums ltr-nums break-words", blur)}>
                    {formatCurrency(cdAnalysis.accruedInterestToDate, cur)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
                  <p className="text-[11px] text-white/45">
                    {tr("Real Yield vs Inflation", "العائد الحقيقي مقابل التضخم")}
                  </p>
                  <p
                    className={cn(
                      "text-sm font-bold font-mono mt-0.5 tabular-nums ltr-nums",
                      cdAnalysis.realYieldPct >= 0 ? "text-emerald-400" : "text-amber-300",
                    )}
                  >
                    {cdAnalysis.realYieldPct >= 0 ? "+" : ""}
                    {cdAnalysis.realYieldPct}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                  <h4 className="text-xs font-semibold text-emerald-300 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 size={14} /> {tr("Strengths", "نقاط القوة")}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-white/75">
                    {cdAnalysis.highlights.map((h, i) => (
                      <li key={i}>• {h}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                  <h4 className="text-xs font-semibold text-amber-300 mb-2 flex items-center gap-1.5">
                    <AlertTriangle size={14} /> {tr("Watchouts", "نقاط تستدعي الانتباه")}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-white/75">
                    {cdAnalysis.cautions.map((c, i) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            /* MARKET ASSET DECISION ROOM (EGX, GLOBAL, GOLD, CRYPTO) */
            analysis && (
              <>
                {/* EGYPT LIVE GOLD COIN / BULLION BREAKDOWN TABLE */}
                {activeItem.assetClass === "gold" &&
                  activeItem.goldSubtype !== "gold_fund" &&
                  (egyptGoldProduct || goldFx?.egyptMarket) && (
                    <EgyptGoldBreakdownCard
                      product={egyptGoldProduct}
                      egyptMarket={goldFx?.egyptMarket}
                      goldSubtype={activeItem.goldSubtype}
                      quantity={
                        holding
                          ? egyptGoldProduct
                            ? Number(
                                (holding.quantity / egyptGoldProduct.grams).toFixed(4),
                              )
                            : holding.quantity
                          : 1
                      }
                      holdingAvgCostPerGram={holding?.avgCost}
                      holdingGrams={holding?.quantity}
                      isRefreshing={refreshing}
                      onRefresh={() => {
                        setRefreshing(true);
                        void refreshAllMarketData(true).finally(() =>
                          setRefreshing(false),
                        );
                      }}
                    />
                  )}

                {/* 1. DECISION VERDICT CARD */}
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.09] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        className={cn(
                          "px-3 py-1 rounded-lg text-xs font-bold border",
                          VERDICT_META[analysis.verdict].badgeClass,
                        )}
                      >
                        {analysis.verdictLabel}
                      </span>
                      <span className="text-xs text-white/55 font-mono tabular-nums ltr-nums">
                        {tr("Score", "التقييم")} {analysis.score >= 0 ? "+" : ""}
                        {analysis.score}/100 · {tr("Confidence", "الثقة")} {analysis.confidence}%
                      </span>
                    </div>
                    <div className="text-xs text-white/55">
                      {tr("Trend:", "الاتجاه:")}{" "}
                      <span className="text-white font-medium">
                        {trendLabel(analysis.metrics.trendDirection)}
                      </span>{" "}
                      · {tr("Volatility:", "التقلب:")}{" "}
                      <span className="text-white font-medium">
                        {volatilityLabel(analysis.metrics.volatilityTier)}
                      </span>{" "}
                      · {tr("Profile:", "النمط:")}{" "}
                      <span className="text-blue-300 font-medium">
                        {profileLabel(profile.riskProfile)}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm font-medium text-white">
                    {analysis.actionSummary}
                  </p>
                  <p className="text-xs text-white/65 leading-relaxed">
                    <strong className="text-white/85">{tr("Action Plan:", "خطة التنفيذ:")}</strong>{" "}
                    {analysis.suggestedPlan}
                  </p>

                  {/* Actionable Price Ladder */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                    <div className="p-2.5 rounded-xl bg-emerald-500/[0.07] border border-emerald-500/20 min-w-0">
                      <span className="text-[10px] text-emerald-300/80 block">
                        {tr("Buy / DCA Zone", "منطقة الشراء / التجميع")}
                      </span>
                      <span className="text-xs sm:text-sm font-bold font-mono text-emerald-300 tabular-nums ltr-nums break-words">
                        {analysis.buyZone[0]} – {analysis.buyZone[1]}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-500/[0.07] border border-amber-500/20 min-w-0">
                      <span className="text-[10px] text-amber-300/80 block">
                        {tr("Take-Profit Targets", "أهداف جني الأرباح")}
                      </span>
                      <span className="text-xs sm:text-sm font-bold font-mono text-amber-300 tabular-nums ltr-nums break-words">
                        T1 {analysis.target1} · T2 {analysis.target2}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-500/[0.07] border border-rose-500/20 min-w-0">
                      <span className="text-[10px] text-rose-300/80 block">
                        {tr("Protective Stop-Loss", "وقف الخسارة الوقائي")}
                      </span>
                      <span className="text-xs sm:text-sm font-bold font-mono text-rose-300 tabular-nums ltr-nums break-words">
                        {formatCurrency(analysis.stopLoss, cur)}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] min-w-0">
                      <span className="text-[10px] text-white/50 block">
                        {tr("Risk / Reward (to T1)", "العائد للمخاطرة (حتى T1)")}
                      </span>
                      <span
                        className={cn(
                          "text-xs sm:text-sm font-bold font-mono tabular-nums ltr-nums",
                          analysis.riskRewardRatio >= 2
                            ? "text-emerald-400"
                            : analysis.riskRewardRatio >= 1.2
                              ? "text-sky-300"
                              : "text-rose-400",
                        )}
                      >
                        1 : {analysis.riskRewardRatio.toFixed(2)}{" "}
                        <span className="text-[10px] font-sans font-normal text-white/50">
                          {analysis.riskRewardRatio >= 2
                            ? tr("(Favorable)", "(ممتاز)")
                            : analysis.riskRewardRatio >= 1.2
                              ? tr("(Balanced)", "(متوازن)")
                              : tr("(Tight)", "(ضيق)")}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. OWNED POSITION SUMMARY (if owned) */}
                {holding && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
                      <p className="text-[11px] text-white/45">
                        {tr("Owned Quantity", "الكمية المملوكة")}
                      </p>
                      <p className={cn("text-sm font-bold font-mono text-white mt-0.5 tabular-nums ltr-nums break-words", blur)}>
                        {holding.quantity.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-white/40 font-mono ltr-nums">
                        {tr("Weight", "الوزن")} {portfolioWeightPct.toFixed(1)}% ({tr("cap", "الحد")} {profile.maxSingleAssetPct}%)
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
                      <p className="text-[11px] text-white/45">
                        {egxNet?.feesApplied
                          ? tr("Avg Cost / Break-Even", "متوسط التكلفة / التعادل")
                          : tr("Weighted Avg Cost", "متوسط سعر الشراء")}
                      </p>
                      <p className={cn("text-sm font-bold font-mono text-white mt-0.5 tabular-nums ltr-nums break-words", blur)}>
                        {formatCurrency(holding.avgCost, cur)}
                      </p>
                      <p className={cn("text-[10px] text-white/40 font-mono ltr-nums break-words", blur)}>
                        {egxNet?.feesApplied
                          ? tr(
                              `Break-even ${formatCurrency(egxNet.effectiveBreakEvenPerShare, cur)} (incl. fees)`,
                              `التعادل ${formatCurrency(egxNet.effectiveBreakEvenPerShare, cur)} (شامل العمولة)`,
                            )
                          : `${tr("Cost", "التكلفة")} ${formatCurrency(costBasisNative, cur)}`}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
                      <p className="text-[11px] text-white/45">
                        {tr("Market Value", "القيمة السوقية")}
                      </p>
                      <p className={cn("text-sm font-bold font-mono text-white mt-0.5 tabular-nums ltr-nums break-words", blur)}>
                        {formatCurrency(currentValNative, cur)}
                      </p>
                      <p className={cn("text-[10px] text-white/40 font-mono ltr-nums break-words", blur)}>
                        {tr("Realized", "محقق")} {holding.realizedPnl >= 0 ? "+" : ""}
                        {formatCurrency(holding.realizedPnl, cur)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] min-w-0">
                      <p className="text-[11px] text-white/45">
                        {egxNet?.feesApplied
                          ? tr("Net P/L (After EGX Fees)", "صافي الربح (بعد العمولات)")
                          : tr("Unrealized P/L", "الربح / الخسارة غير المحققة")}
                      </p>
                      <p
                        className={cn(
                          "text-sm font-bold font-mono mt-0.5 tabular-nums ltr-nums break-words",
                          unrealizedPnlNative >= 0 ? "text-emerald-400" : "text-rose-400",
                          blur,
                        )}
                      >
                        {unrealizedPnlNative >= 0 ? "+" : "-"}
                        {formatCurrency(Math.abs(unrealizedPnlNative), cur)}
                      </p>
                      <p
                        className={cn(
                          "text-[10px] font-mono tabular-nums ltr-nums break-words",
                          unrealizedPnlPct >= 0 ? "text-emerald-400/80" : "text-rose-400/80",
                        )}
                      >
                        {unrealizedPnlPct >= 0 ? "+" : ""}
                        {unrealizedPnlPct.toFixed(2)}%
                        {egxNet?.feesApplied
                          ? ` · ${tr("Fees", "عمولة")} ~${formatCurrency(egxNet.totalFees, cur)}`
                          : ""}
                      </p>
                    </div>
                  </div>
                )}

                {/* Watchlist Quick Convert Banner */}
                {watchlistItem && (
                  <div className="p-3.5 rounded-xl bg-blue-500/[0.07] border border-blue-500/25 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-white/80">
                        <strong className="text-white">
                          {tr("Watching this asset", "أصل في قائمة المتابعة")}
                        </strong>
                        {watchlistItem.targetBuyPrice ? (
                          <span className="text-white/60">
                            {" "}
                            · {tr("Your target entry:", "سعر الشراء المستهدف:")}{" "}
                            <span className="font-mono text-blue-300 font-semibold ltr-nums">
                              {formatCurrency(watchlistItem.targetBuyPrice, cur)}
                            </span>
                          </span>
                        ) : null}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setWatchBuyPrice(String(live.price));
                          setShowBuyWatchlist((v) => !v);
                        }}
                        className="min-h-[38px]"
                      >
                        <ArrowRightLeft size={13} />
                        {tr("Buy & Move to Portfolio", "شراء ونقل إلى المحفظة")}
                      </Button>
                    </div>
                    {showBuyWatchlist && (
                      <form
                        onSubmit={handleBuyWatchlist}
                        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end pt-2 border-t border-white/[0.08]"
                      >
                        <Input
                          label={tr("Quantity Bought", "الكمية المشتراة")}
                          type="number"
                          step="any"
                          value={watchBuyQty}
                          onChange={(e) => setWatchBuyQty(e.target.value)}
                          placeholder={tr("e.g. 50", "مثال: 50")}
                          required
                        />
                        <Input
                          label={tr(`Buy Price (${cur})`, `سعر الشراء (${cur})`)}
                          type="number"
                          step="any"
                          value={watchBuyPrice}
                          onChange={(e) => setWatchBuyPrice(e.target.value)}
                          required
                        />
                        <Button type="submit" size="sm" className="min-h-[42px]">
                          {tr("Confirm Purchase", "تأكيد الشراء")}
                        </Button>
                      </form>
                    )}
                  </div>
                )}

                {/* 3. INTERACTIVE PRICE CHART WITH DECISION OVERLAYS */}
                <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/[0.07]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <h4 className="text-xs font-semibold text-white">
                        {tr("Price History & Key Levels", "حركة السعر والمستويات الرئيسية")}
                      </h4>
                      <p className="text-[11px] text-white/45">
                        {tr("Overlays:", "الخطوط:")}{" "}
                        {holding
                          ? tr("Avg Cost", "متوسط التكلفة")
                          : tr("Target Entry", "سعر الشراء المستهدف")}{" "}
                        · SMA-50 · {tr("Target 1", "الهدف الأول")}
                      </p>
                    </div>
                    <div
                      dir="ltr"
                      className="flex items-center gap-1 p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.07]"
                    >
                      {(["1M", "3M", "6M", "1Y"] as ChartRange[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setChartRange(r)}
                          className={cn(
                            "px-2.5 py-1 rounded-md text-[11px] font-semibold font-mono transition-colors",
                            chartRange === r
                              ? "bg-blue-600 text-white"
                              : "text-white/50 hover:text-white",
                          )}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  {chartData.length >= 2 ? (
                    <div dir="ltr" className="w-full h-[220px]">
                      <ResponsiveContainer width="100%" height={220}>
                        <AreaChart
                          data={chartData}
                          margin={{ top: 8, right: 8, bottom: 0, left: -12 }}
                        >
                          <defs>
                            <linearGradient id="invPriceGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.05)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="date"
                            tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            minTickGap={24}
                          />
                          <YAxis
                            domain={["auto", "auto"]}
                            tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            width={52}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0B101B",
                              border: "1px solid rgba(255,255,255,0.12)",
                              borderRadius: "10px",
                              fontSize: "12px",
                            }}
                            formatter={(val: number) => [formatCurrency(val, cur), "Close"]}
                          />
                          {holding && holding.avgCost > 0 && (
                            <ReferenceLine
                              y={holding.avgCost}
                              stroke="#38bdf8"
                              strokeDasharray="4 4"
                              label={{
                                value: `Avg ${holding.avgCost}`,
                                position: "insideTopLeft",
                                fill: "#38bdf8",
                                fontSize: 10,
                              }}
                            />
                          )}
                          {!holding && watchlistItem?.targetBuyPrice && (
                            <ReferenceLine
                              y={watchlistItem.targetBuyPrice}
                              stroke="#10b981"
                              strokeDasharray="4 4"
                              label={{
                                value: `Target ${watchlistItem.targetBuyPrice}`,
                                position: "insideTopLeft",
                                fill: "#10b981",
                                fontSize: 10,
                              }}
                            />
                          )}
                          {analysis.metrics.sma50 && (
                            <ReferenceLine
                              y={analysis.metrics.sma50}
                              stroke="#f59e0b"
                              strokeDasharray="2 3"
                            />
                          )}
                          <Area
                            type="monotone"
                            dataKey="close"
                            stroke="#3b82f6"
                            strokeWidth={2}
                            fill="url(#invPriceGrad)"
                            isAnimationActive={false}
                            dot={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-36 flex items-center justify-center text-xs text-white/40 text-center px-4">
                      {tr(
                        "Click Refresh above to load live historical candles for this symbol.",
                        "اضغط على تحديث بالأعلى لتحميل البيانات التاريخية المباشرة لهذا السهم.",
                      )}
                    </div>
                  )}
                </div>

                {/* 4. WHY THIS DECISION? (Bullish vs Bearish Checklist) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07]">
                    <h4 className="text-xs font-semibold text-emerald-300 mb-2 flex items-center gap-1.5">
                      <CheckCircle2 size={14} /> {tr("Positive / Bullish Signals", "إشارات إيجابية / صعودية")}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-white/75 leading-relaxed">
                      {analysis.bullishFactors.map((f, i) => (
                        <li key={i}>• {f}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07]">
                    <h4 className="text-xs font-semibold text-rose-300 mb-2 flex items-center gap-1.5">
                      <ShieldAlert size={14} /> {tr("Cautions & Risk Signals", "تنبيهات وإشارات المخاطرة")}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-white/75 leading-relaxed">
                      {analysis.bearishFactors.map((f, i) => (
                        <li key={i}>• {f}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 5. 5-FACTOR TECHNICAL METRICS GRID */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <MetricBox
                    label="RSI (14)"
                    value={analysis.metrics.rsi14 !== null ? String(analysis.metrics.rsi14) : "—"}
                    sub={
                      analysis.metrics.rsi14 === null
                        ? tr("Needs history", "يحتاج بيانات تاريخية")
                        : analysis.metrics.rsi14 <= 35
                          ? tr("Oversold", "تشبع بيعي")
                          : analysis.metrics.rsi14 >= 70
                            ? tr("Overbought", "تشبع شرائي")
                            : tr("Neutral", "محايد")
                    }
                  />
                  <MetricBox
                    label="MACD Hist"
                    value={
                      analysis.metrics.macdHistogram !== null
                        ? `${analysis.metrics.macdHistogram >= 0 ? "+" : ""}${analysis.metrics.macdHistogram}`
                        : "—"
                    }
                    sub={
                      analysis.metrics.macdSlopePositive
                        ? tr("Rising slope", "زخم صاعد")
                        : tr("Cooling slope", "زخم هابط")
                    }
                  />
                  <MetricBox
                    label="SMA 50 / 200"
                    value={
                      analysis.metrics.sma50
                        ? `${analysis.metrics.sma50}${analysis.metrics.sma200 ? ` / ${analysis.metrics.sma200}` : ""}`
                        : "—"
                    }
                    sub={`SMA 20: ${analysis.metrics.sma20 ?? "—"}`}
                  />
                  <MetricBox
                    label="Bollinger %B"
                    value={
                      analysis.metrics.bbPercentB !== null
                        ? `${analysis.metrics.bbPercentB}%`
                        : "—"
                    }
                    sub={
                      analysis.metrics.bbLower && analysis.metrics.bbUpper
                        ? `${analysis.metrics.bbLower} – ${analysis.metrics.bbUpper}`
                        : tr("20D Band", "نطاق 20 يوم")
                    }
                  />
                  <MetricBox
                    label={tr("Volume vs 20D", "السيولة مقابل 20 يوم")}
                    value={
                      analysis.metrics.volumeRatio20 !== null
                        ? `${analysis.metrics.volumeRatio20}x`
                        : "N/A"
                    }
                    sub={tr("Liquidity check", "فحص السيولة")}
                  />
                  <MetricBox
                    label={tr("ATR Volatility", "تقلب ATR")}
                    value={
                      analysis.metrics.atrPercent !== null
                        ? `${analysis.metrics.atrPercent}%`
                        : "—"
                    }
                    sub={`${tr("1Y Max DD:", "أقصى تراجع سنوي:")} -${analysis.metrics.maxDrawdownPct}%`}
                  />
                  <MetricBox
                    label={tr("Support / Resist", "الدعم / المقاومة")}
                    value={`${analysis.metrics.supportLevel} / ${analysis.metrics.resistanceLevel}`}
                    sub={tr("65-session pivots", "محاور 65 جلسة")}
                  />
                  <MetricBox
                    label={tr("52-Week Range", "نطاق 52 أسبوع")}
                    value={`${analysis.metrics.range52Position}%`}
                    sub={`${analysis.metrics.fiftyTwoWeekLow} – ${analysis.metrics.fiftyTwoWeekHigh}`}
                  />
                </div>

                {/* 6. WHAT-IF DCA / PARTIAL SELL SIMULATOR (Owned Holdings) */}
                {holding && (
                  <div className="p-3.5 rounded-2xl bg-white/[0.025] border border-white/[0.08] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Calculator size={14} className="text-blue-400" />
                        {tr("What-If Decision Simulator (DCA / Partial Trim)", "محاكي القرار (شراء تعزيزي / بيع جزئي)")}
                      </h4>
                      <div className="flex bg-white/[0.04] rounded-lg p-0.5 border border-white/[0.08]">
                        <button
                          type="button"
                          onClick={() => setSimAction("buy")}
                          className={cn(
                            "px-2.5 py-1 text-[11px] font-semibold rounded-md",
                            simAction === "buy"
                              ? "bg-emerald-600 text-white"
                              : "text-white/55 hover:text-white",
                          )}
                        >
                          {tr("Simulate Buy", "محاكاة شراء")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSimAction("sell")}
                          className={cn(
                            "px-2.5 py-1 text-[11px] font-semibold rounded-md",
                            simAction === "sell"
                              ? "bg-rose-600 text-white"
                              : "text-white/55 hover:text-white",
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
                        onChange={(e) => setSimAmount(e.target.value)}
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
                        onChange={(e) => setSimPrice(e.target.value)}
                        placeholder={String(live.price)}
                      />
                    </div>

                    {simulation && (
                      <div className="p-3 rounded-xl bg-[#0A0F1A] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-1.5 text-xs">
                          <div>
                            <span className="text-white/45 block text-[10px]">
                              {simAction === "buy"
                                ? tr("New Avg Cost", "متوسط التكلفة الجديد")
                                : tr("Realized P/L", "الربح / الخسارة المحققة")}
                            </span>
                            <span className="font-mono font-bold text-white tabular-nums ltr-nums">
                              {simAction === "buy"
                                ? formatCurrency(simulation.newAvg, cur)
                                : `${simulation.realizedPreview >= 0 ? "+" : "-"}${formatCurrency(Math.abs(simulation.realizedPreview), cur)}`}
                            </span>
                          </div>
                          <div>
                            <span className="text-white/45 block text-[10px]">
                              {tr("New Quantity", "الكمية الجديدة")}
                            </span>
                            <span className="font-mono font-bold text-white tabular-nums ltr-nums">
                              {simulation.newQty.toFixed(2)} (
                              {simAction === "buy" ? "+" : "-"}
                              {simulation.qtyDelta.toFixed(2)})
                            </span>
                          </div>
                          <div>
                            <span className="text-white/45 block text-[10px]">
                              {tr("New Portfolio Weight", "الوزن الجديد بالمحفظة")}
                            </span>
                            <span
                              className={cn(
                                "font-mono font-bold tabular-nums ltr-nums",
                                simulation.exceedsCap ? "text-amber-300" : "text-emerald-400",
                              )}
                            >
                              {simulation.newWeight.toFixed(1)}%
                              {simulation.exceedsCap ? tr(" (Over cap)", " (فوق الحد)") : ""}
                            </span>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleCommitSimulation}
                          className="min-h-[38px]"
                        >
                          {tr("Commit Trade", "تنفيذ العملية")}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )
          )}

          {/* 7. TRADE & DIVIDEND LOG (Owned Holdings) */}
          {holding && (
            <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs font-semibold text-white">
                  {tr("Position Activity & Lots", "سجل عمليات الأصل")} ({holding.lots.length})
                </h4>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setTradePrice(String(live.price));
                    setShowTradeForm((v) => !v);
                  }}
                  className="min-h-[36px]"
                >
                  <Plus size={13} />
                  {tr("Log Buy / Sell / Dividend", "تسجيل شراء / بيع / توزيعات")}
                </Button>
              </div>

              {showTradeForm && (
                <form
                  onSubmit={handleRecordTradeSubmit}
                  className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.09] space-y-2.5"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <Select
                      label={tr("Action", "نوع العملية")}
                      value={tradeType}
                      onChange={(e) =>
                        setTradeType(e.target.value as "buy" | "sell" | "dividend")
                      }
                      options={[
                        { value: "buy", label: tr("Buy / Add", "شراء / إضافة") },
                        { value: "sell", label: tr("Sell / Trim", "بيع / تخفيف") },
                        { value: "dividend", label: tr("Dividend / Coupon", "توزيعات / كوبون") },
                      ]}
                    />
                    {tradeType !== "dividend" && (
                      <Input
                        label={tr("Quantity", "الكمية")}
                        type="number"
                        step="any"
                        value={tradeQty}
                        onChange={(e) => setTradeQty(e.target.value)}
                        required
                      />
                    )}
                    <Input
                      label={
                        tradeType === "dividend"
                          ? tr(`Total Payout (${cur})`, `إجمالي التوزيع (${cur})`)
                          : tr(`Price / Unit (${cur})`, `سعر الوحدة (${cur})`)
                      }
                      type="number"
                      step="any"
                      value={tradePrice}
                      onChange={(e) => setTradePrice(e.target.value)}
                      required
                    />
                    <Input
                      label={tr("Date", "التاريخ")}
                      type="date"
                      value={tradeDate}
                      onChange={(e) => setTradeDate(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                    <Input
                      label={tr("Brokerage Fee (optional)", "عمولة السمسرة (اختياري)")}
                      type="number"
                      step="any"
                      value={tradeFee}
                      onChange={(e) => setTradeFee(e.target.value)}
                      placeholder="0"
                    />
                    <Input
                      label={tr("Note", "ملاحظة")}
                      value={tradeNote}
                      onChange={(e) => setTradeNote(e.target.value)}
                      placeholder={tr("Optional note", "ملاحظة اختيارية")}
                    />
                    <Button type="submit" size="sm" className="min-h-[42px]">
                      {tr("Save Entry", "حفظ العملية")}
                    </Button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-white/[0.05] max-h-44 overflow-y-auto">
                {(Array.isArray(holding.lots) ? holding.lots : []).map((lot) => (
                  <div
                    key={lot.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span
                        className={cn(
                          "font-semibold",
                          lot.type === "buy"
                            ? "text-emerald-400"
                            : lot.type === "sell"
                              ? "text-rose-400"
                              : "text-amber-300",
                        )}
                      >
                        {lotTypeLabel(lot.type)}
                      </span>
                      <span className="text-white/45">
                        {" "}
                        · <span className="ltr-nums">{formatDate(lot.date)}</span>
                        {lot.note ? ` · ${lot.note}` : ""}
                      </span>
                    </div>
                    <div className={cn("font-mono text-end tabular-nums ltr-nums text-white/80 whitespace-nowrap", blur)}>
                      {lot.type === "dividend"
                        ? `+${formatCurrency(lot.price * Math.max(1, lot.quantity), cur)}`
                        : `${lot.quantity} @ ${formatCurrency(lot.price, cur)}`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDelete}
        title={
          holding
            ? tr("Remove Holding?", "حذف الأصل من المحفظة؟")
            : tr("Remove from Watchlist?", "حذف من قائمة المتابعة؟")
        }
        message={tr(
          `Remove ${activeItem.name} (${activeItem.symbol}) from your investments? This only affects your investment profile and does not touch your daily expense accounts.`,
          `هل تريد حذف ${activeItem.name} (${activeItem.symbol}) من استثماراتك؟ هذا الإجراء يؤثر على محفظة الاستثمار فقط ولا يمس حسابات المصاريف اليومية.`,
        )}
        confirmLabel={tr("Remove", "حذف")}
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}

function MetricBox({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.07] min-w-0">
      <p className="text-[10px] text-white/45 leading-snug">{label}</p>
      <p className="text-xs sm:text-sm font-bold font-mono text-white tabular-nums ltr-nums break-words mt-0.5">
        {value}
      </p>
      <p className="text-[10px] text-white/40 ltr-nums break-words leading-snug">{sub}</p>
    </div>
  );
}
