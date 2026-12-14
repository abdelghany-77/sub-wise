import { useRef } from "react";
import {
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CalendarCheck,
  UserCheck,
  Target,
  ShieldAlert,
  Crosshair,
  ChevronRight,
} from "lucide-react";
import type { Insight, InsightSeverity } from "../../hooks/useDashboardInsights";
import { SectionTitle } from "../ui/SectionTitle";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type { Page } from "../layout/Sidebar";

interface Props {
  insights: Insight[];
  onNavigate: (page: Page) => void;
}

const ICON_MAP: Record<string, React.ComponentType<{ size?: number }>> = {
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CalendarCheck,
  UserCheck,
  Target,
  ShieldAlert,
  Crosshair,
  PiggyBank: TrendingUp,
};

const SEVERITY_ICON: Record<InsightSeverity, string> = {
  bad: "bg-down/15 text-down border-down/30",
  warn: "bg-down/15 text-down border-down/30",
  good: "bg-up/15 text-up border-up/30",
  info: "bg-accent/15 text-accent border-accent/30",
};

export function InsightsStrip({ insights, onNavigate }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { tr, isRtl } = useT();

  if (insights.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      <SectionTitle>{tr("Alerts & Insights", "تنبيهات ورؤى سريعة")}</SectionTitle>

      <div
        ref={scrollRef}
        className="flex gap-2.5 overflow-x-auto pb-1 snap-x snap-mandatory md:grid md:grid-cols-2 lg:grid-cols-3 md:overflow-visible md:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {insights.map((insight) => {
          const iconClass = SEVERITY_ICON[insight.severity];
          const IconComp = ICON_MAP[insight.icon] ?? AlertCircle;
          return (
            <button
              type="button"
              key={insight.id}
              onClick={() => onNavigate(insight.targetPage ?? "reports")}
              className="snap-start flex-shrink-0 w-[272px] sm:w-[295px] md:w-auto rounded-card border border-border bg-card hover:border-accent/50 p-4 flex items-start gap-3 text-start transition-colors cursor-pointer group min-h-[44px]"
            >
              <div
                className={cn(
                  "w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0",
                  iconClass,
                )}
              >
                <IconComp size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="text-sm font-semibold text-ink truncate">
                    {insight.title}
                  </p>
                  <ChevronRight
                    size={14}
                    className={cn(
                      "text-muted group-hover:text-accent flex-shrink-0 transition-colors",
                      isRtl && "rotate-180",
                    )}
                  />
                </div>
                <p className="text-xs text-muted leading-snug mt-0.5 line-clamp-2">
                  {insight.body}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
