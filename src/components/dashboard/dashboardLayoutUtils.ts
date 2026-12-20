import { DEFAULT_DASHBOARD_LAYOUT } from "../../store/defaults";
import type { DashboardWidgetId, DashboardWidgetPref } from "../../store/types";

export const DASHBOARD_WIDGET_LABELS: Record<DashboardWidgetId, { en: string; ar: string }> = {
  overview: {
    en: "Cash & Safe-to-Spend",
    ar: "السيولة والصرف اليومي الآمن",
  },
  net_worth: {
    en: "Total Net Worth Chart",
    ar: "منحنى صافي الثروة",
  },
  recent_activity: {
    en: "Recent Activity",
    ar: "أحدث المعاملات",
  },
  combined_wealth: {
    en: "Combined Wealth (Investments & Gold)",
    ar: "إجمالي الثروة (الاستثمارات والذهب)",
  },
  forecast: {
    en: "30/90-Day Balance Forecast",
    ar: "توقّع الرصيد (30/90 يوم)",
  },
  insights: {
    en: "Smart Insights",
    ar: "التنبيهات والنصائح الذكية",
  },
  commitments_donut: {
    en: "Upcoming Bills & Category Spend",
    ar: "الفواتير القادمة وتوزيع المصروفات",
  },
};

const KNOWN_IDS = new Set<DashboardWidgetId>(DEFAULT_DASHBOARD_LAYOUT.map((w) => w.id));

export function resolveDashboardLayout(saved?: DashboardWidgetPref[]): DashboardWidgetPref[] {
  const seen = new Set<DashboardWidgetId>();
  const result: DashboardWidgetPref[] = [];

  if (Array.isArray(saved)) {
    for (const item of saved) {
      if (!item || !KNOWN_IDS.has(item.id) || seen.has(item.id)) continue;
      seen.add(item.id);
      result.push({ id: item.id, visible: item.visible !== false });
    }
  }

  for (const fallback of DEFAULT_DASHBOARD_LAYOUT) {
    if (!seen.has(fallback.id)) {
      result.push({ id: fallback.id, visible: fallback.visible });
    }
  }

  return result;
}

export function moveDashboardWidget(
  list: DashboardWidgetPref[],
  id: DashboardWidgetId,
  dir: -1 | 1,
): DashboardWidgetPref[] {
  const idx = list.findIndex((w) => w.id === id);
  if (idx === -1) return list;
  const target = idx + dir;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(idx, 1);
  next.splice(target, 0, item);
  return next;
}

export function toggleDashboardWidget(
  list: DashboardWidgetPref[],
  id: DashboardWidgetId,
): DashboardWidgetPref[] {
  return list.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
}
