import React from "react";
import { cn } from "../../lib/utils";

interface Props extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  glass?: boolean;
  hover?: boolean;
  glow?: "violet" | "income" | "expense" | false;
  padding?: "none" | "sm" | "md" | "lg";
  surface?: "card" | "recessed";
}

export function Card({
  children,
  className,
  glass = true,
  hover = false,
  padding = "md",
  surface = "card",
  ...props
}: Props) {
  return (
    <div
      className={cn(
        glass &&
          (surface === "recessed"
            ? "bg-surface border border-border rounded-card"
            : "bg-card border border-border rounded-card shadow-card"),
        hover &&
          "transition-colors duration-150 hover:border-border-strong hover:bg-card-elevated/40 cursor-pointer",
        padding === "sm" && "p-3.5 sm:p-4",
        padding === "md" && "p-4 sm:p-[18px]",
        padding === "lg" && "p-[18px] sm:p-5",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
