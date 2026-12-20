import { useState, useEffect, Suspense, lazy } from "react";
import { Sidebar, type Page } from "./components/layout/Sidebar";
import { MainContent } from "./components/layout/MainContent";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { ToastContainer } from "./components/ui/Toast";
import { OfflineBanner } from "./components/ui/OfflineBanner";
import { AppLockScreen } from "./components/ui/AppLockScreen";
import { PageSkeleton } from "./components/ui/Skeleton";
import { useStore } from "./store/useStore";
import { initCapacitorApp } from "./lib/capacitorInit";
import { applyTheme, subscribeSystemTheme } from "./lib/theme";
import { NotificationService } from "./lib/NotificationService";
import {
  inspectKeyring,
  lockKeyring,
  setPin as setKeyringPin,
  unlockWithBiometric,
  unlockWithPin,
} from "./lib/crypto/keyring";
import {
  getAccountBalanceCurrency,
  setDateFormatPreference,
  setNumeralPreference,
} from "./lib/utils";
import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import "./index.css";

const AddTransactionModal = lazy(() =>
  import("./components/transactions/AddTransactionModal").then((m) => ({
    default: m.AddTransactionModal,
  })),
);
const OnboardingFlow = lazy(() =>
  import("./components/onboarding/OnboardingFlow").then((m) => ({
    default: m.OnboardingFlow,
  })),
);

const VALID_PAGES: Page[] = [
  "dashboard",
  "accounts",
  "transactions",
  "commitments",
  "subscriptions",
  "ious",
  "budgets",
  "goals",
  "investments",
  "reports",
  "settings",
  "data",
];

function AppContent() {
  const processRecurring = useStore((s) => s.processRecurringTransactions);
  const recurring = useStore((s) => s.recurring);
  const accounts = useStore((s) => s.accounts);
  const privacyMode = useStore((s) => s.privacyMode);
  const notificationsEnabled = useStore((s) => s.settings.notificationsEnabled !== false);
  const pinHash = useStore((s) => s.settings.pinHash);
  const biometricCredentialId = useStore((s) => s.settings.biometricCredentialId);
  const autoLockOnResume = useStore((s) => s.settings.autoLockOnResume);
  const language = useStore((s) => (s.settings.language === "ar" ? "ar" : "en"));
  const dateFormat = useStore((s) => s.settings.dateFormat);
  const numerals = useStore((s) => s.settings.numerals ?? "latin");
  const theme = useStore((s) => s.settings.theme ?? "dark");
  const onboardingCompleted = useStore((s) => s.settings.onboardingCompleted === true);

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(pinHash));
  const [hydrated, setHydrated] = useState<boolean>(() => useStore.persist.hasHydrated());

  useEffect(() => {
    if (useStore.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    const unsub = useStore.persist.onFinishHydration(() => setHydrated(true));
    const timer = setTimeout(() => setHydrated(true), 150);
    return () => {
      unsub();
      clearTimeout(timer);
    };
  }, []);

  // Lock app on initial async hydration if a persisted PIN exists
  useEffect(() => {
    const checkHydratedPin = (state: ReturnType<typeof useStore.getState>) => {
      if (state?.settings?.pinHash) {
        setIsLocked(true);
      }
    };
    if (useStore.persist.hasHydrated()) {
      checkHydratedPin(useStore.getState());
    }
    const unsub = useStore.persist.onFinishHydration(checkHydratedPin);
    return () => {
      unsub();
    };
  }, []);

  // If user clears PIN while unlocked, ensure lock screen stays dismissed
  useEffect(() => {
    if (!pinHash) setIsLocked(false);
  }, [pinHash]);

  // Sync HTML direction, language, and non-sensitive UI hint for Boot lock screen
  useEffect(() => {
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language;
    try {
      localStorage.setItem("walleteer-ui-hint", JSON.stringify({ lang: language, theme }));
    } catch {
      // Ignore storage errors
    }
  }, [language, theme]);

  useEffect(() => {
    if (dateFormat) setDateFormatPreference(dateFormat);
  }, [dateFormat]);

  useEffect(() => {
    setNumeralPreference(numerals);
  }, [numerals]);

  // Apply active theme and react to OS preference when set to "system"
  useEffect(() => {
    applyTheme(theme);
    return subscribeSystemTheme(theme, () => applyTheme(theme));
  }, [theme]);

  // Hash-based routing
  const [page, setPage] = useState<Page>(() => {
    const hash = window.location.hash.slice(1) as Page;
    return VALID_PAGES.includes(hash) ? hash : "dashboard";
  });

  // Sync hash with page
  useEffect(() => {
    window.location.hash = page;
  }, [page]);

  // Listen for browser back/forward
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.slice(1) as Page;
      if (VALID_PAGES.includes(hash)) setPage(hash);
    };
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  // Initialize native Capacitor bindings ONCE on mount (fixes back-button listener leak)
  useEffect(() => {
    initCapacitorApp();
    processRecurring();
  }, [processRecurring]);

  // Sync scheduled bill notifications whenever bills, accounts, or notification toggle changes
  useEffect(() => {
    const currencyByAccount: Record<string, string> = {};
    for (const acc of accounts) {
      currencyByAccount[acc.id] = getAccountBalanceCurrency(acc);
    }
    NotificationService.syncAllBillReminders(
      recurring,
      notificationsEnabled,
      currencyByAccount,
    ).catch(() => {});
  }, [recurring, accounts, notificationsEnabled]);

  // Sync Android home-screen balance widget lazily on native platforms
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !hydrated) return;
    import("./lib/nativeWidgetBridge")
      .then(({ syncNativeWidget }) => {
        const s = useStore.getState();
        const nw = s.getNetWorthBreakdown().totalNetWorth;
        const daily = s.getSafeToSpend().dailyAllowance;
        const fmt = (n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`;
        void syncNativeWidget({
          netWorthFormatted: fmt(nw),
          safeToSpendFormatted: `${fmt(daily)} / day`,
          privacyMode: s.privacyMode,
        });
      })
      .catch(() => {});
  }, [accounts, recurring, privacyMode, hydrated]);

  // Re-sync & optional auto-lock on app resume (Capacitor + Web visibilitychange)
  useEffect(() => {
    const onResume = () => {
      const state = useStore.getState();
      state.processRecurringTransactions();
      const map: Record<string, string> = {};
      for (const acc of state.accounts) {
        map[acc.id] = getAccountBalanceCurrency(acc);
      }
      NotificationService.syncAllBillReminders(
        state.recurring,
        state.settings.notificationsEnabled !== false,
        map,
      ).catch(() => {});
      import("./store/useInvestmentsStore")
        .then(({ useInvestmentsStore }) => useInvestmentsStore.getState().evaluateSmartAlerts())
        .catch(() => {});
      if (Capacitor.isNativePlatform() && state.settings.autoBackup?.enabled) {
        Promise.all([import("./lib/backup/encryptedBackup"), import("./store/useInvestmentsStore")])
          .then(([{ runNativeAutoBackupIfDue }, { useInvestmentsStore }]) => {
            void runNativeAutoBackupIfDue(
              () => {
                const ws = useStore.getState();
                return {
                  exportedAt: new Date().toISOString(),
                  version: "5.0",
                  accounts: ws.accounts,
                  transactions: ws.transactions,
                  budgets: ws.budgets,
                  savingsGoals: ws.savingsGoals,
                  recurring: ws.recurring,
                  ious: ws.ious,
                  installments: ws.installments,
                  customCategories: ws.customCategories,
                  exchangeRates: ws.exchangeRates,
                  settings: ws.settings,
                  monthlyBudgetTarget: ws.monthlyBudgetTarget,
                  investmentsPortfolio: useInvestmentsStore.getState().exportSnapshot(),
                };
              },
              state.settings.autoBackup,
              (iso) => {
                const cur = useStore.getState().settings.autoBackup;
                if (cur) {
                  useStore.getState().updateSettings({
                    autoBackup: { ...cur, lastRunAt: iso },
                  });
                }
                useStore.getState().recordBackup();
              },
            );
          })
          .catch(() => {});
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        const s = useStore.getState().settings;
        if (s.pinHash && s.autoLockOnResume) {
          lockKeyring();
          setIsLocked(true);
        }
      } else if (document.visibilityState === "visible") {
        onResume();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    let capCleanup: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      const sub = CapApp.addListener("appStateChange", ({ isActive }) => {
        if (isActive) {
          onResume();
        } else {
          const s = useStore.getState().settings;
          if (s.pinHash && s.autoLockOnResume) {
            lockKeyring();
            setIsLocked(true);
          }
        }
      });
      capCleanup = () => {
        sub.then((h) => h.remove());
      };
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      capCleanup?.();
    };
  }, [autoLockOnResume]);

  // Global 'N' keyboard shortcut for Quick-Add Transaction
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isLocked) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        setShowQuickAdd(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLocked]);

  // Prevent zoom gestures on mobile/Safari/desktop
  useEffect(() => {
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
      }
    };

    const handleGestureStart = (e: Event) => {
      e.preventDefault();
    };

    document.addEventListener("touchmove", handleTouchMove, { passive: false });
    document.addEventListener("wheel", handleWheel, { passive: false });
    document.addEventListener("gesturestart", handleGestureStart);

    return () => {
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("wheel", handleWheel);
      document.removeEventListener("gesturestart", handleGestureStart);
    };
  }, []);

  const [keyringPinMode, setKeyringPinMode] = useState(false);

  useEffect(() => {
    if (!isLocked) return;
    let active = true;
    inspectKeyring()
      .then((info) => {
        if (active) setKeyringPinMode(info.mode === "pin");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isLocked]);

  const handleLegacyPinUpgrade = async (pin: string) => {
    const info = await inspectKeyring().catch(() => null);
    if (info && info.mode !== "pin") {
      await setKeyringPin(pin).catch(() => {});
      setKeyringPinMode(true);
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-[100dvh] bg-bg">
        <PageSkeleton />
      </div>
    );
  }

  if (!onboardingCompleted) {
    return (
      <div className="min-h-[100dvh] bg-bg text-ink font-sans antialiased">
        <Suspense fallback={<PageSkeleton />}>
          <OnboardingFlow />
        </Suspense>
        {isLocked && pinHash && (
          <AppLockScreen
            expectedHash={pinHash}
            biometricCredentialId={biometricCredentialId}
            onVerifyPin={keyringPinMode ? unlockWithPin : undefined}
            onVerifyBiometric={
              keyringPinMode && biometricCredentialId ? unlockWithBiometric : undefined
            }
            onPinVerified={handleLegacyPinUpgrade}
            onUnlock={() => setIsLocked(false)}
          />
        )}
        <ToastContainer />
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] bg-bg overflow-hidden text-ink font-sans antialiased selection:bg-accent/25 selection:text-ink">
      <Sidebar current={page} onChange={setPage} onOpenQuickAdd={() => setShowQuickAdd(true)} />
      <MainContent
        page={page}
        onChangePage={setPage}
        onOpenQuickAdd={() => setShowQuickAdd(true)}
        onLockApp={
          pinHash
            ? () => {
                lockKeyring();
                setIsLocked(true);
              }
            : undefined
        }
      />
      {showQuickAdd && (
        <Suspense fallback={null}>
          <AddTransactionModal autoOpen onClose={() => setShowQuickAdd(false)} />
        </Suspense>
      )}
      {isLocked && pinHash && (
        <AppLockScreen
          expectedHash={pinHash}
          biometricCredentialId={biometricCredentialId}
          onVerifyPin={keyringPinMode ? unlockWithPin : undefined}
          onVerifyBiometric={
            keyringPinMode && biometricCredentialId ? unlockWithBiometric : undefined
          }
          onPinVerified={handleLegacyPinUpgrade}
          onUnlock={() => setIsLocked(false)}
        />
      )}
      <ToastContainer />
      <OfflineBanner />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
