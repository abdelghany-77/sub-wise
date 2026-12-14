import React from "react";
import { cn } from "../../lib/utils";

interface SectionTitleProps {
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function SectionTitle({ children, action, className }: SectionTitleProps) {
  return (
    <div className={cn("flex items-center justify-between gap-2", className)}>
      <h3 className="text-xs font-bold uppercase tracking-wider text-muted truncate">
        {children}
      </h3>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
