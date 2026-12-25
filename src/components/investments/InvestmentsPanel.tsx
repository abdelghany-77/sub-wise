import { useEffect, useMemo, useState } from "react";
import { Coins, Eye, LineChart, Search, Wallet } from "lucide-react";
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
import { GoldDeskTab } from "./panel/GoldDeskTab";
import { WatchlistTab } from "./panel/WatchlistTab";
import { AnalyticsTab } from "./panel/AnalyticsTab";
import {
  buildAllocationRows,
  buildPrelimSnapshot,
  buildRadarAlerts,
  evaluateHoldingsAndTotals,
  evaluateWatchlistItems,
} from "./panel/portfolioCalculations";
import {
  getRiskLabel,
  type EvaluatedHolding,
  type HoldingGroupFilter,
  type HoldingSortKey,
  type SubTab,
} from "./panel/types";

function sortHoldings(list: EvaluatedHolding[], key: HoldingSortKey): EvaluatedHolding[] {
  const copy = [...list];
  copy.sort((a, b) => {
    if (key === "pnl_pct") return b.pnlPct - a.pnlPct;
    if (key === "today_pct") return b.changePercent - a.changePercent;
    if (key === "weight") return b.weightPct - a.weightPct;
    return b.valueDisplay - a.valueDisplay;
  });
  return copy;
}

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
  const [chartOpen, setChartOpen] = useState(false);
  const [groupFilter, setGroupFilter] = useState<HoldingGroupFilter>("all");
  const [sortKey, setSortKey] = useState<HoldingSortKey>("value");
  const [searchText, setSearchText] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addModalMode, setAddModalMode] = useState<"holding" | "watchlist">("holding");
  const [selectedHoldingId, setSelectedHoldingId] = useState<string | null>(null);
  const [selectedWatchId, setSelectedWatchId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const blur = privacyMode && "privacy-blur";
  const dispCur = profile.displayCurrency;
  const egxMarketStatus = useMemo(() => getEgxMarketStatus(), [lastRefreshAt]);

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
      if (item.assetClass === "gold" || item.currency !== "EGP") return !goldFx;
      return false;
    });
    if (isStale || hasMissingQuote) void refreshAllMarketData(false);
    const timer = setInterval(() => void refreshAllMarketData(false), 5 * 60 * 1000);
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

  const { prelimHoldings, holdingTotalValue, prelimWatchlist, analysisJobs } = useMemo(
    () =>
      buildPrelimSnapshot({
        holdings,
        watchlist,
        profile,
        getLiveAssetPriceAndCandles,
        convertToDisplayCurrency,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const { evaluatedHoldings, totals, groupTotals } = useMemo(
    () =>
      evaluateHoldingsAndTotals({
        prelimHoldings,
        holdingTotalValue,
        holdings,
        analysisMap,
        convertToDisplayCurrency,
        isRtl,
        inflationRatePct: profile.inflationRatePct,
      }),
    [
      prelimHoldings,
      holdingTotalValue,
      holdings,
      analysisMap,
      convertToDisplayCurrency,
      isRtl,
      profile.inflationRatePct,
    ],
  );

  const activeHoldings = useMemo(
    () => evaluatedHoldings.filter((e) => !e.isClosed),
    [evaluatedHoldings],
  );
  const closedHoldings = useMemo(
    () => evaluatedHoldings.filter((e) => e.isClosed),
    [evaluatedHoldings],
  );
  const evaluatedWatchlist = useMemo(
    () => evaluateWatchlistItems(prelimWatchlist, analysisMap),
    [prelimWatchlist, analysisMap],
  );
  const radarAlerts = useMemo(
    () =>
      buildRadarAlerts(activeHoldings, evaluatedWatchlist, profile.maxSingleAssetPct, tr, isRtl),
    [activeHoldings, evaluatedWatchlist, profile.maxSingleAssetPct, tr, isRtl],
  );

  const filteredHoldings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return activeHoldings.filter((eh) => {
      const cls = eh.holding.assetClass;
      if (groupFilter === "stocks" && cls !== "egx_stock" && cls !== "global_stock") return false;
      if (groupFilter === "gold" && cls !== "gold") return false;
      if (groupFilter === "other" && cls !== "fixed_income" && cls !== "crypto") return false;
      if (
        q &&
        !eh.holding.symbol.toLowerCase().includes(q) &&
        !eh.holding.name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeHoldings, groupFilter, searchText]);

  const separatedSections = useMemo(
    () => ({
      stocks: sortHoldings(
        filteredHoldings.filter(
          (e) => e.holding.assetClass === "egx_stock" || e.holding.assetClass === "global_stock",
        ),
        sortKey,
      ),
      gold: sortHoldings(
        filteredHoldings.filter((e) => e.holding.assetClass === "gold"),
        sortKey,
      ),
      other: sortHoldings(
        filteredHoldings.filter(
          (e) => e.holding.assetClass === "fixed_income" || e.holding.assetClass === "crypto",
        ),
        sortKey,
      ),
    }),
    [filteredHoldings, sortKey],
  );

  const goldHoldings = useMemo(
    () => activeHoldings.filter((e) => e.holding.assetClass === "gold"),
    [activeHoldings],
  );

  const equityChartInputs = useMemo(
    () =>
      activeHoldings.map((eh) => ({
        id: eh.holding.id,
        assetClass: eh.holding.assetClass,
        quantity: eh.holding.quantity,
        currency: eh.holding.currency,
        currentPrice: eh.livePrice,
        candles: eh.candles,
      })),
    [activeHoldings],
  );

  const allocationRows = useMemo(
    () => buildAllocationRows(activeHoldings, totals.totalValue, profile.targetAllocation),
    [activeHoldings, totals.totalValue, profile.targetAllocation],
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

  const tabs: Array<{ id: SubTab; label: string; icon: typeof Wallet }> = [
    {
      id: "holdings",
      label: tr(`Holdings (${totals.activeCount})`, `محفظتي (${totals.activeCount})`),
      icon: Wallet,
    },
    { id: "gold", label: tr("Gold Desk", "سوق الذهب"), icon: Coins },
    {
      id: "watchlist",
      label: tr(`Watchlist (${watchlist.length})`, `المراقبة (${watchlist.length})`),
      icon: Eye,
    },
    { id: "analytics", label: tr("Analytics", "التحليلات"), icon: LineChart },
  ];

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
            showChartToggle={equityChartInputs.length > 0}
            chartOpen={chartOpen}
            onToggleChart={() => setChartOpen((v) => !v)}
            onSelectRiskProfile={handleSelectRiskProfile}
            onChangeCurrency={(c) => updateProfile({ displayCurrency: c })}
            onRefresh={handleManualRefresh}
            onAddAsset={() => openAddModal(tab === "watchlist" ? "watchlist" : "holding")}
            embeddedChart={
              equityChartInputs.length > 0 ? (
                <PortfolioEquityChart
                  holdings={equityChartInputs}
                  displayCurrency={dispCur}
                  convertToDisplayCurrency={convertToDisplayCurrency}
                  goldCandles24k={goldFx?.candles24kEgp}
                  egx30Candles={egx30Candles}
                  onRequestEgx30={() => void fetchEgx30Benchmark()}
                  privacyMode={privacyMode}
                  embedded
                />
              ) : undefined
            }
          />

          <RadarAlertsStrip
            alerts={radarAlerts}
            isRtl={isRtl}
            tr={tr}
            onSelectAlert={(alert) => {
              if (alert.kind === "holding") setSelectedHoldingId(alert.targetId);
              else setSelectedWatchId(alert.targetId);
            }}
          />

          {/* 4-Tab Segmented Bar + Search */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border pb-2.5">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-card border border-border overflow-x-auto max-w-full">
              {tabs.map((tabItem) => {
                const Icon = tabItem.icon;
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => setTab(tabItem.id)}
                    className={cn(
                      "px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1.5",
                      tab === tabItem.id ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
                    )}
                  >
                    <Icon size={13} />
                    <span>{tabItem.label}</span>
                  </button>
                );
              })}
            </div>

            {tab === "holdings" && totals.activeCount > 0 && (
              <div className="relative w-full sm:w-56">
                <Search
                  size={14}
                  className="absolute start-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
                />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={tr("Filter holdings...", "ابحث في محفظتي...")}
                  className="input-base ps-8 py-1.5 min-h-[36px] text-xs"
                />
              </div>
            )}
          </div>

          {tab === "holdings" && (
            <HoldingsTab
              holdingsCount={holdings.length}
              filteredHoldings={filteredHoldings}
              closedHoldings={closedHoldings}
              separatedSections={separatedSections}
              groupFilter={groupFilter}
              onChangeGroupFilter={setGroupFilter}
              sortKey={sortKey}
              onChangeSortKey={setSortKey}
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

          {tab === "gold" && (
            <GoldDeskTab
              goldFx={goldFx}
              goldHoldings={goldHoldings}
              dispCur={dispCur}
              isRefreshing={isRefreshing}
              privacyMode={privacyMode}
              isRtl={isRtl}
              tr={tr}
              onRefresh={handleManualRefresh}
              onAddGold={() => openAddModal("holding")}
            />
          )}

          {tab === "watchlist" && (
            <WatchlistTab
              evaluatedWatchlist={evaluatedWatchlist}
              isRtl={isRtl}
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

          <p className="text-[11px] text-muted text-center pt-1">
            {tr(
              "Technical signals are computed locally from historical indicators (RSI, MACD, SMA, Bollinger, ATR) for personal decision support only, not financial advice.",
              "تُحسب الإشارات الفنية محلياً من المؤشرات التاريخية (RSI, MACD, SMA, Bollinger, ATR) للمساعدة الشخصية فقط ولا تُعد توصية استثمارية.",
            )}
          </p>
        </>
      )}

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
          "This removes all holdings and watchlist items from your Investment Profile. Your daily accounts and budgets will NOT be affected.",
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
