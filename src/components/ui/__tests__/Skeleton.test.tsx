// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PageSkeleton, Skeleton } from "../Skeleton";

afterEach(() => {
  cleanup();
});

describe("Skeleton", () => {
  it("renders Skeleton with aria-hidden and custom className", () => {
    const { container } = render(<Skeleton className="h-10 w-24" />);
    const el = container.firstElementChild;
    expect(el).toHaveAttribute("aria-hidden", "true");
    expect(el).toHaveClass("h-10", "w-24", "animate-pulse");
  });

  it("renders PageSkeleton with aria-busy=true", () => {
    const { container } = render(<PageSkeleton />);
    const root = container.firstElementChild;
    expect(root).toHaveAttribute("aria-busy", "true");
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(6);
  });
});
