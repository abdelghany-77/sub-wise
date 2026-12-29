import type { LucideIcon } from "lucide-react";
import { Sliders, Database } from "lucide-react";
import { parseLocalDate, cn } from "../../../lib/utils";

export type TabId = "general" | "data";

export const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: "general", label: "Preferences", icon: Sliders },
  { id: "data", label: "Backup & Data", icon: Database },
];

export const DATE_FORMATS = [
  { value: "MMM D, YYYY", label: "MMM D, YYYY — Oct 5, 2026 (Default)" },
  { value: "MM/DD/YYYY", label: "MM/DD/YYYY (US)" },
  { value: "DD/MM/YYYY", label: "DD/MM/YYYY (UK/EU)" },
  { value: "YYYY-MM-DD", label: "YYYY-MM-DD (ISO)" },
];

export const WEEK_START_OPTIONS = [
  { value: "saturday", label: "Saturday (Middle East / Egypt)" },
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday (Standard)" },
];

export const MONTH_START_DAYS = Array.from({ length: 31 }, (_, i) => {
  const day = i + 1;
  const suffix =
    day === 1 || day === 21 || day === 31
      ? "st"
      : day === 2 || day === 22
        ? "nd"
        : day === 3 || day === 23
          ? "rd"
          : "th";
  let label = `${day}${suffix} of every month`;
  if (day === 1) label += " (Standard Calendar Month)";
  if (day >= 25 && day <= 28) label += " (Common Payday)";
  return { value: String(day), label };
});

export const TINTS = {
  blue: "bg-accent/12 text-accent border border-accent/25",
  violet: "bg-info/12 text-info border border-info/25",
  amber: "bg-warn/12 text-warn border border-warn/25",
  sky: "bg-info/12 text-info border border-info/25",
  emerald: "bg-up/12 text-up border border-up/25",
  rose: "bg-down/12 text-down border border-down/25",
} as const;

export function formatShortDate(dateStr: string): string {
  return parseLocalDate(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function describeBackupAge(iso: string | null): string {
  if (!iso) return "Never";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "Unknown";
  const days = Math.floor((Date.now() - time) / 864e5);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}

export function SectionHeader({
  icon: Icon,
  tint,
  title,
  description,
  titleClassName,
}: {
  icon: LucideIcon;
  tint: keyof typeof TINTS;
  title: string;
  description: string;
  titleClassName?: string;
}) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={cn(
          "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0",
          TINTS[tint],
        )}
      >
        <Icon size={17} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h3 className={cn("text-sm font-semibold text-ink", titleClassName)}>{title}</h3>
        <p className="text-xs text-muted leading-snug">{description}</p>
      </div>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  labelledBy,
}: {
  checked: boolean;
  onChange: () => void;
  labelledBy: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      onClick={onChange}
      className={cn(
        "relative w-11 h-6 rounded-full flex-shrink-0 transition-colors duration-200 border",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card",
        checked
          ? "bg-accent border-accent"
          : "bg-surface border-border-strong hover:bg-card-elevated",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 start-0.5 w-[18px] h-[18px] rounded-full bg-white shadow-sm transition-transform duration-200",
          checked && "ltr:translate-x-5 rtl:-translate-x-5",
        )}
      />
    </button>
  );
}

export function ActionTile({
  icon: Icon,
  tint,
  title,
  description,
  onClick,
}: {
  icon: LucideIcon;
  tint: keyof typeof TINTS;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-3 p-3.5 rounded-xl text-start bg-surface border border-border hover:bg-card-elevated hover:border-border-strong transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <div
        className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors",
          TINTS[tint],
        )}
      >
        <Icon size={18} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="text-xs text-muted leading-snug">{description}</p>
      </div>
    </button>
  );
}
