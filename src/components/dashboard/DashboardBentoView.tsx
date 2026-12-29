import { useState, useMemo } from "react";
import { Calendar, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useDashboardInsights } from "../../hooks/useDashboardInsights";
import { DashboardKpiRibbon } from "./DashboardKpiRibbon";
import { DashboardAnalyticsHub } from "./DashboardAnalyticsHub";
import { DashboardActionFeed } from "./DashboardActionFeed";
import { DashboardCustomizeSheet } from "./DashboardCustomizeSheet";
import { resolveDashboardLayout } from "./dashboardLayoutUtils";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import type { HeroStatPoint } from "../ui/HeroStat";
import {
  getFinancialCycle,
  tryAccountBalanceInBase,
  tryAmountInBase,
  todayISO,
} from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type { Page } from "../layout/Sidebar";

interface Props {
  onNavigate: (page: Page) => void;
}

export function DashboardBentoView({ onNavigate }: Props) {
  const {
    accounts,
    transactions,
    getNetWorthBreakdown,
    getSafeToSpend,
    privacyMode,
    isDemoData,
    dismissDemoMode,
    startFresh,
    settings,
    updateSettings,
    exchangeRates,
    monthlyBudgetTarget,
    setMonthlyBudgetTarget,
  } = useStore(
    useShallow((s) => ({
      accounts: s.accounts,
      transactions: s.transactions,
      getNetWorthBreakdown: s.getNetWorthBreakdown,
      getSafeToSpend: s.getSafeToSpend,
      privacyMode: s.privacyMode,
      isDemoData: s.isDemoData,
      dismissDemoMode: s.dismissDemoMode,
      startFresh: s.startFresh,
      settings: s.settings,
      updateSettings: s.updateSettings,
      exchangeRates: s.exchangeRates,
      monthlyBudgetTarget: s.monthlyBudgetTarget,
      setMonthlyBudgetTarget: s.setMonthlyBudgetTarget,
    })),
  );
  const { invHoldings, invQuotes, invGoldFx, invPremiumPct, getLiveAssetPriceAndCandles } =
    useInvestmentsStore(
      useShallow((s) => ({
        invHoldings: s.holdings,
        invQuotes: s.quotes,
        invGoldFx: s.goldFx,
        invPremiumPct: s.profile.goldLocalPremiumPct,
        getLiveAssetPriceAndCandles: s.getLiveAssetPriceAndCandles,
      })),
    );
  const { t, tr } = useT();
  const [confirmStartFresh, setConfirmStartFresh] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);

  const { insights, stats } = useDashboardInsights();
  const breakdown = getNetWorthBreakdown();
  const safeData = getSafeToSpend();
  const { dailyAllowance, remainingDays, daysInMonth, currentDay, status } = safeData;

  const balanceSeries = useMemo<HeroStatPoint[]>(() => {
    if (transactions.length === 0) return [];
    const accMap = new Map(accounts.map((a) => [a.id, a]));
    const currentTotalBase = accounts.reduce(
      (sum, acc) => sum + (tryAccountBalanceInBase(acc, exchangeRates) ?? 0),
      0,
    );
    const dailyChange = new Map<string, number>();
    const dateSet = new Set<string>();

    for (const tx of transactions) {
      dateSet.add(tx.date);
      let delta = 0;
      if (tx.type === "income") {
        delta = tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ?? 0;
      } else if (tx.type === "expense") {
        delta = -(tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ?? 0);
      } else if (tx.type === "transfer" && tx.toAccountId) {
        const outBase = tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ?? 0;
        const inBase =
          tryAmountInBase(tx.toAmount ?? tx.amount, accMap.get(tx.toAccountId), exchangeRates) ?? 0;
        delta = inBase - outBase;
      }
      dailyChange.set(tx.date, (dailyChange.get(tx.date) ?? 0) + delta);
    }

    const todayStr = todayISO();
    const uniqueDates = Array.from(dateSet)
      .filter((d) => d <= todayStr)
      .sort();
    if (uniqueDates.length === 0) return [];

    let running = currentTotalBase;
    const history: HeroStatPoint[] = [];
    const lastTxDate = uniqueDates[uniqueDates.length - 1];
    if (lastTxDate !== todayStr) {
      history.unshift({ label: todayStr.slice(5), value: Math.round(running) });
    }
    for (let i = uniqueDates.length - 1; i >= 0; i--) {
      const d = uniqueDates[i];
      history.unshift({ label: d.slice(5), value: Math.round(running) });
      running -= dailyChange.get(d) ?? 0;
    }
    return history.slice(-14);
  }, [transactions, accounts, exchangeRates]);

  const portfolioSummary = useMemo(() => {
    if (invHoldings.length === 0) {
      return { totalEgp: 0, stocksEgp: 0, goldEgp: 0, unrealizedEgp: 0, costEgp: 0 };
    }
    const usdToEgp = invGoldFx?.usdEgp || exchangeRates.USD || 50;
    const toEgp = (amount: number, currency: string): number => {
      const c = currency.toUpperCase();
      if (c === "EGP") return amount;
      if (c === "USD") return amount * usdToEgp;
      const r = exchangeRates[c];
      return r && r > 0 ? amount * r : amount;
    };

    let stocksEgp = 0;
    let goldEgp = 0;
    let otherEgp = 0;
    let costEgp = 0;

    for (const h of invHoldings) {
      const isFixed = h.assetClass === "fixed_income";
      const live = getLiveAssetPriceAndCandles(h);
      const valNative = isFixed ? (h.fixedIncome?.principal ?? h.avgCost) : h.quantity * live.price;
      const cNative = isFixed ? (h.fixedIncome?.principal ?? h.avgCost) : h.quantity * h.avgCost;
      const valEgp = toEgp(valNative, h.currency);
      const cEgp = toEgp(cNative, h.currency);
      costEgp += cEgp;
      if (h.assetClass === "egx_stock" || h.assetClass === "global_stock") stocksEgp += valEgp;
      else if (h.assetClass === "gold") goldEgp += valEgp;
      else otherEgp += valEgp;
    }
    const totalEgp = stocksEgp + goldEgp + otherEgp;
    return { totalEgp, stocksEgp, goldEgp, costEgp, unrealizedEgp: totalEgp - costEgp };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    invHoldings,
    invQuotes,
    invGoldFx,
    invPremiumPct,
    exchangeRates,
    getLiveAssetPriceAndCandles,
  ]);

  const visibleSet = useMemo(
    () =>
      new Set(
        resolveDashboardLayout(settings.dashboardLayout)
          .filter((w) => w.visible)
          .map((w) => w.id),
      ),
    [settings.dashboardLayout],
  );

  const showInvestmentsCard =
    visibleSet.has("combined_wealth") &&
    settings.showInvestmentsOnDashboard !== false &&
    invHoldings.length > 0;
  const combinedTotalWealth = breakdown.totalNetWorth + portfolioSummary.totalEgp;
  const portfolioPnlPct =
    portfolioSummary.costEgp > 0
      ? (portfolioSummary.unrealizedEgp / portfolioSummary.costEgp) * 100
      : 0;

  const awaitingIncomeEarlyCycle =
    monthlyBudgetTarget <= 0 && currentDay <= 7 && safeData.totalRemaining <= 0;
  const hasNoBaseYet =
    (safeData.monthlyBase <= 0 && safeData.monthToDateExpenses === 0) || awaitingIncomeEarlyCycle;

  const cycle = useMemo(
    () => getFinancialCycle(new Date(), settings.monthStartsOnDay ?? 1),
    [settings.monthStartsOnDay],
  );

  const mtdIncome = stats.income;
  const mtdExpenses = stats.expenses;
  const mtdNet = mtdIncome - mtdExpenses;
  const netIou = breakdown.receivables - breakdown.payables;

  const spendPercent =
    safeData.monthlyBase > 0
      ? Math.min(100, Math.round((safeData.monthToDateExpenses / safeData.monthlyBase) * 100))
      : 0;

  const hasAnalytics =
    visibleSet.has("net_worth") ||
    visibleSet.has("forecast") ||
    visibleSet.has("commitments_donut");
  const hasFeed =
    visibleSet.has("recent_activity") ||
    visibleSet.has("commitments_donut") ||
    visibleSet.has("insights");

  return (
    <div className="space-y-4">
      {/* Compact Command Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <h2 className="text-sm font-bold text-ink tracking-tight truncate">
              {tr("Financial Command Center", "نظرة عامة تنفيذية")}
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface border border-border text-[11px] font-medium text-muted ltr-nums flex-shrink-0">
              <Calendar size={11} className="text-accent" />
              <span>{cycle.cycleLabel}</span>
            </span>

            {isDemoData && (
              <span className="hidden sm:inline-flex items-center gap-1.5 ps-2.5 pe-1 py-0.5 rounded-full bg-accent/10 border border-accent/25 text-[11px] text-ink font-medium">
                <span>{t("demo.title")}</span>
                <button
                  type="button"
                  onClick={() => setConfirmStartFresh(true)}
                  className="px-2 py-0.5 rounded-full bg-accent text-on-accent text-[10px] font-semibold inline-flex items-center gap-1 hover:bg-accent/90 transition-colors"
                >
                  <RotateCcw size={10} />
                  <span>{t("demo.startFresh")}</span>
                </button>
                <button
                  type="button"
                  onClick={dismissDemoMode}
                  aria-label={t("demo.dismiss")}
                  className="w-5 h-5 rounded-full hover:bg-card text-muted hover:text-ink flex items-center justify-center transition-colors"
                >
                  <X size={11} />
                </button>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowCustomize(true)}
            aria-label={t("dashboard.customizeTitle")}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-xl bg-surface border border-border hover:bg-card-elevated hover:border-border-strong text-xs font-semibold text-muted hover:text-ink transition-colors flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <SlidersHorizontal size={13} />
            <span className="hidden xs:inline">{t("common.customize")}</span>
          </button>
        </div>

        {isDemoData && (
          <div className="sm:hidden flex items-center justify-between gap-2 ps-3 pe-1.5 py-1 rounded-xl bg-accent/10 border border-accent/25 text-[11px] text-ink font-medium">
            <span className="truncate">{t("demo.title")}</span>
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={() => setConfirmStartFresh(true)}
                className="px-2 py-0.5 rounded-lg bg-accent text-on-accent text-[10px] font-semibold inline-flex items-center gap-1 hover:bg-accent/90 transition-colors"
              >
                <RotateCcw size={10} />
                <span>{t("demo.startFresh")}</span>
              </button>
              <button
                type="button"
                onClick={dismissDemoMode}
                aria-label={t("demo.dismiss")}
                className="w-6 h-6 rounded-lg hover:bg-card text-muted hover:text-ink flex items-center justify-center transition-colors"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Row 1: 4-Tile Executive KPI Strip */}
      <DashboardKpiRibbon
        showWealthTile={visibleSet.has("net_worth") || visibleSet.has("combined_wealth")}
        showOverviewTiles={visibleSet.has("overview")}
        showCombinedWealth={showInvestmentsCard}
        totalNetWorth={breakdown.totalNetWorth}
        combinedTotalWealth={combinedTotalWealth}
        portfolioTotalEgp={portfolioSummary.totalEgp}
        portfolioPnlPct={portfolioPnlPct}
        nwDelta30d={stats.netWorthChange30d}
        liquidCash={breakdown.liquidCash}
        hardAssets={breakdown.hardAssets}
        netIou={netIou}
        mtdIncome={mtdIncome}
        mtdExpenses={mtdExpenses}
        mtdNet={mtdNet}
        dailyAllowance={dailyAllowance}
        remainingDays={remainingDays}
        daysInMonth={daysInMonth}
        spendPercent={spendPercent}
        status={status}
        hasNoBaseYet={hasNoBaseYet}
        monthlyBudgetTarget={monthlyBudgetTarget}
        onSaveMonthlyBudgetTarget={setMonthlyBudgetTarget}
        onOpenPortfolio={() => onNavigate("investments")}
        onHideCombinedWealth={() => updateSettings({ showInvestmentsOnDashboard: false })}
        privacyMode={privacyMode}
      />

      {/* Row 2: Zero-Scroll Tabbed Workspace Grid */}
      {(hasAnalytics || hasFeed) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {hasAnalytics && (
            <div
              className={hasFeed ? "lg:col-span-7 xl:col-span-8 min-w-0" : "lg:col-span-12 min-w-0"}
            >
              <DashboardAnalyticsHub
                showNetWorth={visibleSet.has("net_worth")}
                showForecast={visibleSet.has("forecast")}
                showSpending={visibleSet.has("commitments_donut")}
                balanceSeries={balanceSeries}
                fixedUpcomingBills={safeData.fixedUpcomingBills}
                projectedSpend={stats.projectedSpend}
                showCombinedBreakdown={showInvestmentsCard}
                stocksEgp={portfolioSummary.stocksEgp}
                goldEgp={portfolioSummary.goldEgp}
                accountsNetWorth={breakdown.totalNetWorth}
                unrealizedEgp={portfolioSummary.unrealizedEgp}
                portfolioPnlPct={portfolioPnlPct}
                privacyMode={privacyMode}
                onOpenPortfolio={() => onNavigate("investments")}
              />
            </div>
          )}

          {hasFeed && (
            <div
              className={
                hasAnalytics ? "lg:col-span-5 xl:col-span-4 min-w-0" : "lg:col-span-12 min-w-0"
              }
            >
              <DashboardActionFeed
                showActivity={visibleSet.has("recent_activity")}
                showBills={visibleSet.has("commitments_donut")}
                showInsights={visibleSet.has("insights")}
                insights={insights}
                onNavigate={onNavigate}
              />
            </div>
          )}
        </div>
      )}

      <DashboardCustomizeSheet
        isOpen={showCustomize}
        onClose={() => setShowCustomize(false)}
        layout={settings.dashboardLayout}
        onChange={(next) => updateSettings({ dashboardLayout: next })}
      />

      <ConfirmDialog
        isOpen={confirmStartFresh}
        onClose={() => setConfirmStartFresh(false)}
        onConfirm={() => {
          startFresh();
          onNavigate("accounts");
        }}
        title={tr("Clear Sample Data & Start Fresh?", "مسح البيانات التجريبية والبدء من جديد؟")}
        message={tr(
          "This removes all sample accounts, transactions, bills, and IOUs so you can start tracking your real finances from scratch.",
          "سيؤدي هذا إلى إزالة الحسابات والمعاملات والفواتير والديون التجريبية لتبدأ بتسجيل أرقامك الحقيقية من الصفر.",
        )}
        confirmLabel={t("demo.startFresh")}
        variant="primary"
      />
    </div>
  );
}
