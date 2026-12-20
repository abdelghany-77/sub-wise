import { expect, test } from "@playwright/test";
import { ensureOnboarded } from "./helpers";

test.describe("Walleteer themes", () => {
  test("switches between light, dark, amoled, and system without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await ensureOnboarded(page);
    await page.goto("/#settings");

    await page.getByRole("button", { name: /^(Light|فاتح)$/ }).click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("light");

    await page.getByRole("button", { name: /^(Dark|داكن)$/ }).click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("dark");

    await page.getByRole("button", { name: /^(AMOLED|أسود)$/ }).click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("amoled");

    await page.getByRole("button", { name: /^(System|النظام)$/ }).click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toMatch(/^(light|dark)$/);

    for (const route of ["dashboard", "accounts", "transactions", "budgets", "investments"]) {
      await page.goto(`/#${route}`);
      await expect(page.locator("main")).toBeVisible();
    }

    expect(errors).toEqual([]);
  });
});
