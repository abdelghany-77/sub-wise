// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { MainContent } from "../MainContent";
import { useStore } from "../../../store/useStore";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
});

afterEach(() => {
  cleanup();
});

describe("MainContent lazy screens", () => {
  it("resolves lazy AccountsPanel past Suspense fallback", async () => {
    useStore.setState({
      accounts: [
        {
          id: "acc-lazy-1",
          name: "Main Checking Account",
          type: "bank",
          balance: 25000,
          currency: "EGP",
          color: "#3B82F6",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      settings: {
        ...useStore.getState().settings,
        language: "en",
      },
    });

    render(<MainContent page="accounts" onChangePage={() => {}} onOpenQuickAdd={() => {}} />);

    expect(
      await screen.findByText("Main Checking Account", undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
  });
});
