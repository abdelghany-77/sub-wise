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
  blue: "bg-blue-500/15 text-blue-400",
  violet: "bg-violet-500/15 text-violet-400",
  amber: "bg-amber-500/15 text-amber-400",
  sky: "bg-sky-500/15 text-sky-400",
  emerald: "bg-emerald-500/15 text-emerald-400",
  rose: "bg-rose-500/15 text-rose-400",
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
        <h3 className={cn("text-sm font-semibold text-white", titleClassName)}>
          {title}
        </h3>
        <p className="text-xs text-white/40 leading-snug">{description}</p>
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
        "relative w-11 h-6 rounded-full flex-shrink-0 transition-colors duration-200",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827]",
        checked ? "bg-blue-600" : "bg-white/15 hover:bg-white/20",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200",
          checked && "translate-x-5",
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
      className="group flex items-center gap-3 p-3.5 rounded-xl text-left bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] hover:border-white/[0.16] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50"
    >
      <div
        className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105",
          TINTS[tint],
        )}
      >
        <Icon size={18} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">{title}</p>
        <p className="text-xs text-white/40 leading-snug">{description}</p>
      </div>
    </button>
  );
}
