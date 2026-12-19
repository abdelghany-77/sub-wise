import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { AddInvestmentModal } from "./AddInvestmentModal";
import { AssetDecisionModal } from "./AssetDecisionModal";
import { PortfolioEquityChart } from "./PortfolioEquityChart";
import { useShallow } from "zustand/react/shallow";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import { useBatchAnalysis } from "../../lib/taWorkerClient";
import { getEgxMarketStatus } from "../../lib/marketHours";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import { RISK_PROFILE_PRESETS, type RiskProfile } from "../../types/investments";
import { OnboardingEmptyState } from "./panel/OnboardingEmptyState";
import { PortfolioSummaryCards } from "./panel/PortfolioSummaryCards";
import { RadarAlertsStrip } from "./panel/RadarAlertsStrip";
import { HoldingsTab } from "./panel/HoldingsTab";
import { WatchlistTab } from "./panel/WatchlistTab";
import { AnalyticsTab } from "./panel/AnalyticsTab";
import {
  buildAllocationRows,
  buildPrelimSnapshot,
  buildRadarAlerts,
  evaluateHoldingsAndTotals,
  evaluateWatchlistItems,
} from "./panel/portfolioCalculations";
import { getRiskLabel, type HoldingGroupFilter, type SubTab } from "./panel/types";

export function InvestmentsPanel() {
  const {
    profile,
    holdings,
    watchlist,
    quotes,
    goldFx,
    egx30Candles,
    isRefreshing,
    lastRefreshAt,
    updateProfile,
    applyRiskProfilePreset,
    refreshAllMarketData,
    fetchEgx30Benchmark,
    getLiveAssetPriceAndCandles,
    convertToDisplayCurrency,
    resetPortfolio,
  } = useInvestmentsStore(
    useShallow((s) => ({
      profile: s.profile,
      holdings: s.holdings,
      watchlist: s.watchlist,
      quotes: s.quotes,
      goldFx: s.goldFx,
      egx30Candles: s.egx30Candles,
      isRefreshing: s.isRefreshing,
      lastRefreshAt: s.lastRefreshAt,
      updateProfile: s.updateProfile,
      applyRiskProfilePreset: s.applyRiskProfilePreset,
      refreshAllMarketData: s.refreshAllMarketData,
      fetchEgx30Benchmark: s.fetchEgx30Benchmark,
      getLiveAssetPriceAndCandles: s.getLiveAssetPriceAndCandles,
      convertToDisplayCurrency: s.convertToDisplayCurrency,
      resetPortfolio: s.resetPortfolio,
    })),
  );
  const privacyMode = useStore((s) => s.privacyMode);
  const addToast = useToastStore((s) => s.addToast);
  const { tr, isRtl } = useT();

  const [tab, setTab] = useState<SubTab>("holdings");
  const [groupFilter, setGroupFilter] = useState<HoldingGroupFilter>("all");
  const [searchText, setSearchText] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addModalMode, setAddModalMode] = useState<"holding" | "watchlist">("holding");
  const [selectedHoldingId, setSelectedHoldingId] = useState<string | null>(null);
  const [selectedWatchId, setSelectedWatchId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const blur = privacyMode && "privacy-blur";
  const dispCur = profile.displayCurrency;
  const egxMarketStatus = useMemo(() => getEgxMarketStatus(), [lastRefreshAt]);

  // Auto-refresh ONLY the user's own added holdings & watchlist on mount (if stale > 3m or any symbol lacks a live quote) & every 5m
  useEffect(() => {
    if (holdings.length === 0 && watchlist.length === 0) return;
    const isStale =
      !lastRefreshAt || Date.now() - new Date(lastRefreshAt).getTime() > 3 * 60 * 1000;
    const allItems = [...holdings, ...watchlist];
    const hasMissingQuote = allItems.some((item) => {
      if (
        item.assetClass === "egx_stock" ||
        item.assetClass === "global_stock" ||
        item.assetClass === "crypto"
      ) {
        return !quotes[item.symbol];
      }
      if (item.assetClass === "gold" || item.currency !== "EGP") {
        return !goldFx;
      }
      return false;
    });
    if (isStale || hasMissingQuote) {
      void refreshAllMarketData(false);
    }
    const timer = setInterval(
      () => {
        void refreshAllMarketData(false);
      },
      5 * 60 * 1000,
    );
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdings.length, watchlist.length]);

  const handleManualRefresh = async () => {
    const res = await refreshAllMarketData(true);
    if (res.updated > 0 && res.failed === 0) {
      addToast({
        type: "success",
        message: tr(
          "Live prices & technical signals updated.",
          "تم تحديث الأسعار المباشرة والإشارات الفنية.",
        ),
      });
    } else if (res.updated > 0 && res.failed > 0) {
      addToast({
        type: "warning",
        message: tr(
          `Updated ${res.updated} feeds; ${res.failed} could not refresh right now.`,
          `تم تحديث ${res.updated} أصل وتعذر تحديث ${res.failed} حالياً.`,
        ),
      });
    } else if (res.failed > 0) {
      addToast({
        type: "warning",
        message: tr(
          "Live market feed temporarily unavailable — using cached/saved prices.",
          "خدمة الأسعار غير متاحة مؤقتاً — يتم عرض آخر أسعار محفوظة.",
        ),
      });
    }
  };

  // Prepare raw holding & watchlist snapshots and dispatch batch TA to Web Worker
  const { prelimHoldings, holdingTotalValue, prelimWatchlist, analysisJobs } = useMemo(
    () =>
      buildPrelimSnapshot({
        holdings,
        watchlist,
        profile,
        getLiveAssetPriceAndCandles,
        convertToDisplayCurrency,
      }),
    [
      holdings,
      watchlist,
      quotes,
      goldFx,
      profile,
      getLiveAssetPriceAndCandles,
      convertToDisplayCurrency,
    ],
  );

  const { data: analysisMap } = useBatchAnalysis(analysisJobs);

  // Evaluate all user holdings (attaching async worker TA results)
  const { evaluatedHoldings, totals, groupTotals } = useMemo(
    () =>
      evaluateHoldingsAndTotals({
        prelimHoldings,
        holdingTotalValue,
        holdings,
        analysisMap,
        convertToDisplayCurrency,
      }),
    [prelimHoldings, holdingTotalValue, holdings, analysisMap, convertToDisplayCurrency],
  );

  // Evaluate user's watchlist items (attaching async worker TA results)
  const evaluatedWatchlist = useMemo(
    () => evaluateWatchlistItems(prelimWatchlist, analysisMap),
    [prelimWatchlist, analysisMap],
  );

  // Actionable Radar — surfaces ONLY urgent triggers on the user's own added stocks/assets
  const radarAlerts = useMemo(
    () => buildRadarAlerts(evaluatedHoldings, evaluatedWatchlist, profile.maxSingleAssetPct, tr),
    [evaluatedHoldings, evaluatedWatchlist, profile.maxSingleAssetPct, tr],
  );

  const filteredHoldings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return evaluatedHoldings.filter((eh) => {
      const cls = eh.holding.assetClass;
      if (groupFilter === "stocks" && cls !== "egx_stock" && cls !== "global_stock") {
        return false;
      }
      if (groupFilter === "gold" && cls !== "gold") {
        return false;
      }
      if (groupFilter === "other" && cls !== "fixed_income" && cls !== "crypto") {
        return false;
      }
      if (
        q &&
        !eh.holding.symbol.toLowerCase().includes(q) &&
        !eh.holding.name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [evaluatedHoldings, groupFilter, searchText]);

  const separatedSections = useMemo(() => {
    const stocks = filteredHoldings.filter(
      (e) => e.holding.assetClass === "egx_stock" || e.holding.assetClass === "global_stock",
    );
    const gold = filteredHoldings.filter((e) => e.holding.assetClass === "gold");
    const other = filteredHoldings.filter(
      (e) => e.holding.assetClass === "fixed_income" || e.holding.assetClass === "crypto",
    );
    return { stocks, gold, other };
  }, [filteredHoldings]);

  const equityChartInputs = useMemo(
    () =>
      evaluatedHoldings.map((eh) => ({
        id: eh.holding.id,
        assetClass: eh.holding.assetClass,
        quantity: eh.holding.quantity,
        currency: eh.holding.currency,
        currentPrice: eh.livePrice,
        candles: eh.candles,
      })),
    [evaluatedHoldings],
  );

  // Allocation & Rebalancing breakdown
  const allocationRows = useMemo(
    () => buildAllocationRows(evaluatedHoldings, totals.totalValue, profile.targetAllocation),
    [evaluatedHoldings, totals.totalValue, profile.targetAllocation],
  );

  const selectedHolding = selectedHoldingId
    ? (holdings.find((h) => h.id === selectedHoldingId) ?? null)
    : null;
  const selectedWatchlist = selectedWatchId
    ? (watchlist.find((w) => w.id === selectedWatchId) ?? null)
    : null;

  const isEmpty = holdings.length === 0 && watchlist.length === 0;

  const openAddModal = (mode: "holding" | "watchlist") => {
    setAddModalMode(mode);
    setAddModalOpen(true);
  };

  const handleSelectRiskProfile = (rk: RiskProfile) => {
    applyRiskProfilePreset(rk);
    addToast({
      type: "info",
      message: tr(
        `Signals recalibrated for ${RISK_PROFILE_PRESETS[rk].label} risk profile.`,
        `تمت معايرة الإشارات لمستوى المخاطرة (${getRiskLabel(rk, tr)}).`,
      ),
    });
  };

  return (
    <div className="space-y-4">
      {isEmpty ? (
        <OnboardingEmptyState
          profile={profile}
          applyRiskProfilePreset={applyRiskProfilePreset}
          updateProfile={updateProfile}
          onOpenAdd={openAddModal}
          tr={tr}
        />
      ) : (
        <>
          <PortfolioSummaryCards
            profile={profile}
            dispCur={dispCur}
            egxMarketStatus={egxMarketStatus}
            goldFx={goldFx}
            isRefreshing={isRefreshing}
            lastRefreshAt={lastRefreshAt}
            holdingsCount={holdings.length}
            watchlistCount={watchlist.length}
            totals={totals}
            groupTotals={groupTotals}
            privacyMode={privacyMode}
            blur={blur}
            isRtl={isRtl}
            tr={tr}
            onSelectRiskProfile={handleSelectRiskProfile}
            onChangeCurrency={(c) => updateProfile({ displayCurrency: c })}
            onRefresh={handleManualRefresh}
            onAddAsset={() => openAddModal(tab === "watchlist" ? "watchlist" : "holding")}
          />

          {/* Combined Portfolio Equity Curve (1M/3M/6M/1Y + Gold/EGX30 benchmark compare) */}
          {equityChartInputs.length > 0 && (
            <PortfolioEquityChart
              holdings={equityChartInputs}
              displayCurrency={dispCur}
              convertToDisplayCurrency={convertToDisplayCurrency}
              goldCandles24k={goldFx?.candles24kEgp}
              egx30Candles={egx30Candles}
              onRequestEgx30={() => void fetchEgx30Benchmark()}
              privacyMode={privacyMode}
            />
          )}

          {/* Your Action Radar (STRICTLY triggers on the user's own added assets) */}
          <RadarAlertsStrip
            alerts={radarAlerts}
            isRtl={isRtl}
            tr={tr}
            onSelectAlert={(alert) => {
              if (alert.kind === "holding") {
                setSelectedHoldingId(alert.targetId);
              } else {
                setSelectedWatchId(alert.targetId);
              }
            }}
          />

          {/* Main Sub-Tab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.07] pb-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07] overflow-x-auto max-w-full">
              {(
                [
                  {
                    id: "holdings",
                    label: tr(`My Holdings (${holdings.length})`, `محفظتي (${holdings.length})`),
                  },
                  {
                    id: "watchlist",
                    label: tr(
                      `Watchlist (${watchlist.length})`,
                      `قائمة المراقبة (${watchlist.length})`,
                    ),
                  },
                  { id: "analytics", label: tr("Analytics & Profile", "التحليلات والإعدادات") },
                ] as Array<{ id: SubTab; label: string }>
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setTab(tabItem.id)}
                  className={cn(
                    "px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors",
                    tab === tabItem.id
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-white/55 hover:text-white",
                  )}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>

            {tab === "holdings" && holdings.length > 0 && (
              <div className="relative w-full sm:w-56">
                <Search
                  size={14}
                  className="absolute start-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={tr("Filter my holdings...", "ابحث في محفظتي...")}
                  className="input-base ps-8 py-1.5 min-h-[38px] text-xs"
                />
              </div>
            )}
          </div>

          {tab === "holdings" && (
            <HoldingsTab
              holdingsCount={holdings.length}
              filteredHoldings={filteredHoldings}
              separatedSections={separatedSections}
              groupFilter={groupFilter}
              onChangeGroupFilter={setGroupFilter}
              groupTotals={groupTotals}
              totals={totals}
              profile={profile}
              dispCur={dispCur}
              privacyMode={privacyMode}
              blur={blur}
              isRtl={isRtl}
              tr={tr}
              onSelectHolding={setSelectedHoldingId}
              onAddFirstHolding={() => openAddModal("holding")}
            />
          )}

          {tab === "watchlist" && (
            <WatchlistTab
              evaluatedWatchlist={evaluatedWatchlist}
              tr={tr}
              onSelectWatch={setSelectedWatchId}
              onAddWatchlist={() => openAddModal("watchlist")}
            />
          )}

          {tab === "analytics" && (
            <AnalyticsTab
              profile={profile}
              dispCur={dispCur}
              totalValue={totals.totalValue}
              allocationRows={allocationRows}
              evaluatedHoldings={evaluatedHoldings}
              goldFx={goldFx}
              blur={blur}
              tr={tr}
              updateProfile={updateProfile}
              onRequestReset={() => setConfirmReset(true)}
            />
          )}

          {/* Subtle Informational Disclaimer */}
          <p className="text-[11px] text-white/35 text-center pt-1">
            {tr(
              "Technical buy/sell zones and signals are calculated locally from historical price indicators (RSI, MACD, SMA, Bollinger, ATR, Volume) calibrated to your risk profile — for personal decision support only, not financial advice.",
              "تُحسب مناطق الشراء والبيع والإشارات الفنية محلياً من المؤشرات التاريخية (RSI, MACD, SMA, Bollinger, ATR) للمساعدة الشخصية فقط ولا تُعد توصية استثمارية.",
            )}
          </p>
        </>
      )}

      {/* Modals */}
      <AddInvestmentModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        defaultMode={addModalMode}
      />

      <AssetDecisionModal
        holding={selectedHolding}
        watchlistItem={selectedWatchlist}
        totalPortfolioDisplayValue={totals.totalValue}
        onClose={() => {
          setSelectedHoldingId(null);
          setSelectedWatchId(null);
        }}
      />

      <ConfirmDialog
        isOpen={confirmReset}
        title={tr("Clear Investment Portfolio?", "مسح محفظة الاستثمارات؟")}
        message={tr(
          "This will remove all holdings and watchlist items from your Investment Profile. Your daily expense accounts and budgets will NOT be affected.",
          "سيتم مسح جميع الأصول وقائمة المراقبة من ملف الاستثمار. لن تتأثر حساباتك وميزانياتك اليومية.",
        )}
        confirmLabel={tr("Clear Portfolio", "مسح المحفظة")}
        variant="danger"
        onConfirm={() => {
          resetPortfolio();
          setConfirmReset(false);
          addToast({
            type: "info",
            message: tr("Investment portfolio cleared.", "تم مسح محفظة الاستثمارات."),
          });
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
}
