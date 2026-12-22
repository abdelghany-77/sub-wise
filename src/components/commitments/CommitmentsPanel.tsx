import { useEffect, useState } from "react";
import { CalendarClock, Layers, Users2 } from "lucide-react";
import { SubscriptionsPanel } from "../subscriptions/SubscriptionsPanel";
import { InstallmentsPanel } from "../installments/InstallmentsPanel";
import { IousPanel } from "../ious/IousPanel";
import { useStore } from "../../store/useStore";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";

type Tab = "subscriptions" | "installments" | "ious";

interface Props {
  initialTab?: Tab;
}

export function CommitmentsPanel({ initialTab = "subscriptions" }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const recurring = useStore((s) => s.recurring);
  const installments = useStore((s) => s.installments);
  const ious = useStore((s) => s.ious);
  const { t, tr } = useT();

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const activeBillsCount = recurring.filter(
    (r) => (r.status ?? "active") === "active",
  ).length;
  const activeInstallmentsCount = installments.filter(
    (p) => p.status === "active",
  ).length;
  const pendingIousCount = ious.filter((i) => i.status === "pending").length;

  const tabs: {
    id: Tab;
    shortLabel: string;
    longLabel: string;
    icon: typeof CalendarClock;
    count: number;
  }[] = [
    {
      id: "subscriptions",
      shortLabel: tr("Bills", "الفواتير"),
      longLabel: t("tab.bills"),
      icon: CalendarClock,
      count: activeBillsCount,
    },
    {
      id: "installments",
      shortLabel: tr("Plans", "الأقساط"),
      longLabel: t("tab.installments"),
      icon: Layers,
      count: activeInstallmentsCount,
    },
    {
      id: "ious",
      shortLabel: tr("IOUs", "الديون"),
      longLabel: t("tab.ious"),
      icon: Users2,
      count: pendingIousCount,
    },
  ];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label={tr("Bills, Installments, and IOUs", "الفواتير والأقساط والديون")}
        className="grid grid-cols-3 sm:inline-grid sm:grid-cols-[auto_auto_auto] gap-1 segmented-bar w-full sm:w-auto"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`commitments-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls="commitments-tabpanel"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "segmented-tab px-2 sm:px-4 min-w-0",
                isActive ? "segmented-tab-active" : "segmented-tab-idle",
              )}
            >
              <Icon size={14} className="flex-shrink-0 hidden sm:block" aria-hidden="true" />
              <span className="sm:hidden whitespace-nowrap">{tab.shortLabel}</span>
              <span className="hidden sm:inline whitespace-nowrap">
                {tab.longLabel}
              </span>
              {tab.count > 0 && (
                <span
                  className={cn(
                    "text-[11px] font-mono font-bold flex-shrink-0 ltr-nums",
                    isActive ? "text-on-accent/80" : "text-muted",
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div
        key={activeTab}
        id="commitments-tabpanel"
        role="tabpanel"
        aria-labelledby={`commitments-tab-${activeTab}`}
        className="animate-fade-in"
      >
        {activeTab === "subscriptions" ? (
          <SubscriptionsPanel />
        ) : activeTab === "installments" ? (
          <InstallmentsPanel />
        ) : (
          <IousPanel />
        )}
      </div>
    </div>
  );
}
