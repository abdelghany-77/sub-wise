import React from "react";
import { cn } from "../../lib/utils";

interface ListRowProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  leading?: React.ReactNode;
  value?: React.ReactNode;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

export function ListRow({
  title,
  subtitle,
  leading,
  value,
  onClick,
  ariaLabel,
  className,
}: ListRowProps) {
  const sharedClasses = cn(
    "w-full bg-card border border-border rounded-card px-4 py-3 min-h-[56px] flex items-center gap-3 text-start transition-colors duration-150",
    onClick && "hover:border-accent/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer",
    className,
  );

  const inner = (
    <>
      {leading && <div className="flex-shrink-0">{leading}</div>}
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-ink truncate">{title}</div>
        {subtitle && (
          <div className="text-xs text-muted truncate mt-0.5">{subtitle}</div>
        )}
      </div>
      {value && <div className="flex-shrink-0 text-end ms-auto">{value}</div>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={sharedClasses}
      >
        {inner}
      </button>
    );
  }

  return <div className={sharedClasses}>{inner}</div>;
}
