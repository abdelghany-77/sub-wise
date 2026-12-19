import { useState, useEffect, useRef, useCallback, Suspense, lazy } from "react";
import { Eye, EyeOff, Plus, Lock, Languages, RefreshCw } from "lucide-react";
import { BrandLogo } from "../ui/BrandLogo";
import { PageSkeleton } from "../ui/Skeleton";
import { usePullToRefresh } from "../../hooks/usePullToRefresh";
import type { Page } from "./Sidebar";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useT } from "../../lib/i18n";

const DashboardBentoView = lazy(() =>
  import("../dashboard/DashboardBentoView").then((m) => ({
    default: m.DashboardBentoView,
  })),
);
const AccountsPanel = lazy(() =>
  import("../accounts/AccountsPanel").then((m) => ({
    default: m.AccountsPanel,
  })),
);
const TransactionsHubPanel = lazy(() =>
  import("../transactions/TransactionsHubPanel").then((m) => ({
    default: m.TransactionsHubPanel,
  })),
);
const CommitmentsPanel = lazy(() =>
  import("../commitments/CommitmentsPanel").then((m) => ({
    default: m.CommitmentsPanel,
  })),
);
const PlanningPanel = lazy(() =>
  import("../planning/PlanningPanel").then((m) => ({
    default: m.PlanningPanel,
  })),
);
const InvestmentsPanel = lazy(() =>
  import("../investments/InvestmentsPanel").then((m) => ({
    default: m.InvestmentsPanel,
  })),
);
const SettingsPanel = lazy(() =>
  import("../settings/SettingsPanel").then((m) => ({
    default: m.SettingsPanel,
  })),
);
const CommandPalette = lazy(() =>
  import("../ui/CommandPalette").then((m) => ({
    default: m.CommandPalette,
  })),
);

interface Props {
  page: Page;
  onChangePage: (page: Page) => void;
  onOpenQuickAdd: () => void;
  onLockApp?: () => void;
}

const PAGE_TITLE_KEYS: Record<Page, string> = {
  dashboard: "nav.dashboard",
  accounts: "nav.accounts",
  transactions: "nav.transactions",
  commitments: "nav.commitments",
  subscriptions: "nav.commitments",
  ious: "nav.commitments",
  budgets: "nav.budgets",
  goals: "nav.budgets",
  investments: "nav.investments",
  reports: "nav.transactions",
  settings: "nav.settings",
  data: "nav.settings",
};

export function MainContent({ page, onChangePage, onOpenQuickAdd, onLockApp }: Props) {
  const { privacyMode, togglePrivacyMode, settings, updateSettings } = useStore(
    useShallow((s) => ({
      privacyMode: s.privacyMode,
      togglePrivacyMode: s.togglePrivacyMode,
      settings: s.settings,
      updateSettings: s.updateSettings,
    })),
  );
  const { t, tr, lang } = useT();
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  const canPullRefresh = page === "dashboard" || page === "investments";
  const handlePullRefresh = useCallback(async () => {
    try {
      const { useInvestmentsStore } = await import("../../store/useInvestmentsStore");
      await useInvestmentsStore.getState().refreshAllMarketData(true);
    } catch {}
  }, []);
  const { pullDistance, refreshing } = usePullToRefresh(mainRef, {
    enabled: canPullRefresh,
    onRefresh: handlePullRefresh,
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <main ref={mainRef} className="flex-1 overflow-y-auto min-h-0 min-w-0 bg-bg">
      {/* Pull-to-refresh indicator */}
      {canPullRefresh && (pullDistance > 8 || refreshing) && (
        <div
          aria-live="polite"
          className="flex items-center justify-center overflow-hidden transition-all"
          style={{ height: refreshing ? 44 : Math.min(56, pullDistance) }}
        >
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-card border border-border text-xs font-medium text-muted">
            <RefreshCw
              size={13}
              className={refreshing ? "animate-spin text-accent" : "text-accent"}
            />
            {refreshing
              ? tr("Refreshing prices...", "جاري تحديث الأسعار...")
              : tr("Pull to refresh", "اسحب للتحديث")}
          </span>
        </div>
      )}
      {/* Flat sticky top bar with 1px border */}
      <header className="sticky top-0 z-20 bg-bg border-b border-border px-3 sm:px-6 lg:px-8 pt-[env(safe-area-inset-top)] h-[calc(3.5rem+env(safe-area-inset-top))] sm:h-16 sm:pt-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="md:hidden flex items-center flex-shrink-0">
            <BrandLogo className="w-8 h-8 rounded-lg border border-border" />
          </div>
          <h1 className="text-base sm:text-lg font-bold text-ink truncate tracking-tight">
            {t(PAGE_TITLE_KEYS[page] || "nav.dashboard")}
          </h1>
        </div>

        {/* Right Toolbar — 44px min touch targets, clean at 360px */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {/* Primary Quick-Add Button (accent fill, 44px min height) */}
          <button
            type="button"
            onClick={onOpenQuickAdd}
            aria-label={t("nav.addTransaction")}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-w-0 px-2.5 sm:px-4 rounded-xl bg-accent hover:bg-accent/90 text-on-accent text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span className="hidden sm:inline">{t("nav.addTransaction")}</span>
          </button>

          {settings.pinHash && onLockApp && (
            <button
              type="button"
              onClick={onLockApp}
              aria-label={t("nav.lockApp")}
              title={t("nav.lockApp")}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-card border border-border text-muted hover:text-ink hover:border-accent/50 transition-colors flex items-center justify-center"
            >
              <Lock size={15} />
            </button>
          )}

          {/* Language Switcher — icon-only */}
          <button
            type="button"
            onClick={() => updateSettings({ language: lang === "ar" ? "en" : "ar" })}
            aria-label={lang === "ar" ? "Switch to English" : "التبديل إلى العربية"}
            title={lang === "ar" ? "Switch to English" : "التبديل إلى العربية"}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-card hover:border-accent/50 border border-border text-accent transition-colors inline-flex items-center justify-center"
          >
            <Languages size={16} />
          </button>

          {/* Privacy Toggle */}
          <button
            type="button"
            onClick={togglePrivacyMode}
            aria-label={privacyMode ? t("nav.showAmounts") : t("nav.hideAmounts")}
            aria-pressed={privacyMode ? "true" : "false"}
            title={privacyMode ? t("nav.showAmounts") : t("nav.hideAmounts")}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center border transition-colors duration-150 ${
              privacyMode
                ? "bg-accent text-on-accent border-accent"
                : "bg-card text-muted hover:text-ink border-border hover:border-accent/50"
            }`}
          >
            {privacyMode ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </header>

      {/* Main Page Content */}
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5 pb-28 md:pb-10">
        <Suspense fallback={<PageSkeleton />}>
          <div key={page} className="animate-page-in">
            {page === "dashboard" && <DashboardBentoView onNavigate={onChangePage} />}
            {page === "accounts" && <AccountsPanel />}
            {page === "transactions" && <TransactionsHubPanel initialTab="history" />}
            {page === "reports" && <TransactionsHubPanel initialTab="reports" />}
            {page === "commitments" && <CommitmentsPanel />}
            {page === "subscriptions" && <CommitmentsPanel initialTab="subscriptions" />}
            {page === "ious" && <CommitmentsPanel initialTab="ious" />}
            {page === "budgets" && <PlanningPanel initialTab="budgets" />}
            {page === "goals" && <PlanningPanel initialTab="goals" />}
            {page === "investments" && <InvestmentsPanel />}
            {page === "settings" && <SettingsPanel initialTab="general" />}
            {page === "data" && <SettingsPanel initialTab="data" />}
          </div>
        </Suspense>
      </div>

      {/* Command Palette */}
      {isCommandOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            isOpen={isCommandOpen}
            onClose={() => setIsCommandOpen(false)}
            onNavigate={onChangePage}
            onOpenAddModal={onOpenQuickAdd}
            onLockApp={onLockApp}
          />
        </Suspense>
      )}
    </main>
  );
}
