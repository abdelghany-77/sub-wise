import React from "react";
import { cn } from "../../lib/utils";

interface Props extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  glass?: boolean;
  hover?: boolean;
  glow?: "violet" | "income" | "expense" | false;
  padding?: "none" | "sm" | "md" | "lg";
}

export function Card({
  children,
  className,
  glass = true,
  hover = false,
  padding = "md",
  ...props
}: Props) {
  return (
    <div
      className={cn(
        glass && "bg-card border border-border rounded-card",
        hover && "transition-colors duration-150 hover:border-accent/50 cursor-pointer",
        padding === "sm" && "p-4",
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
