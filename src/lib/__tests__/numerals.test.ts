import { afterEach, describe, expect, it } from "vitest";
import { normalizeDigits, setNumeralPreference, toLocalizedDigits } from "../numerals";
import { formatCurrency } from "../utils";

afterEach(() => {
  setNumeralPreference("latin");
});

describe("numerals utilities", () => {
  it("normalizes Arabic-Indic, Persian digits, and Arabic separators", () => {
    expect(normalizeDigits("١٢٣٤٥")).toBe("12345");
    expect(normalizeDigits("۱۲۳٬۴۵۶٫۷۸")).toBe("123456.78");
    expect(normalizeDigits("coffee ٨٥.٥")).toBe("coffee 85.5");
    expect(normalizeDigits("")).toBe("");
  });

  it("localizes digits when Arabic numeral preference is active", () => {
    expect(toLocalizedDigits("1,250.50", "latin")).toBe("1,250.50");
    expect(toLocalizedDigits("1,250.50", "arabic")).toBe("١,٢٥٠.٥٠");

    setNumeralPreference("latin");
    expect(formatCurrency(1234.5, "EGP")).toBe("EGP 1,234.50");

    setNumeralPreference("arabic");
    expect(formatCurrency(1234.5, "EGP")).toBe("EGP ١,٢٣٤.٥٠");
  });
});
