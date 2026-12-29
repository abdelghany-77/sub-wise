import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  CreditCard,
  ArrowLeftRight,
  CalendarClock,
  Settings,
  PieChart,
  MoreHorizontal,
  ShieldCheck,
  TrendingUp,
  Plus,
  X,
} from "lucide-react";
import { cn, addDaysISO } from "../../lib/utils";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { registerBackHandler } from "../../lib/backButtonManager";
import { useT } from "../../lib/i18n";
import { BrandLogo } from "../ui/BrandLogo";

export type Page =
  | "dashboard"
  | "accounts"
  | "transactions"
  | "commitments"
  | "subscriptions"
  | "ious"
  | "budgets"
  | "goals"
  | "investments"
  | "reports"
  | "settings"
  | "data";

interface Props {
  current: Page;
  onChange: (page: Page) => void;
  onOpenQuickAdd: () => void;
}

interface NavItem {
  page: Page;
  activeMatch: Page[];
  labelKey: string;
  group: string;
  icon: React.ReactNode;
}

const PRIMARY_NAV: NavItem[] = [
  {
    page: "dashboard",
    activeMatch: ["dashboard"],
    labelKey: "nav.dashboard",
    group: "Overview",
    icon: <LayoutDashboard size={18} />,
  },
  {
    page: "accounts",
    activeMatch: ["accounts"],
    labelKey: "nav.accounts",
    group: "Overview",
    icon: <CreditCard size={18} />,
  },
  {
    page: "investments",
    activeMatch: ["investments"],
    labelKey: "nav.investments",
    group: "Overview",
    icon: <TrendingUp size={18} />,
  },
  {
    page: "transactions",
    activeMatch: ["transactions", "reports"],
    labelKey: "nav.transactions",
    group: "Overview",
    icon: <ArrowLeftRight size={18} />,
  },
  {
    page: "budgets",
    activeMatch: ["budgets", "goals"],
    labelKey: "nav.budgets",
    group: "Manage",
    icon: <PieChart size={18} />,
  },
  {
    page: "commitments",
    activeMatch: ["commitments", "subscriptions", "ious"],
    labelKey: "nav.commitments",
    group: "Manage",
    icon: <CalendarClock size={18} />,
  },
  {
    page: "settings",
    activeMatch: ["settings", "data"],
    labelKey: "nav.settings",
    group: "System",
    icon: <Settings size={18} />,
  },
];

// Mobile "More" sheet holds the remaining pages not on the 5-item bottom bar
const MORE_NAV = PRIMARY_NAV.filter((n) => ["budgets", "commitments", "settings"].includes(n.page));

export function Sidebar({ current, onChange, onOpenQuickAdd }: Props) {
  const { isBackupNeeded, recurring, ious, installments } = useStore(
    useShallow((s) => ({
      isBackupNeeded: s.isBackupNeeded,
      recurring: s.recurring,
      ious: s.ious,
      installments: s.installments,
    })),
  );
  const { t, tr } = useT();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [current]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const unregisterBack = registerBackHandler(() => {
      setMoreOpen(false);
      return true;
    });
    return () => {
      document.removeEventListener("keydown", onKey);
      unregisterBack();
    };
  }, [moreOpen]);

  const upcomingBillsCount = useMemo(() => {
    const in7Days = addDaysISO(7);
    const billsDue = recurring.filter(
      (r) => r.type === "expense" && r.status !== "paused" && r.nextDueDate <= in7Days,
    ).length;
    const installmentsDue = (installments ?? []).filter(
      (inst) => inst.status === "active" && inst.nextDueDate <= in7Days,
    ).length;
    return billsDue + installmentsDue;
  }, [recurring, installments]);

  const pendingIousCount = useMemo(() => ious.filter((i) => i.status === "pending").length, [ious]);

  const totalCommitmentAlerts = upcomingBillsCount + pendingIousCount;
  const backupNeeded = isBackupNeeded();
  const moreActive = MORE_NAV.some((n) => n.activeMatch.includes(current));

  const mobileTab = (
    page: Page,
    label: string,
    icon: React.ReactNode,
    activeMatch: Page[] = [page],
    badge?: React.ReactNode,
  ) => {
    const isActive = activeMatch.includes(current);
    return (
      <button
        type="button"
        onClick={() => onChange(page)}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex flex-col items-center justify-center flex-1 min-h-[52px] min-w-0 py-1 transition-colors duration-150 relative focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 rounded-xl",
          isActive ? "text-accent" : "text-muted hover:text-ink",
        )}
      >
        <div
          className={cn(
            "relative flex items-center justify-center w-10 h-7 rounded-full transition-colors duration-150",
            isActive && "bg-accent/15",
          )}
        >
          <span className="flex items-center justify-center">{icon}</span>
          {badge}
        </div>
        <span
          className={cn(
            "text-[10.5px] mt-0.5 truncate max-w-full px-0.5 leading-none",
            isActive ? "font-semibold text-accent" : "font-medium text-muted",
          )}
        >
          {label}
        </span>
      </button>
    );
  };

  return (
    <>
      {/* Desktop Sidebar (244px architectural surface rail) */}
      <aside className="hidden md:flex md:w-[244px] flex-col bg-surface border-e border-border flex-shrink-0 z-30 select-none">
        <div className="flex items-center px-4 h-16 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo className="w-8 h-8 rounded-xl border border-border" />
            <div className="min-w-0">
              <span className="text-ink font-bold text-[15px] tracking-tight block leading-tight truncate">
                Walleteer
              </span>
              <span className="text-[10px] font-medium text-muted uppercase tracking-wider block leading-tight">
                {tr("Wealth OS", "إدارة الثروة")}
              </span>
            </div>
          </div>
        </div>

        {/* Prominent Quick-Add CTA in rail */}
        <div className="px-3 pt-3 pb-1 flex-shrink-0">
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="w-full flex items-center justify-between gap-2 px-3 min-h-[42px] rounded-xl bg-accent hover:bg-accent/90 active:opacity-90 text-on-accent text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Plus size={15} strokeWidth={2.5} />
              <span className="truncate">{t("nav.addTransaction")}</span>
            </span>
            <kbd
              className="text-[10px] font-bold bg-on-accent/15 text-on-accent px-1.5 py-0.5 rounded flex-shrink-0"
              dir="ltr"
            >
              N
            </kbd>
          </button>
        </div>

        <nav className="flex-1 px-3 py-2 overflow-y-auto space-y-0.5" aria-label="Main navigation">
          {PRIMARY_NAV.map(({ page, activeMatch, labelKey, icon, group }, i) => {
            const isActive = activeMatch.includes(current);
            const showGroup = i === 0 || PRIMARY_NAV[i - 1].group !== group;
            const groupLabel =
              group === "Overview"
                ? tr("Overview", "نظرة عامة")
                : group === "Manage"
                  ? tr("Manage", "الإدارة")
                  : tr("System", "النظام");

            return (
              <div key={page}>
                {showGroup && (
                  <p className="px-3 pt-4 first:pt-2 pb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-muted/80">
                    {groupLabel}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => onChange(page)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative w-full flex items-center gap-2.5 px-3 min-h-[42px] rounded-xl text-[13.5px] transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 border",
                    isActive
                      ? "bg-accent/12 text-accent border-accent/25 font-semibold"
                      : "border-transparent text-muted hover:text-ink hover:bg-card font-medium",
                  )}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute start-0 top-2 bottom-2 w-[3px] rounded-e-full bg-accent"
                    />
                  )}
                  <span className="flex-shrink-0">{icon}</span>
                  <span className="truncate">{t(labelKey)}</span>

                  {page === "commitments" && totalCommitmentAlerts > 0 && (
                    <span
                      className={cn(
                        "ms-auto min-w-[20px] h-5 px-1.5 rounded-md text-[11px] font-bold flex items-center justify-center tabular-nums ltr-nums",
                        isActive ? "bg-accent/20 text-accent" : "bg-down/15 text-down",
                      )}
                    >
                      {totalCommitmentAlerts}
                    </span>
                  )}

                  {page === "settings" && backupNeeded && (
                    <span
                      title={tr("Backup recommended", "يُنصح بنسخة احتياطية")}
                      className={cn(
                        "ms-auto px-1.5 py-0.5 rounded text-[10px] font-semibold",
                        isActive ? "bg-accent/20 text-accent" : "bg-warn/15 text-warn",
                      )}
                    >
                      {tr("Backup", "نسخة")}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </nav>

        <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-muted">
          <span className="inline-flex items-center gap-1.5 truncate">
            <ShieldCheck size={14} className="text-up flex-shrink-0" />
            <span className="truncate">{tr("Encrypted & Local", "مشفر ومحلي")}</span>
          </span>
        </div>
      </aside>

      {/* "More" bottom sheet (mobile — holds Budgets, Commitments, Settings) */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] animate-fade-in pointer-events-none" />
          <div
            role="dialog"
            aria-label="More pages"
            className="relative w-full max-h-[80dvh] overflow-y-auto rounded-t-[24px] bg-card border-t border-border shadow-modal px-4 pt-2.5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] animate-slide-up"
          >
            <div className="flex justify-center pb-2">
              <span className="w-10 h-1 rounded-full bg-border-strong" />
            </div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                {t("nav.more")}
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:text-ink bg-surface border border-border"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2">
              {MORE_NAV.map(({ page, labelKey, icon, activeMatch }) => {
                const isActive = activeMatch.includes(current);
                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => onChange(page)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 min-h-[52px] rounded-card border text-start text-sm font-semibold transition-colors",
                      isActive
                        ? "bg-accent/12 border-accent/30 text-accent"
                        : "bg-surface border-border text-ink hover:border-border-strong",
                    )}
                  >
                    <span className="flex-shrink-0">{icon}</span>
                    <span className="truncate">{t(labelKey)}</span>
                    {page === "commitments" && totalCommitmentAlerts > 0 && (
                      <span
                        className={cn(
                          "ms-auto min-w-[22px] h-5 px-1.5 rounded-md text-xs font-bold flex items-center justify-center tabular-nums ltr-nums",
                          isActive ? "bg-accent/20 text-accent" : "bg-down/15 text-down",
                        )}
                      >
                        {totalCommitmentAlerts}
                      </span>
                    )}
                    {page === "settings" && backupNeeded && (
                      <span
                        className={cn(
                          "ms-auto px-1.5 py-0.5 rounded text-xs font-semibold",
                          isActive ? "bg-accent/20 text-accent" : "bg-warn/15 text-warn",
                        )}
                      >
                        {tr("Backup", "نسخة")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar: Home, Portfolio, Activity, Accounts, More */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-[60] bg-card/95 backdrop-blur-md border-t border-border pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1"
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-around px-1">
          {mobileTab("dashboard", tr("Home", "الرئيسية"), <LayoutDashboard size={19} />)}
          {mobileTab("investments", tr("Portfolio", "المحفظة"), <TrendingUp size={19} />, [
            "investments",
          ])}
          {mobileTab("transactions", tr("Activity", "النشاط"), <ArrowLeftRight size={19} />, [
            "transactions",
            "reports",
          ])}
          {mobileTab("accounts", tr("Accounts", "الحسابات"), <CreditCard size={19} />, [
            "accounts",
          ])}

          {/* More Tab */}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={cn(
              "flex flex-col items-center justify-center flex-1 min-h-[52px] min-w-0 py-1 transition-colors duration-150 relative focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 rounded-xl",
              moreActive || moreOpen ? "text-accent" : "text-muted hover:text-ink",
            )}
          >
            <div
              className={cn(
                "relative flex items-center justify-center w-10 h-7 rounded-full transition-colors duration-150",
                (moreActive || moreOpen) && "bg-accent/15",
              )}
            >
              <MoreHorizontal size={19} />
              {totalCommitmentAlerts > 0 && (
                <span className="absolute -top-1 end-0 min-w-[16px] h-[16px] px-1 rounded-full bg-down text-[10px] font-bold text-white flex items-center justify-center tabular-nums ltr-nums">
                  {totalCommitmentAlerts}
                </span>
              )}
            </div>
            <span
              className={cn(
                "text-[10.5px] mt-0.5 truncate max-w-full px-0.5 leading-none",
                moreActive || moreOpen ? "font-semibold text-accent" : "font-medium text-muted",
              )}
            >
              {tr("More", "المزيد")}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
