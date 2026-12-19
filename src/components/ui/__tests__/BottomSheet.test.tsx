// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BottomSheet } from "../BottomSheet";
import { EmptyState } from "../EmptyState";

afterEach(() => {
  cleanup();
});

describe("BottomSheet", () => {
  it("renders dialog title and children when open and closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <BottomSheet isOpen onClose={onClose} title="Sheet Title">
        <p>Sheet content</p>
      </BottomSheet>,
    );

    expect(screen.getByRole("dialog", { name: "Sheet Title" })).toBeInTheDocument();
    expect(screen.getByText("Sheet content")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when close button is clicked", () => {
    const onClose = vi.fn();
    render(
      <BottomSheet isOpen onClose={onClose} title="Details" closeLabel="Dismiss">
        <span>Body</span>
      </BottomSheet>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("EmptyState", () => {
  it("renders title, description, and action", () => {
    render(
      <EmptyState
        title="No items"
        description="Add one to begin"
        action={<button type="button">Add Item</button>}
      />,
    );

    expect(screen.getByText("No items")).toBeInTheDocument();
    expect(screen.getByText("Add one to begin")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Item" })).toBeInTheDocument();
  });
});
