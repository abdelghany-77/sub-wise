// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { TransactionHistory } from "../TransactionHistory";
import { useStore } from "../../../store/useStore";
import { EXPENSE_CATEGORIES, type Transaction } from "../../../types";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }

  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get() {
      return 600;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get() {
      return 600;
    },
  });
  HTMLElement.prototype.getBoundingClientRect = function () {
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      bottom: 600,
      right: 800,
      width: 800,
      height: 600,
      toJSON: () => ({}),
    };
  };
});

afterEach(() => {
  cleanup();
});

describe("TransactionHistory virtualization", () => {
  it("renders only a virtualized window when given 2,000 transactions", () => {
    const acc = {
      id: "acc-virt-1",
      name: "Cash Wallet",
      type: "cash" as const,
      balance: 10000,
      currency: "EGP",
      color: "#3B82F6",
      createdAt: "2026-01-01T00:00:00.000Z",
    };

    const transactions: Transaction[] = Array.from({ length: 2000 }, (_, i) => ({
      id: `tx-virt-${i}`,
      type: "expense",
      amount: 10 + (i % 50),
      category: EXPENSE_CATEGORIES[i % EXPENSE_CATEGORIES.length],
      note: `Virtualized Tx #${i + 1}`,
      date: `2026-0${(i % 9) + 1}-${String((i % 28) + 1).padStart(2, "0")}`,
      accountId: acc.id,
      createdAt: "2026-01-01T00:00:00.000Z",
    }));

    useStore.setState({
      accounts: [acc],
      transactions,
      customCategories: [],
      settings: {
        ...useStore.getState().settings,
        language: "en",
      },
    });

    const { container } = render(<TransactionHistory />);

    expect(screen.getByText(/Showing 2000 transactions/i)).toBeInTheDocument();

    const rows = container.querySelectorAll('[data-testid="tx-row"]');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(60);
  });
});
