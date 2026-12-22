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
  }[] = [
    {
      id: "budgets",
      label: tr("Budgets", "الميزانيات"),
      count: budgetsCount,
      icon: PieChart,
    },
    {
      id: "goals",
      label: tr("Savings Goals", "أهداف الادخار"),
      count: goalsCount,
      icon: Target,
    },
  ];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label={tr("Budgets and Savings Goals", "الميزانيات وأهداف الادخار")}
        className="grid grid-cols-2 sm:inline-grid sm:grid-cols-[auto_auto] gap-1 segmented-bar w-full sm:w-auto"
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
                "segmented-tab sm:px-4",
                isActive ? "segmented-tab-active" : "segmented-tab-idle",
              )}
            >
              <Icon size={14} className="flex-shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span
                  className={cn(
                    "text-[11px] font-mono font-bold ltr-nums",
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

      <div key={activeTab} className="animate-fade-in">
        {activeTab === "budgets" ? <BudgetsPanel /> : <SavingsGoalsPanel />}
      </div>
    </div>
  );
}
