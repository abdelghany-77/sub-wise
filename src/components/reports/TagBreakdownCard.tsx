import { Hash } from "lucide-react";
import { Card } from "../ui/Card";
import { cn, formatCurrency } from "../../lib/utils";
import { useT } from "../../lib/i18n";

interface TagBreakdownCardProps {
  rows: Array<{ tag: string; amount: number; count: number }>;
  totalExpenses: number;
  currency: string;
  privacyMode: boolean;
}

export function TagBreakdownCard({
  rows,
  totalExpenses,
  currency,
  privacyMode,
}: TagBreakdownCardProps) {
  const { tr } = useT();
  if (rows.length === 0) return null;

  return (
    <Card padding="sm" className="p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
          <Hash size={14} className="text-accent" />
          <span>{tr("Spending by Tag / Project", "المصروفات حسب الوسوم والمشاريع")}</span>
        </h3>
        <span className="text-[11px] text-muted ltr-nums">{rows.length}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {rows.slice(0, 9).map((row) => {
          const pct =
            totalExpenses > 0 ? Math.min(100, Math.round((row.amount / totalExpenses) * 100)) : 0;
          return (
            <div
              key={row.tag}
              className="p-3 rounded-xl bg-ink/[0.04] border border-border space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-accent truncate">#{row.tag}</span>
                <span
                  className={cn(
                    "font-mono font-bold text-ink ltr-nums",
                    privacyMode && "privacy-blur",
                  )}
                >
                  {formatCurrency(row.amount, currency)}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-bg overflow-hidden">
                <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-[10px] text-muted ltr-nums">
                {row.count} {tr(row.count === 1 ? "tx" : "txs", "حركة")} · {pct}%
              </p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
