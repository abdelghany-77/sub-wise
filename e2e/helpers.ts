import { expect, type Page } from "@playwright/test";

export async function ensureOnboarded(page: Page) {
  const demoBtn = page.getByTestId("onboarding-demo-btn");
  const headerTitle = page.locator("header h1");

  await Promise.race([
    demoBtn.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {}),
    headerTitle.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {}),
  ]);

  if (await demoBtn.isVisible().catch(() => false)) {
    await demoBtn.click();
  }
  await expect(headerTitle).toBeVisible({ timeout: 10_000 });
}
