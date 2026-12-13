import { useEffect, useState } from "react";
import { PieChart, Target } from "lucide-react";
import { BudgetsPanel } from "../budgets/BudgetsPanel";
import { SavingsGoalsPanel } from "../goals/SavingsGoalsPanel";
import { useStore } from "../../store/useStore";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";

type Tab = "budgets" | "goals";

interface Props {
  initialTab?: Tab;
}

export function PlanningPanel({ initialTab = "budgets" }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const budgetsCount = useStore((s) => s.budgets.length);
  const goalsCount = useStore((s) => s.savingsGoals.length);
  const { tr } = useT();

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const tabs: {
    id: Tab;
    label: string;
    count: number;
    icon: typeof PieChart;
    activeClass: string;
  }[] = [
    {
      id: "budgets",
      label: tr("Budgets", "الميزانيات"),
      count: budgetsCount,
      icon: PieChart,
      activeClass:
        "bg-gradient-to-r from-blue-600 to-indigo-600 shadow-md shadow-blue-600/30 border-blue-400/25",
    },
    {
      id: "goals",
      label: tr("Savings Goals", "أهداف الادخار"),
      count: goalsCount,
      icon: Target,
      activeClass:
        "bg-gradient-to-r from-emerald-600 to-teal-600 shadow-md shadow-emerald-600/30 border-emerald-400/25",
    },
  ];

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label={tr("Budgets and Savings Goals", "الميزانيات وأهداف الادخار")}
        className="grid grid-cols-2 sm:inline-grid sm:grid-cols-[auto_auto] p-1 gap-1 rounded-2xl bg-white/[0.04] border border-white/[0.08] backdrop-blur-xl shadow-lg shadow-black/20 w-full sm:w-auto"
      >
        {tabs.map((tab) => {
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
                  ? cn("text-white", tab.activeClass)
                  : "border-transparent text-white/50 hover:text-white hover:bg-white/[0.04]",
              )}
            >
              <Icon size={14} className="flex-shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-full text-[10px] leading-none font-mono font-bold ltr-nums",
                    isActive
                      ? "bg-black/30 text-white"
                      : "bg-white/[0.08] text-white/60",
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div key={activeTab} className="animate-fade-in">
        {activeTab === "budgets" ? <BudgetsPanel /> : <SavingsGoalsPanel />}
      </div>
    </div>
  );
}
