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
        className="grid grid-cols-2 sm:inline-grid sm:grid-cols-[auto_auto] p-1 gap-1 rounded-2xl bg-white/[0.04] border border-white/[0.08] backdrop-blur-xl shadow-lg shadow-black/20 w-full sm:w-auto"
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
                "flex items-center justify-center gap-2 px-3 sm:px-4 py-2 min-h-[42px] rounded-xl border text-xs sm:text-sm font-semibold transition-all duration-200",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60",
                isActive
                  ? "text-white bg-gradient-to-r from-blue-600 to-indigo-600 shadow-md shadow-blue-600/30 border-blue-400/25"
                  : "border-transparent text-white/50 hover:text-white hover:bg-white/[0.04]",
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
