import { useMemo, useState } from "react";
import { Modal } from "../ui/Modal";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { useShallow } from "zustand/react/shallow";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import { useMarketAnalysis } from "../../lib/taWorkerClient";
import { analyzeFixedIncome, localizeFixedIncomeAnalysis } from "../../lib/taFixedIncome";
import { todayISO } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type { InvestmentHolding, WatchlistItem } from "../../types/investments";
import { resolveEgyptGoldProductId } from "../../lib/egyptGoldParser";
import { EgyptGoldBreakdownCard } from "./EgyptGoldBreakdownCard";
import { DecisionHeaderSection } from "./decision/DecisionHeaderSection";
import { FixedIncomeDecisionSection } from "./decision/FixedIncomeDecisionSection";
import { DecisionVerdictSection } from "./decision/DecisionVerdictSection";
import { DecisionChartSection } from "./decision/DecisionChartSection";
import { DecisionFactorsSection } from "./decision/DecisionFactorsSection";
import { TradeFormSection, WatchlistConvertBanner } from "./decision/TradeFormSection";
import { DecisionLotsSection } from "./decision/DecisionLotsSection";
import {
  computePositionMetrics,
  computeTradeSimulation,
  getDecisionAssetClassLabel,
  sliceChartData,
  type ChartRange,
} from "./decision/helpers";

interface AssetDecisionModalProps {
  holding?: InvestmentHolding | null;
  watchlistItem?: WatchlistItem | null;
  totalPortfolioDisplayValue: number;
  onClose: () => void;
}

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
    deleteTradeLot,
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
      deleteTradeLot: s.deleteTradeLot,
      updateHolding: s.updateHolding,
      deleteHolding: s.deleteHolding,
      removeFromWatchlist: s.removeFromWatchlist,
      convertWatchlistToHolding: s.convertWatchlistToHolding,
      symbolErrors: s.symbolErrors,
    })),
  );
  const privacyMode = useStore((s) => s.privacyMode);
  const addToast = useToastStore((s) => s.addToast);
  const { tr, lang, isRtl } = useT();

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
      ? (goldFx.egyptMarket.products[egyptGoldProductId] ?? null)
      : null;

  const isFixed = activeItem?.assetClass === "fixed_income";

  const {
    egxNet,
    currentValNative,
    costBasisNative,
    unrealizedPnlNative,
    unrealizedPnlPct,
    currentValDisplay,
    portfolioWeightPct,
  } = computePositionMetrics({
    holding,
    livePrice: live?.price ?? null,
    currency: activeItem?.currency,
    isFixed,
    egxFeeRatePct: profile.egxFeeRatePct,
    includeEgxFees: profile.includeEgxFees !== false,
    totalPortfolioDisplayValue,
    convertToDisplayCurrency,
  });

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

  // Synchronous localized Fixed Income Analysis (zero flicker)
  const cdAnalysis = useMemo(() => {
    if (!holding?.fixedIncome) return null;
    const raw = analyzeFixedIncome(holding.fixedIncome, profile.inflationRatePct);
    return localizeFixedIncomeAnalysis(raw, isRtl, profile.inflationRatePct);
  }, [holding?.fixedIncome, profile.inflationRatePct, isRtl]);

  // Chart data slice by range
  const chartData = useMemo(() => sliceChartData(live?.candles, chartRange), [live, chartRange]);

  // What-If DCA / Partial Sell Simulator calculation
  const simulation = useMemo(
    () =>
      computeTradeSimulation({
        holding,
        livePrice: live?.price ?? null,
        isFixed,
        simPrice,
        simAmount,
        simAction,
        convertToDisplayCurrency,
        currentValDisplay,
        totalPortfolioDisplayValue,
        maxSingleAssetPct: profile.maxSingleAssetPct,
      }),
    [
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
    ],
  );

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
    if (tradeType === "sell" && q > holding.quantity + 1e-6) {
      addToast({
        type: "error",
        message: tr(
          `Cannot sell more than owned (${holding.quantity.toLocaleString()}).`,
          `لا يمكن بيع كمية أكبر من المملوك (${holding.quantity.toLocaleString()}).`,
        ),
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
        message: tr("Enter valid quantity and purchase price.", "أدخل كمية وسعر شراء صحيحين."),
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

  const assetClassLabel = getDecisionAssetClassLabel(activeItem.assetClass, tr);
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
          <DecisionHeaderSection
            assetClassLabel={assetClassLabel}
            cur={cur}
            updatedAt={live.updatedAt}
            lang={lang}
            price={live.price}
            changePercent={live.changePercent}
            isFixed={isFixed}
            holding={holding}
            refreshing={refreshing}
            errMsg={errMsg}
            showManualEdit={showManualEdit}
            editManualPrice={editManualPrice}
            editTargetExit={editTargetExit}
            blur={blur}
            tr={tr}
            onRefresh={handleRefreshAsset}
            onToggleManualEdit={() => {
              if (!holding) return;
              setEditManualPrice(holding.manualPrice ? String(holding.manualPrice) : "");
              setEditTargetExit(holding.targetExitPrice ? String(holding.targetExitPrice) : "");
              setShowManualEdit((v) => !v);
            }}
            onOpenDelete={() => setConfirmDelete(true)}
            onChangeManualPrice={setEditManualPrice}
            onChangeTargetExit={setEditTargetExit}
            onSaveManualOverrides={handleSaveManualOverrides}
          />

          {/* FIXED INCOME / BANK CD VIEW */}
          {isFixed && cdAnalysis && holding?.fixedIncome ? (
            <FixedIncomeDecisionSection
              cdAnalysis={cdAnalysis}
              fixedIncome={holding.fixedIncome}
              cur={cur}
              blur={blur}
              tr={tr}
            />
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
                            ? Number((holding.quantity / egyptGoldProduct.grams).toFixed(4))
                            : holding.quantity
                          : 1
                      }
                      holdingAvgCostPerGram={holding?.avgCost}
                      holdingGrams={holding?.quantity}
                      isRefreshing={refreshing}
                      onRefresh={() => {
                        setRefreshing(true);
                        void refreshAllMarketData(true).finally(() => setRefreshing(false));
                      }}
                    />
                  )}

                <DecisionVerdictSection
                  analysis={analysis}
                  riskProfile={profile.riskProfile}
                  maxSingleAssetPct={profile.maxSingleAssetPct}
                  holding={holding}
                  cur={cur}
                  egxNet={egxNet}
                  portfolioWeightPct={portfolioWeightPct}
                  costBasisNative={costBasisNative}
                  currentValNative={currentValNative}
                  unrealizedPnlNative={unrealizedPnlNative}
                  unrealizedPnlPct={unrealizedPnlPct}
                  blur={blur}
                  isRtl={isRtl}
                  tr={tr}
                />

                {/* Watchlist Quick Convert Banner */}
                {watchlistItem && (
                  <WatchlistConvertBanner
                    watchlistItem={watchlistItem}
                    cur={cur}
                    showBuyWatchlist={showBuyWatchlist}
                    watchBuyQty={watchBuyQty}
                    watchBuyPrice={watchBuyPrice}
                    tr={tr}
                    onToggleBuyWatchlist={() => {
                      setWatchBuyPrice(String(live.price));
                      setShowBuyWatchlist((v) => !v);
                    }}
                    onChangeWatchBuyQty={setWatchBuyQty}
                    onChangeWatchBuyPrice={setWatchBuyPrice}
                    onSubmit={handleBuyWatchlist}
                  />
                )}

                <DecisionChartSection
                  chartData={chartData}
                  chartRange={chartRange}
                  onChangeChartRange={setChartRange}
                  holding={holding}
                  watchlistItem={watchlistItem}
                  sma50={analysis.metrics.sma50}
                  cur={cur}
                  tr={tr}
                />

                <DecisionFactorsSection analysis={analysis} tr={tr} />

                {/* What-If DCA / Partial Sell Simulator (Owned Holdings) */}
                {holding && (
                  <TradeFormSection
                    cur={cur}
                    livePrice={live.price}
                    simAction={simAction}
                    simAmount={simAmount}
                    simPrice={simPrice}
                    simulation={simulation}
                    tr={tr}
                    onChangeSimAction={setSimAction}
                    onChangeSimAmount={setSimAmount}
                    onChangeSimPrice={setSimPrice}
                    onCommitSimulation={handleCommitSimulation}
                  />
                )}
              </>
            )
          )}

          {/* Trade & Dividend Log (Owned Holdings) */}
          {holding && (
            <DecisionLotsSection
              holding={holding}
              cur={cur}
              showTradeForm={showTradeForm}
              tradeType={tradeType}
              tradeQty={tradeQty}
              tradePrice={tradePrice}
              tradeFee={tradeFee}
              tradeDate={tradeDate}
              tradeNote={tradeNote}
              blur={blur}
              tr={tr}
              onToggleTradeForm={() => {
                setTradePrice(String(live.price));
                setShowTradeForm((v) => !v);
              }}
              onChangeTradeType={setTradeType}
              onChangeTradeQty={setTradeQty}
              onChangeTradePrice={setTradePrice}
              onChangeTradeFee={setTradeFee}
              onChangeTradeDate={setTradeDate}
              onChangeTradeNote={setTradeNote}
              onSubmitTrade={handleRecordTradeSubmit}
              onDeleteLot={(lotId) => {
                deleteTradeLot(holding.id, lotId);
                addToast({
                  type: "info",
                  message: tr(
                    "Trade lot removed and position recalculated.",
                    "تم حذف العملية وإعادة حساب متوسط التكلفة.",
                  ),
                });
              }}
            />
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
