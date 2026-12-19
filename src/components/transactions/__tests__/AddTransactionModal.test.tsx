// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddTransactionModal } from "../AddTransactionModal";
import { useStore } from "../../../store/useStore";

beforeEach(() => {
  useStore.setState({
    accounts: [
      {
        id: "acc-1",
        name: "Main Cash",
        type: "cash",
        balance: 1000,
        currency: "EGP",
        color: "#3B82F6",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ],
    transactions: [],
    customCategories: [],
    settings: {
      ...useStore.getState().settings,
      language: "en",
    },
  });
});

afterEach(() => {
  cleanup();
});

describe("AddTransactionModal", () => {
  it("submits a new expense and updates account balance", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<AddTransactionModal autoOpen onClose={onClose} />);

    const amountInput = screen.getByPlaceholderText("0");
    await user.clear(amountInput);
    await user.type(amountInput, "125");

    const noteInput = screen.getByPlaceholderText(/Lunch at Arkan/i);
    await user.type(noteInput, "Coffee Beans");

    const submitBtn = document.body.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitBtn).toBeTruthy();
    await user.click(submitBtn);

    const state = useStore.getState();
    expect(state.transactions).toHaveLength(1);
    expect(state.transactions[0].amount).toBe(125);
    expect(state.transactions[0].note).toBe("Coffee Beans");
    expect(state.accounts[0].balance).toBe(875);
  });
});
