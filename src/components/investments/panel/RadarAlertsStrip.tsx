import { ChevronRight } from "lucide-react";
import { cn } from "../../../lib/utils";
import type { RadarAlert, TranslateFn } from "./types";

interface RadarAlertsStripProps {
  alerts: RadarAlert[];
  isRtl: boolean;
  tr: TranslateFn;
  onSelectAlert: (alert: RadarAlert) => void;
}

export function RadarAlertsStrip({
  alerts,
  isRtl,
  tr,
  onSelectAlert,
}: RadarAlertsStripProps) {
  if (alerts.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between flex-wrap gap-1">
        <h3 className="text-xs font-semibold text-white/70">
          {tr("Active Decision Signals on Your Assets", "إشارات فنية نشطة على أصولك")}
        </h3>
        <span className="text-[11px] text-white/40">
          {tr("Tap any card for full technical breakdown", "اضغط على أي بطاقة للتحليل التفصيلي")}
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
        {alerts.map((alert) => (
          <button
            key={alert.id}
            type="button"
            onClick={() => onSelectAlert(alert)}
            className="glass-card-hover p-3 text-start flex items-start justify-between gap-2.5 min-h-[68px]"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-white font-mono ltr-nums">
                  {alert.symbol}
                </span>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-md text-[10px] font-bold border",
                    alert.badgeClass,
                  )}
                >
                  {alert.badge}
                </span>
              </div>
              <p className="text-[11px] text-white/60 line-clamp-2 leading-snug">
                {alert.reason}
              </p>
            </div>
            <ChevronRight
              size={15}
              className={cn("text-white/30 flex-shrink-0 mt-1", isRtl && "rotate-180")}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
