import { useEffect, useState } from "react";
import { ArrowLeftRight, BarChart3 } from "lucide-react";
import { TransactionHistory } from "./TransactionHistory";
import { ReportsPanel } from "../reports/ReportsPanel";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";

type Tab = "history" | "reports";

interface Props {
  initialTab?: Tab;
}

export function TransactionsHubPanel({ initialTab = "history" }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const { tr } = useT();

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label={tr("Transactions and Reports", "المعاملات والتقارير")}
        className="grid grid-cols-2 sm:inline-grid sm:grid-cols-[auto_auto] gap-1 segmented-bar w-full sm:w-auto"
      >
        {(
          [
            {
              id: "history",
              label: tr("Ledger", "السجل"),
              icon: ArrowLeftRight,
            },
            {
              id: "reports",
              label: tr("Reports & Analytics", "التقارير والتحليلات"),
              icon: BarChart3,
            },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "segmented-tab sm:px-4",
                isActive ? "segmented-tab-active" : "segmented-tab-idle",
              )}
            >
              <Icon size={14} className="flex-shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div key={activeTab} className="animate-fade-in">
        {activeTab === "history" ? <TransactionHistory /> : <ReportsPanel />}
      </div>
    </div>
  );
}
