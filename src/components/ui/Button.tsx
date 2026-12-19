import React from "react";
import { cn } from "../../lib/utils";

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "income" | "expense";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  icon,
  iconRight,
  className,
  disabled,
  ...props
}: Props) {
  const base =
    "inline-flex items-center justify-center gap-2 font-semibold rounded-xl min-h-[44px] transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50";

  const variants = {
    primary: "bg-accent hover:bg-accent/90 active:bg-accent/80 text-on-accent border border-accent",
    secondary:
      "bg-transparent hover:bg-accent/10 active:bg-accent/15 text-accent border border-accent",
    ghost: "bg-card hover:border-accent/50 text-ink border border-border",
    danger: "bg-down/15 hover:bg-down/25 text-down border border-down/30",
    income: "bg-up/15 hover:bg-up/25 text-up border border-up/30",
    expense: "bg-down/15 hover:bg-down/25 text-down border border-down/30",
  };

  const sizes = {
    sm: "px-3.5 py-2 text-xs sm:text-sm",
    md: "px-4 py-2.5 text-sm",
    lg: "px-5 py-3 text-base",
  };

  return (
    <button
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
      ) : (
        icon
      )}
      {children}
      {iconRight}
    </button>
  );
}
