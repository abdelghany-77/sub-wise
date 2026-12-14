import { cn } from "../../lib/utils";

interface ProgressProps {
  /** Percentage between 0 and 100 */
  value: number;
  /** Override color rule; by default uses accent <=85% and down >85% */
  className?: string;
}

export function Progress({ value, className }: ProgressProps) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const isDanger = clamped > 85;

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        "w-full h-[6px] rounded-full bg-border overflow-hidden",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-300",
          isDanger ? "bg-down" : "bg-accent",
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
