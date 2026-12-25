import { useState, useMemo, Suspense, lazy, type ReactNode } from "react";
import { Calendar, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useDashboardInsights } from "../../hooks/useDashboardInsights";
import { InsightsStrip } from "./InsightsStrip";
import { RecentTransactions } from "./RecentTransactions";
import { UpcomingBillsWidget } from "./UpcomingBillsWidget";
import { CombinedWealthCard } from "./CombinedWealthCard";
import { ForecastCard } from "./ForecastCard";
import { OverviewPaceRow } from "./OverviewPaceRow";
import { DashboardCustomizeSheet } from "./DashboardCustomizeSheet";
import { resolveDashboardLayout } from "./dashboardLayoutUtils";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { HeroStat, type HeroStatPoint } from "../ui/HeroStat";
import { SectionTitle } from "../ui/SectionTitle";
import { MoneyValue } from "../ui/MoneyValue";
import { Skeleton } from "../ui/Skeleton";

const SpendingDonut = lazy(() =>
  import("../charts/SpendingDonut").then((m) => ({
    default: m.SpendingDonut,
  })),
);
import {
  getFinancialCycle,
  tryAccountBalanceInBase,
  tryAmountInBase,
  todayISO,
  cn,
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
  const invHoldings = useInvestmentsStore((s) => s.holdings);
  const invQuotes = useInvestmentsStore((s) => s.quotes);
  const invGoldFx = useInvestmentsStore((s) => s.goldFx);
  const invProfile = useInvestmentsStore((s) => s.profile);
  const getLiveAssetPriceAndCandles = useInvestmentsStore((s) => s.getLiveAssetPriceAndCandles);
  const { t, tr } = useT();
  const [confirmStartFresh, setConfirmStartFresh] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);

  const { insights, stats } = useDashboardInsights();
  const breakdown = getNetWorthBreakdown();
  const safeData = getSafeToSpend();
  const { dailyAllowance, remainingDays, daysInMonth, currentDay, status } = safeData;

  // Compute balance trend series for the main HeroStat area chart (visual display only)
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
      return {
        totalEgp: 0,
        stocksEgp: 0,
        goldEgp: 0,
        otherEgp: 0,
        unrealizedEgp: 0,
        costEgp: 0,
      };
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
      const live = getLiveAssetPriceAndCandles(h);
      const valEgp = toEgp(h.quantity * live.price, h.currency);
      const cEgp = toEgp(h.quantity * h.avgCost, h.currency);
      costEgp += cEgp;
      if (h.assetClass === "egx_stock" || h.assetClass === "global_stock") {
        stocksEgp += valEgp;
      } else if (h.assetClass === "gold") {
        goldEgp += valEgp;
      } else {
        otherEgp += valEgp;
      }
    }
    const totalEgp = stocksEgp + goldEgp + otherEgp;
    return {
      totalEgp,
      stocksEgp,
      goldEgp,
      otherEgp,
      costEgp,
      unrealizedEgp: totalEgp - costEgp,
    };
  }, [
    invHoldings,
    invQuotes,
    invGoldFx,
    invProfile.goldLocalPremiumPct,
    exchangeRates,
    getLiveAssetPriceAndCandles,
  ]);

  const showInvestmentsCard =
    settings.showInvestmentsOnDashboard !== false && invHoldings.length > 0;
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

  const nwDelta30d = stats.netWorthChange30d;
  const visibleWidgets = useMemo(
    () => resolveDashboardLayout(settings.dashboardLayout).filter((w) => w.visible),
    [settings.dashboardLayout],
  );

  const heroStatNode = (
    <HeroStat
      label={tr("Total Net Worth", "صافي الثروة النقدية")}
      amount={breakdown.totalNetWorth}
      currency="EGP"
      changeAmount={nwDelta30d}
      changeLabel={tr("30d", "30 يوم")}
      data={balanceSeries}
      chartHeight={210}
      privacyMode={privacyMode}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span>{tr("Reserved for bills:", "محجوز للفواتير:")}</span>
            <MoneyValue
              amount={safeData.fixedUpcomingBills}
              currency="EGP"
              size="xs"
              privacyMode={privacyMode}
              className="font-semibold text-ink"
            />
          </span>
          {(breakdown.receivables > 0 || breakdown.payables > 0) && (
            <span className="inline-flex items-center gap-1.5">
              <span>{tr("Net IOU:", "صافي الديون:")}</span>
              <MoneyValue
                amount={netIou}
                currency="EGP"
                sign={netIou >= 0 ? "+" : "-"}
                size="xs"
                privacyMode={privacyMode}
                className={cn("font-semibold", netIou >= 0 ? "text-up" : "text-down")}
              />
            </span>
          )}
          {stats.projectedSpend > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span>{tr("Projected spend:", "الصرف المتوقع:")}</span>
              <MoneyValue
                amount={Math.round(stats.projectedSpend)}
                currency="EGP"
                decimals={0}
                size="xs"
                privacyMode={privacyMode}
                className="font-semibold text-ink"
              />
            </span>
          )}
        </div>
      }
    />
  );

  const combinedWealthNode = showInvestmentsCard ? (
    <CombinedWealthCard
      combinedTotalWealth={combinedTotalWealth}
      accountsNetWorth={breakdown.totalNetWorth}
      stocksEgp={portfolioSummary.stocksEgp}
      goldEgp={portfolioSummary.goldEgp}
      unrealizedEgp={portfolioSummary.unrealizedEgp}
      portfolioPnlPct={portfolioPnlPct}
      privacyMode={privacyMode}
      onOpenPortfolio={() => onNavigate("investments")}
      onHide={() => updateSettings({ showInvestmentsOnDashboard: false })}
    />
  ) : null;

  const renderedSections: ReactNode[] = [];
  for (let i = 0; i < visibleWidgets.length; i++) {
    const cur = visibleWidgets[i].id;
    const next = visibleWidgets[i + 1]?.id;

    if (
      (cur === "net_worth" && next === "recent_activity") ||
      (cur === "recent_activity" && next === "net_worth")
    ) {
      const nwFirst = cur === "net_worth";
      renderedSections.push(
        <div key="pair-nw-activity" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className={cn("min-w-0 space-y-4", nwFirst ? "lg:col-span-8" : "lg:col-span-4")}>
            {nwFirst ? (
              heroStatNode
            ) : (
              <RecentTransactions onViewAll={() => onNavigate("transactions")} limit={5} />
            )}
          </div>
          <div className={cn("min-w-0", nwFirst ? "lg:col-span-4" : "lg:col-span-8")}>
            {nwFirst ? (
              <RecentTransactions onViewAll={() => onNavigate("transactions")} limit={5} />
            ) : (
              heroStatNode
            )}
          </div>
        </div>,
      );
      i++;
      continue;
    }

    switch (cur) {
      case "overview":
        renderedSections.push(
          <OverviewPaceRow
            key="overview"
            liquidCash={breakdown.liquidCash}
            hardAssets={breakdown.hardAssets}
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
            privacyMode={privacyMode}
          />,
        );
        break;
      case "net_worth":
        renderedSections.push(<div key="net_worth">{heroStatNode}</div>);
        break;
      case "recent_activity":
        renderedSections.push(
          <RecentTransactions
            key="recent_activity"
            onViewAll={() => onNavigate("transactions")}
            limit={5}
          />,
        );
        break;
      case "combined_wealth":
        if (combinedWealthNode) {
          renderedSections.push(<div key="combined_wealth">{combinedWealthNode}</div>);
        }
        break;
      case "forecast":
        renderedSections.push(<ForecastCard key="forecast" />);
        break;
      case "insights":
        renderedSections.push(
          <InsightsStrip key="insights" insights={insights} onNavigate={onNavigate} />,
        );
        break;
      case "commitments_donut":
        renderedSections.push(
          <div
            key="commitments_donut"
            className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
          >
            <div className="lg:col-span-7 min-w-0">
              <UpcomingBillsWidget onViewAll={() => onNavigate("commitments")} />
            </div>
            <div className="lg:col-span-5 min-w-0">
              <Suspense fallback={<Skeleton className="h-[280px] rounded-card" />}>
                <SpendingDonut />
              </Suspense>
            </div>
          </div>,
        );
        break;
    }
  }

  return (
    <div className="space-y-5">
      {/* Compact Demo Data Banner */}
      {isDemoData && (
        <div className="flex items-center justify-between gap-2 rounded-card bg-card border border-border px-3.5 py-2">
          <p className="text-xs font-medium text-muted truncate min-w-0">
            <span className="text-ink font-semibold">{t("demo.title")}</span>
            <span className="hidden sm:inline"> · {t("demo.desc")}</span>
          </p>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => setConfirmStartFresh(true)}
              className="min-h-[34px] px-3 rounded-xl bg-accent hover:opacity-90 text-on-accent text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity whitespace-nowrap"
            >
              <RotateCcw size={13} />
              <span>{t("demo.startFresh")}</span>
            </button>
            <button
              type="button"
              onClick={dismissDemoMode}
              aria-label={t("demo.dismiss")}
              className="min-h-[34px] min-w-[34px] rounded-xl bg-bg border border-border hover:border-accent/50 text-muted hover:text-ink flex items-center justify-center transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Cycle Header */}
      <SectionTitle
        action={
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted ltr-nums">
              <Calendar size={13} className="text-accent" />
              <span>{cycle.cycleLabel}</span>
            </span>
            <button
              type="button"
              onClick={() => setShowCustomize(true)}
              aria-label={t("dashboard.customizeTitle")}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded-lg bg-card border border-border hover:border-accent/50 text-[11px] font-semibold text-muted hover:text-ink transition-colors"
            >
              <SlidersHorizontal size={12} />
              <span className="hidden xs:inline">{t("common.customize")}</span>
            </button>
          </div>
        }
      >
        {tr("Overview", "نظرة عامة")}
      </SectionTitle>

      {renderedSections}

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
