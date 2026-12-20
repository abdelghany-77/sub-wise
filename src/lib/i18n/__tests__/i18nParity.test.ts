import { describe, expect, it } from "vitest";
import { AR, EN, translateAccountType, translateCategory, translateVerdict } from "../index";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type AccountType } from "../../../types";

describe("i18n parity", () => {
  it("has identical key sets in EN and AR with no empty values", () => {
    const enKeys = Object.keys(EN).sort();
    const arKeys = Object.keys(AR).sort();
    expect(arKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(EN[key].trim().length, `EN[${key}]`).toBeGreaterThan(0);
      expect(AR[key].trim().length, `AR[${key}]`).toBeGreaterThan(0);
    }
  });

  it("translates all categories, account types, and verdicts into Arabic", () => {
    for (const cat of [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]) {
      const ar = translateCategory(cat, "ar");
      expect(ar.trim().length, cat).toBeGreaterThan(0);
      expect(ar, `Missing Arabic translation for ${cat}`).not.toBe(cat);
    }

    const types: AccountType[] = [
      "bank",
      "wallet",
      "debit_card",
      "card",
      "cash",
      "savings",
      "investment",
    ];
    for (const t of types) {
      const ar = translateAccountType(t, "ar");
      expect(ar.trim().length, t).toBeGreaterThan(0);
      expect(ar).not.toBe(t);
    }

    for (const v of ["strong_buy", "accumulate", "hold", "take_profit", "sell"] as const) {
      expect(translateVerdict(v, "ar").trim().length).toBeGreaterThan(0);
    }
  });
});
