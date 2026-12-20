import { describe, expect, it } from "vitest";
import { DEFAULT_DASHBOARD_LAYOUT } from "../../../store/defaults";
import type { DashboardWidgetId, DashboardWidgetPref } from "../../../store/types";
import {
  moveDashboardWidget,
  resolveDashboardLayout,
  toggleDashboardWidget,
} from "../dashboardLayoutUtils";

describe("dashboardLayoutUtils", () => {
  it("returns default layout when saved is undefined", () => {
    expect(resolveDashboardLayout(undefined)).toEqual(DEFAULT_DASHBOARD_LAYOUT);
  });

  it("preserves custom order & visibility and appends missing widgets", () => {
    const saved: DashboardWidgetPref[] = [
      { id: "insights", visible: false },
      { id: "overview", visible: true },
    ];
    const resolved = resolveDashboardLayout(saved);
    expect(resolved[0]).toEqual({ id: "insights", visible: false });
    expect(resolved[1]).toEqual({ id: "overview", visible: true });
    expect(resolved).toHaveLength(DEFAULT_DASHBOARD_LAYOUT.length);
    for (const def of DEFAULT_DASHBOARD_LAYOUT) {
      expect(resolved.some((w) => w.id === def.id)).toBe(true);
    }
  });

  it("filters out unknown widget IDs and deduplicates known IDs", () => {
    const saved: DashboardWidgetPref[] = [
      { id: "unknown_widget" as DashboardWidgetId, visible: true },
      { id: "overview", visible: false },
      { id: "overview", visible: true },
    ];
    const resolved = resolveDashboardLayout(saved);
    expect(resolved[0]).toEqual({ id: "overview", visible: false });
    expect(resolved.filter((w) => w.id === "overview")).toHaveLength(1);
    expect(resolved).toHaveLength(DEFAULT_DASHBOARD_LAYOUT.length);
  });

  it("moves widgets up and down within bounds", () => {
    const base = resolveDashboardLayout();
    expect(moveDashboardWidget(base, base[0].id, -1)).toEqual(base);
    expect(moveDashboardWidget(base, base[base.length - 1].id, 1)).toEqual(base);

    const moved = moveDashboardWidget(base, "insights", -1);
    const oldIdx = base.findIndex((w) => w.id === "insights");
    const newIdx = moved.findIndex((w) => w.id === "insights");
    expect(newIdx).toBe(oldIdx - 1);
  });

  it("toggles visibility for the specified widget", () => {
    const base = resolveDashboardLayout();
    const toggled = toggleDashboardWidget(base, "insights");
    expect(toggled.find((w) => w.id === "insights")?.visible).toBe(false);
    expect(toggled.find((w) => w.id === "overview")?.visible).toBe(true);
  });
});
