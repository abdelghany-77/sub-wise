import { describe, expect, it } from "vitest";
import { migrateWealthState } from "../migrations";
import { DEFAULT_DASHBOARD_LAYOUT } from "../defaults";

describe("migrateWealthState v4 -> v5", () => {
  it("adds theme, haptics, numerals, dashboardLayout, and marks existing users onboarded", () => {
    const v4State = {
      accounts: [{ id: "a1", balance: 500 }],
      transactions: [],
      settings: {
        defaultCurrency: "EGP",
        dateFormat: "MMM D, YYYY",
        weekStartsOn: "saturday",
        monthStartsOnDay: 1,
        notificationsEnabled: true,
        language: "ar",
        pinHash: null,
        autoLockOnResume: false,
        biometricCredentialId: null,
        showInvestmentsOnDashboard: true,
      },
    };

    const migrated = migrateWealthState(v4State, 4) as {
      settings: Record<string, unknown>;
    };

    expect(migrated.settings.onboardingCompleted).toBe(true);
    expect(migrated.settings.theme).toBe("dark");
    expect(migrated.settings.haptics).toBe(true);
    expect(migrated.settings.numerals).toBe("latin");
    expect(migrated.settings.language).toBe("ar");
    expect(migrated.settings.dashboardLayout).toEqual(DEFAULT_DASHBOARD_LAYOUT);
  });

  it("preserves explicit v5 settings values", () => {
    const v5State = {
      accounts: [],
      transactions: [],
      settings: {
        onboardingCompleted: false,
        theme: "amoled",
        haptics: false,
        numerals: "arabic",
        dashboardLayout: [{ id: "overview", visible: true }],
      },
    };

    const migrated = migrateWealthState(v5State, 5) as {
      settings: Record<string, unknown>;
    };

    expect(migrated.settings.onboardingCompleted).toBe(false);
    expect(migrated.settings.theme).toBe("amoled");
    expect(migrated.settings.haptics).toBe(false);
    expect(migrated.settings.numerals).toBe("arabic");
    expect(migrated.settings.dashboardLayout).toEqual([{ id: "overview", visible: true }]);
  });
});
