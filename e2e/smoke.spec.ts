import { expect, test } from "@playwright/test";
import { ensureOnboarded } from "./helpers";

test.describe("Walleteer smoke tests", () => {
  test("completes first-time onboarding with sample data", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await expect(page.getByTestId("onboarding-demo-btn")).toBeVisible({ timeout: 10_000 });
    await page.getByTestId("onboarding-demo-btn").click();
    await expect(page.locator("header h1")).toBeVisible({ timeout: 10_000 });

    expect(errors).toEqual([]);
  });

  test("navigates all lazy screens without page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await ensureOnboarded(page);

    const routes = [
      "accounts",
      "transactions",
      "commitments",
      "budgets",
      "investments",
      "settings",
    ];
    for (const route of routes) {
      await page.goto(`/#${route}`);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("header h1")).toBeVisible();
    }

    expect(errors).toEqual([]);
  });

  test("adds a transaction via Quick Add and sees it in virtualized history", async ({ page }) => {
    await page.goto("/");
    await ensureOnboarded(page);
    await page
      .locator(
        'header button[aria-label="Add Transaction"], header button[aria-label="إضافة معاملة"]',
      )
      .first()
      .click();

    const amountInput = page.locator('input[placeholder="0"]');
    await amountInput.waitFor({ state: "visible" });
    await amountInput.fill("85");

    const noteInput = page.locator('input[placeholder*="Lunch"], input[placeholder*="غداء"]');
    await noteInput.fill("E2E Espresso");

    await page.locator('button[type="submit"]').click();

    await page.goto("/#transactions");
    await expect(page.getByText("E2E Espresso")).toBeVisible({ timeout: 10_000 });
  });

  test("toggles language and updates document dir to rtl", async ({ page }) => {
    await page.goto("/");
    await ensureOnboarded(page);
    const initialDir = await page.evaluate(() => document.documentElement.dir);

    await page
      .locator(
        'header button[aria-label="التبديل إلى العربية"], header button[aria-label="Switch to English"]',
      )
      .click();

    const toggledDir = await page.evaluate(() => document.documentElement.dir);
    expect(toggledDir).not.toBe(initialDir);
    expect(["rtl", "ltr"]).toContain(toggledDir);
  });
});
