import { useState, useMemo } from "react";
import {
  Wallet,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Calendar,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Coins,
  ArrowUpRight,
  ArrowDownLeft,
  Edit3,
  Check,
  Sun,
  Moon,
  Sunrise,
  RotateCcw,
  X,
  Briefcase,
  ChevronRight,
  EyeOff,
} from "lucide-react";
import { useStore } from "../../store/useStore";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useDashboardInsights } from "../../hooks/useDashboardInsights";
import { InsightsStrip } from "./InsightsStrip";
import { SpendingDonut } from "../charts/SpendingDonut";
import { RecentTransactions } from "./RecentTransactions";
import { UpcomingBillsWidget } from "./UpcomingBillsWidget";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { MoneyValue } from "../ui/MoneyValue";
import { getFinancialCycle, cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type { Page } from "../layout/Sidebar";

interface Props {
  onNavigate: (page: Page) => void;
}

// ── Greeting helper ──────────────────────────────────────────────

function getGreeting(isRtl: boolean): { text: string; icon: React.ReactNode } {
  const h = new Date().getHours();
  if (h < 12)
    return {
      text: isRtl ? "صباح الخير" : "Good Morning",
      icon: <Sunrise size={16} className="text-amber-400" />,
    };
  if (h < 17)
    return {
      text: isRtl ? "طاب مساؤك" : "Good Afternoon",
      icon: <Sun size={16} className="text-orange-400" />,
    };
  return {
    text: isRtl ? "مساء الخير" : "Good Evening",
    icon: <Moon size={16} className="text-indigo-400" />,
  };
}

// ── Safe-to-Spend status config ──────────────────────────────────

const SAFE_STATUS = {
  safe: {
    labelEn: "On Track",
    labelAr: "على المسار",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    icon: <ShieldCheck size={13} className="text-emerald-400" />,
    ringColor: "#10b981",
  },
  caution: {
    labelEn: "Tight",
    labelAr: "ميزانية ضيقة",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    icon: <AlertTriangle size={13} className="text-amber-400" />,
    ringColor: "#f59e0b",
  },
  overpace: {
    labelEn: "Over Pace",
    labelAr: "تجاوز المعدل",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    icon: <AlertCircle size={13} className="text-rose-400" />,
    ringColor: "#ef4444",
  },
} as const;

// ── Progress Ring Component ──────────────────────────────────────

function ProgressRing({
  percent,
  size = 100,
  stroke = 6,
  color = "#3b82f6",
  bgColor = "rgba(255,255,255,0.08)",
  children,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  bgColor?: string;
  children?: React.ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const p = Math.min(100, Math.max(0, percent));
  const offset = circumference - (p / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={bgColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

// ── Main Dashboard Component ─────────────────────────────────────

export function DashboardBentoView({ onNavigate }: Props) {
  const {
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
  } = useStore();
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

  const portfolioSummary = useMemo(() => {
    if (invHoldings.length === 0) {
      return { totalEgp: 0, stocksEgp: 0, goldEgp: 0, otherEgp: 0, unrealizedEgp: 0, costEgp: 0 };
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

  const greeting = getGreeting(isRtl);
  const awaitingIncomeEarlyCycle =
    monthlyBudgetTarget <= 0 &&
    currentDay <= 7 &&
    safeData.totalRemaining <= 0;
  const hasNoBaseYet =
    (safeData.monthlyBase <= 0 && safeData.monthToDateExpenses === 0) ||
    awaitingIncomeEarlyCycle;
  const baseStatus = SAFE_STATUS[status];
  const safeStatusConfig = hasNoBaseYet
    ? {
        label: awaitingIncomeEarlyCycle
          ? tr("Awaiting Income", "بانتظار الدخل")
          : tr("Set Target", "حدد سقف الصرف"),
        badgeClass: "bg-blue-500/15 text-blue-300 border-blue-500/30",
        icon: <Sparkles size={13} className="text-blue-400" />,
        ringColor: "#3b82f6",
      }
    : {
        label: isRtl ? baseStatus.labelAr : baseStatus.labelEn,
        badgeClass: baseStatus.badgeClass,
        icon: baseStatus.icon,
        ringColor: baseStatus.ringColor,
      };

  const cycle = useMemo(
    () => getFinancialCycle(new Date(), settings.monthStartsOnDay ?? 1),
    [settings.monthStartsOnDay],
  );

  // Month-to-date cashflow (converted to base currency & matching insights)
  const mtdIncome = stats.income;
  const mtdExpenses = stats.expenses;
  const mtdNet = mtdIncome - mtdExpenses;
  const netIou = breakdown.receivables - breakdown.payables;

  // Budget progress percent
  const monthDayPercent = Math.min(100, Math.round((currentDay / daysInMonth) * 100));
  const spendPercent = safeData.monthlyBase > 0
    ? Math.min(100, Math.round((safeData.monthToDateExpenses / safeData.monthlyBase) * 100))
    : 0;

  // Inline budget target editor
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [tempBudget, setTempBudget] = useState(monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "");

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(tempBudget);
    if (!isNaN(val) && val >= 0) setMonthlyBudgetTarget(val);
    setIsEditingTarget(false);
  };

  // Net worth 30-day delta
  const nwDelta30d = stats.netWorthChange30d;
  const nwDeltaPositive = nwDelta30d >= 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ═══════════════════════════════════════════════════════════
          DEMO DATA ONBOARDING BANNER
          ═══════════════════════════════════════════════════════════ */}
      {isDemoData && (
        <div className="rounded-2xl bg-gradient-to-r from-blue-500/12 via-indigo-500/10 to-sky-500/10 border border-blue-500/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center flex-shrink-0">
              <Sparkles size={15} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">{t("demo.title")}</p>
              <p className="text-[11px] text-white/55 leading-snug">
                {t("demo.desc")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setConfirmStartFresh(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap"
            >
              <RotateCcw size={13} />
              <span>{t("demo.startFresh")}</span>
            </button>
            <button
              type="button"
              onClick={dismissDemoMode}
              aria-label={t("demo.dismiss")}
              className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/60 hover:text-white flex items-center justify-center transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          GREETING ROW
          ═══════════════════════════════════════════════════════════ */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {greeting.icon}
          <h2 className="text-base sm:text-xl font-bold text-white tracking-tight truncate">
            {greeting.text}
          </h2>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-white/50 flex-shrink-0 whitespace-nowrap">
          <Calendar size={13} className="text-blue-400 flex-shrink-0" />
          <span className="font-mono ltr-nums">{cycle.cycleLabel}</span>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          HERO ROW: Net Worth + Cashflow · Safe-to-Spend
          ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">

        {/* ─── Card 1: Net Worth + Cycle Cashflow ─── */}
        <div className="lg:col-span-6 glass-card p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between gap-4 border-blue-500/20 bg-gradient-to-br from-[#121927] via-[#10151F] to-[#0D111A]">
          <div className="absolute -top-20 -end-20 w-56 h-56 rounded-full bg-blue-500/[0.07] blur-3xl pointer-events-none" />

          {/* Header */}
          <div className="flex items-center justify-between gap-2 flex-wrap relative z-10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/25 flex items-center justify-center flex-shrink-0">
                <Wallet size={15} />
              </div>
              <span className="text-xs font-semibold text-white/65">
                {tr("Total Net Worth", "صافي الثروة النقدية")}
              </span>
            </div>
            <span
              className={cn(
                "inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap",
                nwDeltaPositive ? "text-emerald-400" : "text-rose-400",
              )}
              title={tr("30-day change", "التغير خلال 30 يوماً")}
            >
              {nwDeltaPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
              <MoneyValue
                amount={nwDelta30d}
                currency="EGP"
                showPlus
                size="xs"
                privacyMode={privacyMode}
              />
            </span>
          </div>

          {/* Hero Figure + Unboxed Metadata Breakdown */}
          <div className="relative z-10 min-w-0 space-y-2.5">
            <div className="min-w-0">
              <MoneyValue
                amount={breakdown.totalNetWorth}
                currency="EGP"
                size="hero"
                privacyMode={privacyMode}
                className="font-extrabold text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-white/55">
              <span className="inline-flex items-center gap-1.5">
                <Coins size={12} className="text-blue-400 flex-shrink-0" />
                <span>{tr("Cash", "السيولة")}</span>
                <MoneyValue
                  amount={breakdown.liquidCash}
                  currency="EGP"
                  size="xs"
                  privacyMode={privacyMode}
                  className="font-semibold text-white/90"
                />
              </span>

              {breakdown.hardAssets !== 0 && (
                <>
                  <span className="text-white/20" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span>{tr("Savings", "الادخار")}</span>
                    <MoneyValue
                      amount={breakdown.hardAssets}
                      currency="EGP"
                      size="xs"
                      privacyMode={privacyMode}
                      className="font-semibold text-emerald-300"
                    />
                  </span>
                </>
              )}

              {(breakdown.receivables > 0 || breakdown.payables > 0) && (
                <>
                  <span className="text-white/20" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span>{tr("Net IOU", "صافي الديون")}</span>
                    <MoneyValue
                      amount={netIou}
                      currency="EGP"
                      showPlus
                      size="xs"
                      privacyMode={privacyMode}
                      className="font-semibold text-sky-300"
                    />
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Built-in Cycle Cashflow Strip — stacks cleanly on mobile so long numbers never wrap */}
          <div className="pt-3.5 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 relative z-10">
            <div className="flex items-center justify-between sm:block min-w-0">
              <span className="text-[11px] text-white/45 inline-flex items-center gap-1">
                <ArrowDownLeft size={12} className="text-emerald-400 flex-shrink-0" />
                <span>{tr("Inflow", "الدخل")}</span>
              </span>
              <div className="sm:mt-1">
                <MoneyValue
                  amount={mtdIncome}
                  currency="EGP"
                  sign="+"
                  size="xs"
                  privacyMode={privacyMode}
                  className="font-bold text-emerald-400"
                />
              </div>
            </div>
            <div className="flex items-center justify-between sm:block min-w-0">
              <span className="text-[11px] text-white/45 inline-flex items-center gap-1">
                <ArrowUpRight size={12} className="text-rose-400 flex-shrink-0" />
                <span>{tr("Outflow", "المصروفات")}</span>
              </span>
              <div className="sm:mt-1">
                <MoneyValue
                  amount={mtdExpenses}
                  currency="EGP"
                  sign="-"
                  size="xs"
                  privacyMode={privacyMode}
                  className="font-bold text-rose-400"
                />
              </div>
            </div>
            <div className="flex items-center justify-between sm:block sm:text-end min-w-0">
              <span className="text-[11px] text-white/45 block">{tr("Cycle Net", "صافي الدورة")}</span>
              <div className="sm:mt-1">
                <MoneyValue
                  amount={mtdNet}
                  currency="EGP"
                  showPlus
                  size="xs"
                  privacyMode={privacyMode}
                  className={cn("font-bold", mtdNet >= 0 ? "text-white" : "text-rose-400")}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ─── Card 2: Safe-to-Spend ─── */}
        <div className="lg:col-span-6 glass-card p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between gap-4">
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-500/12 text-blue-400 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
                <Sparkles size={15} />
              </div>
              <span className="text-xs font-semibold text-white/65">
                {tr("Safe-to-Spend", "الصرف اليومي الآمن")}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap",
                  hasNoBaseYet
                    ? "text-blue-300"
                    : status === "safe"
                      ? "text-emerald-400"
                      : status === "caution"
                        ? "text-amber-400"
                        : "text-rose-400",
                )}
              >
                {safeStatusConfig.icon}
                {safeStatusConfig.label}
              </span>
              <button
                type="button"
                onClick={() => {
                  setTempBudget(monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "");
                  setIsEditingTarget(!isEditingTarget);
                }}
                className="min-h-[34px] min-w-[34px] rounded-lg bg-white/[0.045] hover:bg-white/[0.09] border border-white/[0.07] text-white/50 hover:text-white flex items-center justify-center transition-colors"
                title={tr("Set spending target", "تحديد سقف الصرف الشهري")}
              >
                <Edit3 size={13} />
              </button>
            </div>
          </div>

          {/* Inline target editor */}
          {isEditingTarget && (
            <form
              onSubmit={handleSaveBudget}
              className="p-2.5 rounded-xl bg-[#0C1018] border border-white/[0.08] flex items-center gap-2 animate-fade-in"
            >
              <span className="text-xs text-white/55 font-medium whitespace-nowrap">
                {tr("Target (EGP):", "السقف (ج.م):")}
              </span>
              <input
                type="number"
                min="0"
                step="100"
                value={tempBudget}
                onChange={(e) => setTempBudget(e.target.value)}
                placeholder={tr("0 = auto", "0 = تلقائي")}
                dir="ltr"
                className="flex-1 bg-[#10151F] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/25 focus:outline-none focus:ring-1 focus:ring-blue-500 min-w-0"
                autoFocus
              />
              <button type="submit" className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap">
                <Check size={12} /> {t("common.save")}
              </button>
            </form>
          )}

          {/* Ring + Daily Allowance */}
          <div className="flex items-center gap-4 sm:gap-5">
            <ProgressRing
              percent={spendPercent}
              size={84}
              stroke={6}
              color={safeStatusConfig.ringColor}
            >
              <div className="text-center">
                <span className="text-[10px] text-white/45 block">{tr("spent", "مُنفَق")}</span>
                <span className="text-sm font-bold font-mono text-white ltr-nums">{spendPercent}%</span>
              </div>
            </ProgressRing>
            <div className="flex-1 min-w-0 space-y-1">
              <span className="text-xs text-white/45 block">
                {tr("Daily Allowance", "المتاح يومياً")}
              </span>
              <div className="flex items-baseline flex-wrap gap-1.5">
                <MoneyValue
                  amount={dailyAllowance}
                  currency="EGP"
                  size="xl"
                  privacyMode={privacyMode}
                  className="font-extrabold text-white"
                />
                <span className="text-xs font-medium text-white/40">
                  {tr("/ day", "/ يوم")}
                </span>
              </div>
              {hasNoBaseYet ? (
                <button
                  type="button"
                  onClick={() => {
                    setTempBudget(monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "");
                    setIsEditingTarget(true);
                  }}
                  className="text-xs text-blue-400 hover:text-blue-300 text-start transition-colors"
                >
                  {tr(
                    "Log monthly income or set a monthly ceiling →",
                    "سجّل دخلك الشهري أو حدّد سقف صرف شهري ←",
                  )}
                </button>
              ) : stats.projectedSpend > 0 ? (
                <p className="text-xs text-white/45 flex items-center flex-wrap gap-1">
                  <span>{tr("Projected cycle:", "المتوقع للدورة:")}</span>
                  <MoneyValue
                    amount={Math.round(stats.projectedSpend)}
                    currency="EGP"
                    decimals={0}
                    size="xs"
                    privacyMode={privacyMode}
                    className="text-white/70 font-semibold"
                  />
                </p>
              ) : (
                <p className="text-xs text-white/45">
                  {tr(
                    "Log income or set a monthly ceiling to calculate daily pace.",
                    "سجّل دخلك أو حدّد سقف الصرف لحساب المعدل اليومي.",
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Cycle Progress */}
          <div className="pt-3.5 border-t border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
              <span className="text-white/45">
                {safeData.fixedUpcomingBills > 0 ? (
                  <span className="inline-flex items-center gap-1.5 flex-wrap">
                    <MoneyValue
                      amount={safeData.fixedUpcomingBills}
                      currency="EGP"
                      size="xs"
                      privacyMode={privacyMode}
                      className="text-white/75 font-semibold"
                    />
                    <span>{tr("reserved for upcoming bills", "محجوز للفواتير القادمة")}</span>
                  </span>
                ) : (
                  safeData.cycleLabel || tr("Cycle", "الدورة")
                )}
              </span>
              <span className="text-white/60 text-xs">
                <strong className="text-white font-mono ltr-nums">{remainingDays}{isRtl ? " يوم" : "d"}</strong>{" "}
                {tr(`left of ${daysInMonth}`, `متبقٍ من ${daysInMonth}`)}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all duration-500"
                style={{ width: `${monthDayPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          OPTIONAL TOTAL COMBINED WEALTH (Accounts + Investments & Gold)
          ═══════════════════════════════════════════════════════════ */}
      {showInvestmentsCard && (
        <div className="glass-card p-5 sm:p-6 flex flex-col gap-4 transition-colors hover:border-white/[0.12]">
          <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-400 border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                <Briefcase size={16} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/55">
                  {tr("Total Combined Wealth", "صافي الثروة الكلية")}
                </p>
                <div className="mt-1">
                  <MoneyValue
                    amount={combinedTotalWealth}
                    currency="EGP"
                    size="xl"
                    privacyMode={privacyMode}
                    className="font-extrabold text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate("investments")}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.075] text-white/85 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <span>{t("nav.investments")}</span>
                <ChevronRight size={14} className={cn(isRtl && "rotate-180")} />
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ showInvestmentsOnDashboard: false })}
                title={tr("Hide from Dashboard (re-enable anytime in Settings)", "إخفاء من الرئيسية (يمكن إعادته من الإعدادات)")}
                aria-label={tr("Hide combined wealth card", "إخفاء بطاقة الثروة الكلية")}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-white/45 hover:text-white/85 flex items-center justify-center transition-colors"
              >
                <EyeOff size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-4 border-t border-white/[0.06]">
            <div className="min-w-0 space-y-1">
              <span className="text-[11px] text-white/45 block">{tr("Accounts & Cash", "الحسابات والكاش")}</span>
              <MoneyValue
                amount={breakdown.totalNetWorth}
                currency="EGP"
                size="sm"
                privacyMode={privacyMode}
                className="font-bold text-white"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <span className="text-[11px] text-blue-300/80 block">{tr("Stocks", "الأسهم")}</span>
              <MoneyValue
                amount={portfolioSummary.stocksEgp}
                currency="EGP"
                size="sm"
                privacyMode={privacyMode}
                className="font-bold text-blue-300"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <span className="text-[11px] text-amber-300/80 block">{tr("Gold", "الذهب")}</span>
              <MoneyValue
                amount={portfolioSummary.goldEgp}
                currency="EGP"
                size="sm"
                privacyMode={privacyMode}
                className="font-bold text-amber-300"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <span className="text-[11px] text-white/45 block">
                {portfolioSummary.otherEgp > 0
                  ? tr("Portfolio P/L (+CDs)", "ربح المحفظة (+الشهادات)")
                  : tr("Investments P/L", "ربح الاستثمارات")}
              </span>
              <div className="flex items-baseline flex-wrap gap-1.5">
                <MoneyValue
                  amount={portfolioSummary.unrealizedEgp}
                  currency="EGP"
                  showPlus
                  size="sm"
                  privacyMode={privacyMode}
                  className={cn(
                    "font-bold",
                    portfolioSummary.unrealizedEgp >= 0 ? "text-emerald-400" : "text-rose-400",
                  )}
                />
                <span
                  className={cn(
                    "text-[11px] font-mono font-semibold ltr-nums",
                    portfolioSummary.unrealizedEgp >= 0 ? "text-emerald-400/80" : "text-rose-400/80",
                    privacyMode && "privacy-blur",
                  )}
                >
                  ({portfolioPnlPct >= 0 ? "+" : ""}{portfolioPnlPct.toFixed(1)}%)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          ACTIONABLE ALERTS (Only rendered when present)
          ═══════════════════════════════════════════════════════════ */}
      <InsightsStrip insights={insights} onNavigate={onNavigate} />

      {/* ═══════════════════════════════════════════════════════════
          RECENT ACTIVITY + CATEGORY BREAKDOWN
          ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:auto-rows-[300px]">
        <div className="lg:col-span-7 min-h-[270px]">
          <RecentTransactions onViewAll={() => onNavigate("transactions")} />
        </div>
        <div className="lg:col-span-5 min-h-[270px]">
          <SpendingDonut />
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          UPCOMING BILLS & INSTALLMENTS
          ═══════════════════════════════════════════════════════════ */}
      <UpcomingBillsWidget onViewAll={() => onNavigate("commitments")} />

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
