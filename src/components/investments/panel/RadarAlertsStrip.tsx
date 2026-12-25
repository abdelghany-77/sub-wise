import { ChevronRight, Zap } from "lucide-react";
import { cn } from "../../../lib/utils";
import type { RadarAlert, TranslateFn } from "./types";

interface RadarAlertsStripProps {
  alerts: RadarAlert[];
  isRtl: boolean;
  tr: TranslateFn;
  onSelectAlert: (alert: RadarAlert) => void;
}

export function RadarAlertsStrip({ alerts, isRtl, tr, onSelectAlert }: RadarAlertsStripProps) {
  if (alerts.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
          <Zap size={13} className="text-accent" />
          <span>{tr("Active Action Signals", "إشارات فنية نشطة")}</span>
        </span>
        <span className="text-[11px] text-muted hidden sm:inline">
          {tr("Tap for full technical breakdown", "اضغط للتحليل التفصيلي")}
        </span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 md:grid md:grid-cols-2 xl:grid-cols-3 md:overflow-visible md:pb-0">
        {alerts.map((alert) => (
          <button
            key={alert.id}
            type="button"
            onClick={() => onSelectAlert(alert)}
            className="flex-shrink-0 w-[260px] md:w-auto rounded-card border border-border bg-card hover:border-accent/50 px-3 py-2.5 text-start flex items-center justify-between gap-2 transition-colors"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-ink ltr-nums">{alert.symbol}</span>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap",
                    alert.badgeClass,
                  )}
                >
                  {alert.badge}
                </span>
              </div>
              <p className="text-[11px] text-muted line-clamp-1">{alert.reason}</p>
            </div>
            <ChevronRight
              size={14}
              className={cn("text-muted flex-shrink-0", isRtl && "rotate-180")}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
