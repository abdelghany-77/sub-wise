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
import { formatCurrency, getFinancialCycle, cn } from "../../lib/utils";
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
          <h2 className="text-base sm:text-lg font-bold text-white tracking-tight truncate">
            {greeting.text}
          </h2>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-[11px] font-mono text-white/65 whitespace-nowrap">
            <Calendar size={11} className="inline me-1 text-blue-400" />
            <span className="ltr-nums">{cycle.cycleLabel}</span>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          HERO ROW: Net Worth + Cashflow · Safe-to-Spend
          ═══════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

        {/* ─── Card 1: Net Worth + Cycle Cashflow ─── */}
        <div className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-[#12192B]/95 via-[#0D121F]/95 to-[#0A0E17]/95 border border-blue-500/25 p-4 sm:p-5 shadow-xl relative overflow-hidden flex flex-col justify-between gap-3">
          <div className="absolute -top-16 -right-16 w-52 h-52 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

          {/* Header */}
          <div className="flex items-center justify-between gap-2 flex-wrap relative z-10">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center flex-shrink-0">
                <Wallet size={16} />
              </div>
              <span className="text-[11px] font-semibold text-blue-300/90 tracking-wider uppercase">
                {tr("Total Net Worth", "صافي الثروة النقدية")}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border font-mono ltr-nums whitespace-nowrap",
                  nwDeltaPositive
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/25"
                    : "bg-rose-500/15 text-rose-300 border-rose-500/25",
                  privacyMode && "privacy-blur",
                )}
                title={tr("30-day change", "التغير خلال 30 يوماً")}
              >
                {nwDeltaPositive ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                {nwDeltaPositive ? "+" : "-"}
                {formatCurrency(nwDelta30d, "EGP")}
              </span>
            </div>
          </div>

          {/* Big Number + pills */}
          <div className="relative z-10 min-w-0">
            <p
              className={cn(
                "text-2xl sm:text-[32px] font-black font-mono tracking-tight tabular-nums text-white drop-shadow-md leading-tight ltr-nums break-words",
                privacyMode && "privacy-blur",
              )}
            >
              {breakdown.totalNetWorth < 0 ? "-" : ""}
              {formatCurrency(breakdown.totalNetWorth, "EGP")}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "px-2 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[11px] text-blue-300 inline-flex items-center gap-1",
                  privacyMode && "privacy-blur",
                )}
              >
                <Coins size={11} className="text-blue-400 flex-shrink-0" />
                <span>{tr("Cash", "السيولة")}</span>
                <span className="font-mono font-semibold ltr-nums">
                  {breakdown.liquidCash < 0 ? "-" : ""}
                  {formatCurrency(breakdown.liquidCash, "EGP")}
                </span>
              </span>
              {breakdown.hardAssets !== 0 && (
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300 inline-flex items-center gap-1",
                    privacyMode && "privacy-blur",
                  )}
                >
                  <span>{tr("Savings", "الادخار")}</span>
                  <span className="font-mono font-semibold ltr-nums">
                    {breakdown.hardAssets < 0 ? "-" : ""}
                    {formatCurrency(breakdown.hardAssets, "EGP")}
                  </span>
                </span>
              )}
              {(breakdown.receivables > 0 || breakdown.payables > 0) && (
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-[11px] text-purple-300 inline-flex items-center gap-1",
                    privacyMode && "privacy-blur",
                  )}
                >
                  <span>{tr("Net IOU", "صافي الديون")}</span>
                  <span className="font-mono font-semibold ltr-nums">
                    {netIou >= 0 ? "+" : "-"}
                    {formatCurrency(netIou, "EGP")}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Built-in Cycle Cashflow Strip */}
          <div className="pt-3 border-t border-white/[0.06] grid grid-cols-3 gap-2 relative z-10">
            <div className="min-w-0">
              <span className="text-[10px] text-white/45 flex items-center gap-1">
                <ArrowDownLeft size={11} className="text-emerald-400 flex-shrink-0" />
                <span>{tr("Inflow", "الدخل")}</span>
              </span>
              <p className={cn("text-[11px] sm:text-xs font-mono font-bold text-emerald-400 ltr-nums break-words mt-0.5", privacyMode && "privacy-blur")}>
                +{formatCurrency(mtdIncome, "EGP")}
              </p>
            </div>
            <div className="min-w-0">
              <span className="text-[10px] text-white/45 flex items-center gap-1">
                <ArrowUpRight size={11} className="text-rose-400 flex-shrink-0" />
                <span>{tr("Outflow", "المصروفات")}</span>
              </span>
              <p className={cn("text-[11px] sm:text-xs font-mono font-bold text-rose-400 ltr-nums break-words mt-0.5", privacyMode && "privacy-blur")}>
                -{formatCurrency(mtdExpenses, "EGP")}
              </p>
            </div>
            <div className="min-w-0 text-end">
              <span className="text-[10px] text-white/45 block">{tr("Cycle Net", "صافي الدورة")}</span>
              <p
                className={cn(
                  "text-[11px] sm:text-xs font-mono font-bold ltr-nums break-words mt-0.5",
                  mtdNet >= 0 ? "text-white" : "text-rose-400",
                  privacyMode && "privacy-blur",
                )}
              >
                {mtdNet >= 0 ? "+" : "-"}
                {formatCurrency(mtdNet, "EGP")}
              </p>
            </div>
          </div>
        </div>

        {/* ─── Card 2: Safe-to-Spend ─── */}
        <div className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-[#131A26]/95 to-[#0E131E]/95 border border-white/[0.08] p-4 sm:p-5 shadow-xl relative overflow-hidden flex flex-col justify-between gap-3">
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center flex-shrink-0">
                <Sparkles size={16} />
              </div>
              <span className="text-[11px] font-semibold text-white/80 tracking-wider uppercase">
                {tr("Safe-to-Spend", "الصرف اليومي الآمن")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div
                className={cn(
                  "flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap",
                  safeStatusConfig.badgeClass,
                )}
              >
                {safeStatusConfig.icon}
                {safeStatusConfig.label}
              </div>
              <button
                type="button"
                onClick={() => {
                  setTempBudget(monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "");
                  setIsEditingTarget(!isEditingTarget);
                }}
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-white/40 hover:text-white transition-colors"
                title={tr("Set spending target", "تحديد سقف الصرف الشهري")}
              >
                <Edit3 size={12} />
              </button>
            </div>
          </div>

          {/* Inline target editor */}
          {isEditingTarget && (
            <form
              onSubmit={handleSaveBudget}
              className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center gap-2 animate-fade-in"
            >
              <span className="text-[10px] text-white/50 font-medium whitespace-nowrap">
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
                className="flex-1 bg-black/30 border border-white/10 rounded-lg px-2 py-1 text-xs text-white placeholder-white/25 focus:outline-none focus:ring-1 focus:ring-blue-500 min-w-0"
                autoFocus
              />
              <button type="submit" className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[10px] font-medium flex items-center gap-1">
                <Check size={11} /> {t("common.save")}
              </button>
            </form>
          )}

          {/* Ring + Daily Allowance */}
          <div className="flex items-center gap-4">
            <ProgressRing
              percent={spendPercent}
              size={84}
              stroke={6}
              color={safeStatusConfig.ringColor}
            >
              <div className="text-center">
                <span className="text-[10px] text-white/40 block">{tr("spent", "مُنفَق")}</span>
                <span className="text-sm font-bold font-mono text-white ltr-nums">{spendPercent}%</span>
              </div>
            </ProgressRing>
            <div className="flex-1 min-w-0">
              <span className="text-[10px] text-white/40 uppercase tracking-wider block">
                {tr("Daily Allowance", "المتاح يومياً")}
              </span>
              <div className="flex items-baseline flex-wrap gap-1.5 mt-0.5">
                <span
                  className={cn(
                    "text-xl sm:text-3xl font-black font-mono tracking-tight tabular-nums text-white ltr-nums break-words",
                    privacyMode && "privacy-blur",
                  )}
                >
                  {formatCurrency(dailyAllowance, "EGP")}
                </span>
                <span className="text-[10px] font-medium text-white/35">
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
                  className="text-[11px] text-blue-300/80 hover:text-blue-300 mt-0.5 text-start transition-colors"
                >
                  {tr(
                    "Log monthly income or set a monthly ceiling →",
                    "سجّل دخلك الشهري أو حدّد سقف صرف شهري ←",
                  )}
                </button>
              ) : stats.projectedSpend > 0 ? (
                <p className={cn("text-[11px] text-white/45 mt-0.5", privacyMode && "privacy-blur")}>
                  {tr("Projected cycle spend:", "الصرف المتوقع للدورة:")}{" "}
                  <span className="font-mono ltr-nums">{formatCurrency(Math.round(stats.projectedSpend), "EGP")}</span>
                </p>
              ) : (
                <p className="text-[11px] text-white/40 mt-0.5">
                  {tr(
                    "Log income or set a monthly ceiling to calculate daily pace.",
                    "سجّل دخلك أو حدّد سقف الصرف لحساب المعدل اليومي.",
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Cycle Progress */}
          <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap">
              <span className="text-white/45">
                {safeData.fixedUpcomingBills > 0 ? (
                  <>
                    <span className="font-mono ltr-nums">{formatCurrency(safeData.fixedUpcomingBills, "EGP")}</span>{" "}
                    {tr("reserved for upcoming bills", "محجوز للفواتير القادمة")}
                  </>
                ) : (
                  safeData.cycleLabel || tr("Cycle", "الدورة")
                )}
              </span>
              <span className="text-white/70 font-mono">
                <strong className="text-white">{remainingDays}{isRtl ? " يوم" : "d"}</strong>{" "}
                {tr(`left of ${daysInMonth}`, `متبقٍ من ${daysInMonth}`)}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-500"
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
        <div className="rounded-2xl bg-[#111827]/90 border border-white/[0.08] p-4 sm:p-5 flex flex-col gap-3.5 transition-colors hover:border-blue-500/25">
          <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/25 flex items-center justify-center flex-shrink-0">
                <Briefcase size={15} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                  {tr("Total Combined Wealth", "صافي الثروة الكلية")}
                </p>
                <p
                  className={cn(
                    "text-xl sm:text-2xl font-black font-mono tabular-nums text-white mt-0.5 ltr-nums break-words",
                    privacyMode && "privacy-blur",
                  )}
                >
                  {combinedTotalWealth < 0 ? "-" : ""}
                  {formatCurrency(Math.abs(combinedTotalWealth), "EGP")}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate("investments")}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-white/85 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <span>{t("nav.investments")}</span>
                <ChevronRight size={14} className={cn(isRtl && "rotate-180")} />
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ showInvestmentsOnDashboard: false })}
                title={tr("Hide from Dashboard (re-enable anytime in Settings)", "إخفاء من الرئيسية (يمكن إعادته من الإعدادات)")}
                aria-label={tr("Hide combined wealth card", "إخفاء بطاقة الثروة الكلية")}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-white/40 hover:text-white/80 flex items-center justify-center transition-colors"
              >
                <EyeOff size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/[0.06] text-xs">
            <div className="min-w-0">
              <span className="text-[10px] text-white/45 block">{tr("Accounts & Cash", "الحسابات والكاش")}</span>
              <p className={cn("font-mono font-bold text-white tabular-nums ltr-nums break-words mt-0.5", privacyMode && "privacy-blur")}>
                {breakdown.totalNetWorth < 0 ? "-" : ""}
                {formatCurrency(Math.abs(breakdown.totalNetWorth), "EGP")}
              </p>
            </div>
            <div className="min-w-0">
              <span className="text-[10px] text-blue-300/80 block">{tr("Stocks", "الأسهم")}</span>
              <p className={cn("font-mono font-bold text-blue-300 tabular-nums ltr-nums break-words mt-0.5", privacyMode && "privacy-blur")}>
                {formatCurrency(portfolioSummary.stocksEgp, "EGP")}
              </p>
            </div>
            <div className="min-w-0">
              <span className="text-[10px] text-amber-300/80 block">{tr("Gold", "الذهب")}</span>
              <p className={cn("font-mono font-bold text-amber-300 tabular-nums ltr-nums break-words mt-0.5", privacyMode && "privacy-blur")}>
                {formatCurrency(portfolioSummary.goldEgp, "EGP")}
              </p>
            </div>
            <div className="min-w-0">
              <span className="text-[10px] text-white/45 block">
                {portfolioSummary.otherEgp > 0
                  ? tr("Portfolio P/L (+CDs)", "ربح المحفظة (+الشهادات)")
                  : tr("Investments P/L", "ربح الاستثمارات")}
              </span>
              <p
                className={cn(
                  "font-mono font-bold tabular-nums ltr-nums break-words mt-0.5",
                  portfolioSummary.unrealizedEgp >= 0 ? "text-emerald-400" : "text-rose-400",
                  privacyMode && "privacy-blur",
                )}
              >
                {portfolioSummary.unrealizedEgp >= 0 ? "+" : "-"}
                {formatCurrency(Math.abs(portfolioSummary.unrealizedEgp), "EGP")} (
                {portfolioPnlPct >= 0 ? "+" : ""}
                {portfolioPnlPct.toFixed(1)}%)
              </p>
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
