// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OnboardingFlow } from "../OnboardingFlow";
import { useStore } from "../../../store/useStore";

beforeEach(() => {
  useStore.setState({
    accounts: [],
    transactions: [],
    recurring: [],
    ious: [],
    isDemoData: false,
    settings: {
      ...useStore.getState().settings,
      language: "en",
      defaultCurrency: "EGP",
      onboardingCompleted: false,
      pinHash: null,
    },
  });
});

afterEach(() => {
  cleanup();
});

describe("OnboardingFlow", () => {
  it("loads sample demo data when user clicks Explore with sample data", async () => {
    const user = userEvent.setup();
    render(<OnboardingFlow />);

    await user.click(screen.getByTestId("onboarding-demo-btn"));

    const state = useStore.getState();
    expect(state.isDemoData).toBe(true);
    expect(state.settings.onboardingCompleted).toBe(true);
    expect(state.accounts.length).toBeGreaterThan(0);
    expect(state.transactions.length).toBeGreaterThan(0);
  });

  it("creates user account and completes onboarding when skipping PIN", async () => {
    const user = userEvent.setup();
    render(<OnboardingFlow />);

    // Step 0 -> Step 1 (Currency)
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await user.click(screen.getByRole("button", { name: "USD" }));

    // Step 1 -> Step 2 (Account)
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    const balanceInput = screen.getByPlaceholderText("0");
    await user.clear(balanceInput);
    await user.type(balanceInput, "250");

    // Step 2 -> Step 3 (Optional PIN)
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await user.click(screen.getByRole("button", { name: /Skip/i }));

    const state = useStore.getState();
    expect(state.settings.onboardingCompleted).toBe(true);
    expect(state.settings.defaultCurrency).toBe("USD");
    expect(state.isDemoData).toBe(false);
    expect(state.accounts).toHaveLength(1);
    expect(state.accounts[0].balance).toBe(250);
    expect(state.accounts[0].currency).toBe("USD");
  });
});
