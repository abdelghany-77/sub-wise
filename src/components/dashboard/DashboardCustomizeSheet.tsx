import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react";
import { BottomSheet } from "../ui/BottomSheet";
import { Button } from "../ui/Button";
import { Switch } from "../settings/sections/settingsShared";
import { DEFAULT_DASHBOARD_LAYOUT } from "../../store/defaults";
import type { DashboardWidgetId, DashboardWidgetPref } from "../../store/types";
import { hapticTap } from "../../lib/haptics";
import { useT } from "../../lib/i18n";
import {
  DASHBOARD_WIDGET_LABELS,
  moveDashboardWidget,
  resolveDashboardLayout,
  toggleDashboardWidget,
} from "./dashboardLayoutUtils";

interface DashboardCustomizeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  layout?: DashboardWidgetPref[];
  onChange: (next: DashboardWidgetPref[]) => void;
}

export function DashboardCustomizeSheet({
  isOpen,
  onClose,
  layout,
  onChange,
}: DashboardCustomizeSheetProps) {
  const { t, tr, lang } = useT();
  const resolved = resolveDashboardLayout(layout);

  const handleMove = (id: DashboardWidgetId, dir: -1 | 1) => {
    hapticTap();
    onChange(moveDashboardWidget(resolved, id, dir));
  };

  const handleToggle = (id: DashboardWidgetId) => {
    hapticTap();
    onChange(toggleDashboardWidget(resolved, id));
  };

  const handleReset = () => {
    hapticTap();
    onChange(DEFAULT_DASHBOARD_LAYOUT.map((w) => ({ ...w })));
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={t("dashboard.customizeTitle")} size="md">
      <div className="space-y-4">
        <p className="text-xs text-muted">
          {tr(
            "Reorder sections or hide widgets you do not use on your dashboard.",
            "أعد ترتيب الأقسام أو أخفِ العناصر التي لا تحتاجها في الصفحة الرئيسية.",
          )}
        </p>

        <div className="space-y-2">
          {resolved.map((item, idx) => {
            const labelId = `widget-label-${item.id}`;
            const label = DASHBOARD_WIDGET_LABELS[item.id][lang];
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface border border-border"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex flex-col gap-0.5 flex-shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(item.id, -1)}
                      aria-label={tr(`Move ${label} up`, `نقل ${label} لأعلى`)}
                      className="p-1 rounded-md text-muted hover:text-ink hover:bg-card-elevated disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === resolved.length - 1}
                      onClick={() => handleMove(item.id, 1)}
                      aria-label={tr(`Move ${label} down`, `نقل ${label} لأسفل`)}
                      className="p-1 rounded-md text-muted hover:text-ink hover:bg-card-elevated disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>
                  <span id={labelId} className="text-xs sm:text-sm font-medium text-ink truncate">
                    {label}
                  </span>
                </div>

                <Switch
                  checked={item.visible}
                  onChange={() => handleToggle(item.id)}
                  labelledBy={labelId}
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={<RotateCcw size={14} />}
            onClick={handleReset}
          >
            {t("dashboard.resetDefault")}
          </Button>
          <Button type="button" size="sm" onClick={onClose}>
            {t("common.close")}
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
