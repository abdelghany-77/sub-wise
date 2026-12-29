import { cn } from "../../lib/utils";

interface ProgressProps {
  /** Percentage between 0 and 100 */
  value: number;
  /** Semantic color tone; defaults to "auto" (accent <=70, warn 71-85, down >85) */
  tone?: "auto" | "default" | "up" | "warn" | "down" | "info";
  /** Override color rule */
  className?: string;
}

const FILL_CLASS: Record<Exclude<NonNullable<ProgressProps["tone"]>, "auto">, string> = {
  default: "bg-accent",
  up: "bg-up",
  warn: "bg-warn",
  down: "bg-down",
  info: "bg-info",
};

export function Progress({ value, tone = "auto", className }: ProgressProps) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const resolvedTone =
    tone === "auto" ? (clamped > 85 ? "down" : clamped > 70 ? "warn" : "default") : tone;

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        "w-full h-[6px] rounded-full bg-surface border border-border/50 overflow-hidden",
        className,
      )}
    >
      <div
        className={cn("h-full rounded-full transition-all duration-300", FILL_CLASS[resolvedTone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
