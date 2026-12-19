import { useState, useMemo, Suspense, lazy } from "react";
import {
  Calendar,
  Edit3,
  Check,
  RotateCcw,
  X,
  ChevronRight,
  EyeOff,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useDashboardInsights } from "../../hooks/useDashboardInsights";
import { InsightsStrip } from "./InsightsStrip";
import { RecentTransactions } from "./RecentTransactions";
import { UpcomingBillsWidget } from "./UpcomingBillsWidget";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Card } from "../ui/Card";
import { HeroStat, type HeroStatPoint } from "../ui/HeroStat";
import { Progress } from "../ui/Progress";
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
  const getLiveAssetPriceAndCandles = useInvestmentsStore(
    (s) => s.getLiveAssetPriceAndCandles,
  );
  const { t, tr, isRtl } = useT();
  const [confirmStartFresh, setConfirmStartFresh] = useState(false);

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
        delta =
          tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ??
          0;
      } else if (tx.type === "expense") {
        delta = -(
          tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ??
          0
        );
      } else if (tx.type === "transfer" && tx.toAccountId) {
        const outBase =
          tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ??
          0;
        const inBase =
          tryAmountInBase(
            tx.toAmount ?? tx.amount,
            accMap.get(tx.toAccountId),
            exchangeRates,
          ) ?? 0;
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
    monthlyBudgetTarget <= 0 &&
    currentDay <= 7 &&
    safeData.totalRemaining <= 0;
  const hasNoBaseYet =
    (safeData.monthlyBase <= 0 && safeData.monthToDateExpenses === 0) ||
    awaitingIncomeEarlyCycle;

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
      ? Math.min(
          100,
          Math.round((safeData.monthToDateExpenses / safeData.monthlyBase) * 100),
        )
      : 0;

  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [tempBudget, setTempBudget] = useState(
    monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "",
  );

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(tempBudget);
    if (!isNaN(val) && val >= 0) setMonthlyBudgetTarget(val);
    setIsEditingTarget(false);
  };

  const nwDelta30d = stats.netWorthChange30d;

  return (
    <div className="space-y-5">
      {/* Demo Data Banner */}
      {isDemoData && (
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{t("demo.title")}</p>
            <p className="text-xs text-muted mt-0.5">{t("demo.desc")}</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setConfirmStartFresh(true)}
              className="min-h-[44px] px-4 rounded-xl bg-accent hover:bg-accent/90 text-on-accent text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <RotateCcw size={14} />
              <span>{t("demo.startFresh")}</span>
            </button>
            <button
              type="button"
              onClick={dismissDemoMode}
              aria-label={t("demo.dismiss")}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-bg border border-border hover:border-accent/50 text-muted hover:text-ink flex items-center justify-center transition-colors"
            >
              <X size={15} />
            </button>
          </div>
        </Card>
      )}

      {/* Cycle Header */}
      <SectionTitle
        action={
          <span className="inline-flex items-center gap-1.5 text-xs text-muted ltr-nums">
            <Calendar size={13} className="text-accent" />
            <span>{cycle.cycleLabel}</span>
          </span>
        }
      >
        {tr("Overview", "نظرة عامة")}
      </SectionTitle>

      {/* ═══════════════════════════════════════════════════════════
          UNIFIED CASH & CYCLE SUMMARY CARD + SAFE-TO-SPEND CARD
          ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Unified Overview Card: Liquid Cash, Savings, Cycle Inflow, Outflow & Net */}
        <Card className="lg:col-span-8 flex flex-col justify-between gap-4">
          {/* Liquidity Row */}
          <div className="grid grid-cols-1 xs:grid-cols-2 gap-4 pb-3.5 border-b border-border">
            <div className="min-w-0 space-y-1">
              <span className="text-[13px] font-medium text-muted block">
                {tr("Liquid Cash", "السيولة النقدية")}
              </span>
              <MoneyValue
                amount={breakdown.liquidCash}
                currency="EGP"
                size="lg"
                privacyMode={privacyMode}
                className="font-bold text-ink"
              />
            </div>
            <div className="min-w-0 space-y-1 xs:border-s xs:border-border xs:ps-4">
              <span className="text-[13px] font-medium text-muted block">
                {tr("Savings", "الادخار")}
              </span>
              <MoneyValue
                amount={breakdown.hardAssets}
                currency="EGP"
                size="lg"
                privacyMode={privacyMode}
                className="font-bold text-ink"
              />
            </div>
          </div>

          {/* Cycle Cashflow Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="flex items-center justify-between sm:block min-w-0">
              <span className="text-xs font-medium text-muted block">
                {tr("Cycle Inflow", "دخل الدورة")}
              </span>
              <div className="sm:mt-1">
                <MoneyValue
                  amount={mtdIncome}
                  currency="EGP"
                  sign="+"
                  size="md"
                  privacyMode={privacyMode}
                  className="font-bold text-up"
                />
              </div>
            </div>

            <div className="flex items-center justify-between sm:block min-w-0 sm:border-s sm:border-border sm:ps-4">
              <span className="text-xs font-medium text-muted block">
                {tr("Cycle Outflow", "مصروفات الدورة")}
              </span>
              <div className="sm:mt-1">
                <MoneyValue
                  amount={mtdExpenses}
                  currency="EGP"
                  sign="-"
                  size="md"
                  privacyMode={privacyMode}
                  className="font-bold text-down"
                />
              </div>
            </div>

            <div className="flex items-center justify-between sm:block min-w-0 sm:border-s sm:border-border sm:ps-4">
              <span className="text-xs font-medium text-muted block">
                {tr("Cycle Net", "صافي الدورة")}
              </span>
              <div className="sm:mt-1">
                <MoneyValue
                  amount={mtdNet}
                  currency="EGP"
                  sign={mtdNet >= 0 ? "+" : "-"}
                  size="md"
                  privacyMode={privacyMode}
                  className={cn("font-bold", mtdNet >= 0 ? "text-up" : "text-down")}
                />
              </div>
            </div>
          </div>
        </Card>

        {/* Safe-to-Spend + 6px Progress (accent <=85%, down >85%) */}
        <Card className="lg:col-span-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-muted truncate">
              {tr("Safe-to-Spend", "الصرف اليومي الآمن")}
            </span>
            <button
              type="button"
              onClick={() => {
                setTempBudget(
                  monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "",
                );
                setIsEditingTarget(!isEditingTarget);
              }}
              aria-label={tr("Set spending target", "تحديد سقف الصرف الشهري")}
              className="min-h-[32px] min-w-[32px] rounded-lg bg-bg border border-border hover:border-accent/50 text-muted hover:text-ink flex items-center justify-center transition-colors flex-shrink-0"
            >
              <Edit3 size={13} />
            </button>
          </div>

          {isEditingTarget ? (
            <form onSubmit={handleSaveBudget} className="flex items-center gap-1.5">
              <input
                type="number"
                min="0"
                step="100"
                value={tempBudget}
                onChange={(e) => setTempBudget(e.target.value)}
                placeholder={tr("Target EGP", "السقف ج.م")}
                dir="ltr"
                className="flex-1 min-w-0 bg-bg border border-border rounded-lg px-2.5 min-h-[38px] text-xs text-ink placeholder-muted focus:outline-none focus:border-accent"
                autoFocus
              />
              <button
                type="submit"
                aria-label={t("common.save")}
                className="min-h-[38px] min-w-[38px] rounded-lg bg-accent text-on-accent flex items-center justify-center flex-shrink-0"
              >
                <Check size={14} />
              </button>
            </form>
          ) : (
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <MoneyValue
                amount={dailyAllowance}
                currency="EGP"
                size="lg"
                privacyMode={privacyMode}
                className="font-bold text-ink"
              />
              <span className="text-xs text-muted">{tr("/ day", "/ يوم")}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Progress value={spendPercent} />
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span
                className={cn(
                  "font-semibold ltr-nums",
                  spendPercent > 85 || status === "overpace"
                    ? "text-down"
                    : "text-muted",
                )}
              >
                {hasNoBaseYet
                  ? tr("Set target", "حدد السقف")
                  : `${spendPercent}% ${tr("used", "مُنفَق")}`}
              </span>
              <span className="ltr-nums">
                {remainingDays}
                {isRtl ? " يوم" : "d"} / {daysInMonth}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          MAIN DESKTOP SPLIT: Hero Chart 2/3 (col-span-8) + List 1/3 (col-span-4)
          ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 min-w-0 space-y-4">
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
                      className={cn(
                        "font-semibold",
                        netIou >= 0 ? "text-up" : "text-down",
                      )}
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

          {/* Optional Combined Wealth Card (Accounts + Investments & Gold) */}
          {showInvestmentsCard && (
            <Card className="space-y-4">
              <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-muted">
                    {tr("Total Combined Wealth", "صافي الثروة الكلية")}
                  </p>
                  <div className="mt-1">
                    <MoneyValue
                      amount={combinedTotalWealth}
                      currency="EGP"
                      size="hero"
                      privacyMode={privacyMode}
                      className="font-bold text-ink"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate("investments")}
                    className="min-h-[44px] px-4 rounded-xl bg-transparent hover:bg-accent/10 border border-accent text-accent text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <span>{tr("Portfolio", "المحفظة")}</span>
                    <ChevronRight size={14} className={cn(isRtl && "rotate-180")} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({ showInvestmentsOnDashboard: false })
                    }
                    title={tr(
                      "Hide from Dashboard (re-enable anytime in Settings)",
                      "إخفاء من الرئيسية (يمكن إعادته من الإعدادات)",
                    )}
                    aria-label={tr(
                      "Hide combined wealth card",
                      "إخفاء بطاقة الثروة الكلية",
                    )}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-bg border border-border hover:border-accent/50 text-muted hover:text-ink flex items-center justify-center transition-colors"
                  >
                    <EyeOff size={15} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-4 gap-3 pt-3.5 border-t border-border">
                <div className="min-w-0 space-y-1">
                  <span className="text-xs text-muted block">
                    {tr("Accounts", "الحسابات")}
                  </span>
                  <MoneyValue
                    amount={breakdown.totalNetWorth}
                    currency="EGP"
                    size="sm"
                    privacyMode={privacyMode}
                    className="font-bold text-ink"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <span className="text-xs text-muted block">
                    {tr("Stocks", "الأسهم")}
                  </span>
                  <MoneyValue
                    amount={portfolioSummary.stocksEgp}
                    currency="EGP"
                    size="sm"
                    privacyMode={privacyMode}
                    className="font-bold text-ink"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <span className="text-xs text-muted block">
                    {tr("Gold", "الذهب")}
                  </span>
                  <MoneyValue
                    amount={portfolioSummary.goldEgp}
                    currency="EGP"
                    size="sm"
                    privacyMode={privacyMode}
                    className="font-bold text-ink"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <span className="text-xs text-muted block">
                    {tr("Investments P/L", "ربح الاستثمارات")}
                  </span>
                  <div className="flex items-baseline flex-wrap gap-1.5">
                    <MoneyValue
                      amount={portfolioSummary.unrealizedEgp}
                      currency="EGP"
                      sign={portfolioSummary.unrealizedEgp >= 0 ? "+" : "-"}
                      size="sm"
                      privacyMode={privacyMode}
                      className={cn(
                        "font-bold",
                        portfolioSummary.unrealizedEgp >= 0
                          ? "text-up"
                          : "text-down",
                      )}
                    />
                    <span
                      className={cn(
                        "text-xs font-semibold ltr-nums",
                        portfolioSummary.unrealizedEgp >= 0
                          ? "text-up"
                          : "text-down",
                        privacyMode && "privacy-blur",
                      )}
                    >
                      ({portfolioPnlPct >= 0 ? "+" : ""}
                      {portfolioPnlPct.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Right 1/3 List: Recent Activity as separate ListRow cards with 8px gap */}
        <div className="lg:col-span-4 min-w-0">
          <RecentTransactions
            onViewAll={() => onNavigate("transactions")}
            limit={5}
          />
        </div>
      </div>

      {/* Actionable Insights Strip */}
      <InsightsStrip insights={insights} onNavigate={onNavigate} />

      {/* Bottom Row: Upcoming Commitments + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 min-w-0">
          <UpcomingBillsWidget onViewAll={() => onNavigate("commitments")} />
        </div>
        <div className="lg:col-span-5 min-w-0">
          <Suspense fallback={<Skeleton className="h-[280px] rounded-card" />}>
            <SpendingDonut />
          </Suspense>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmStartFresh}
        onClose={() => setConfirmStartFresh(false)}
        onConfirm={() => {
          startFresh();
          onNavigate("accounts");
        }}
        title={tr(
          "Clear Sample Data & Start Fresh?",
          "مسح البيانات التجريبية والبدء من جديد؟",
        )}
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
