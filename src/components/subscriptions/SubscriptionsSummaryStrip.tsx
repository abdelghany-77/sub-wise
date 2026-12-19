import { CalendarClock, TrendingDown, TrendingUp, Scale } from "lucide-react";
import { Card } from "../ui/Card";
import { formatCurrency, cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";

interface SubscriptionsStats {
  outflow: number;
  inflow: number;
  net: number;
  expenseCount: number;
  incomeCount: number;
  dueSoonCount: number;
  overdueCount: number;
  dueSoonTotal: number;
}

interface SubscriptionsSummaryStripProps {
  stats: SubscriptionsStats;
  blur: string | false;
}

export function SubscriptionsSummaryStrip({ stats, blur }: SubscriptionsSummaryStripProps) {
  const { tr } = useT();
  const netPositive = stats.net >= 0;

  return (
    <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
      <Card padding="sm" className="!p-3.5 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-white/55 font-medium truncate">
            {tr("Outflow / mo", "مصروف شهري")}
          </span>
          <TrendingDown size={14} className="text-rose-400 flex-shrink-0" />
        </div>
        <p
          className={cn(
            "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-rose-300 leading-snug",
            blur,
          )}
        >
          {formatCurrency(stats.outflow, "EGP")}
        </p>
        <p className="text-xs text-white/45 break-words leading-snug">
          {tr(`${stats.expenseCount} active`, `${stats.expenseCount} نشط`)} ·{" "}
          <span className={cn("ltr-nums", blur || undefined)}>
            {formatCurrency(stats.outflow * 12, "EGP")}
          </span>{" "}
          {tr("/ yr", "/ سنة")}
        </p>
      </Card>

      <Card padding="sm" className="!p-3.5 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-white/55 font-medium truncate">
            {tr("Inflow / mo", "دخل شهري")}
          </span>
          <TrendingUp size={14} className="text-emerald-400 flex-shrink-0" />
        </div>
        <p
          className={cn(
            "text-lg sm:text-xl font-bold tabular-nums ltr-nums text-emerald-300 leading-snug",
            blur,
          )}
        >
          {formatCurrency(stats.inflow, "EGP")}
        </p>
        <p className="text-xs text-white/45 truncate">
          {tr(
            `${stats.incomeCount} active stream${stats.incomeCount === 1 ? "" : "s"}`,
            `${stats.incomeCount} مصدر دخل نشط`,
          )}
        </p>
      </Card>

      <Card padding="sm" className="!p-3.5 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-white/55 font-medium truncate">
            {tr("Net / mo", "الصافي الشهري")}
          </span>
          <Scale size={14} className="text-white/45 flex-shrink-0" />
        </div>
        <p
          className={cn(
            "text-lg sm:text-xl font-bold tabular-nums ltr-nums leading-snug",
            netPositive ? "text-emerald-300" : "text-rose-300",
            blur,
          )}
        >
          {netPositive ? "+" : "-"}
          {formatCurrency(stats.net, "EGP")}
        </p>
        <p className="text-xs text-white/45 truncate">
          {tr("Recurring inflow − outflow", "الدخل المتكرر − المصاريف")}
        </p>
      </Card>

      <Card
        padding="sm"
        className={cn(
          "!p-3.5 min-w-0 space-y-1",
          stats.overdueCount > 0
            ? "border-rose-500/25"
            : stats.dueSoonCount > 0
              ? "border-amber-500/20"
              : "",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium truncate text-amber-300/90">
            {tr("Due ≤ 7 days", "خلال 7 أيام")}
          </span>
          <CalendarClock size={14} className="text-amber-400 flex-shrink-0" />
        </div>
        <p className="text-lg sm:text-xl font-bold text-[#F5F7FA] break-words leading-snug">
          <span className="tabular-nums ltr-nums">{stats.dueSoonCount}</span>
          <span className="text-xs text-white/50 font-normal">
            {" "}
            {tr(`bill${stats.dueSoonCount === 1 ? "" : "s"}`, "فاتورة")}
          </span>
          {stats.overdueCount > 0 && (
            <span className="text-xs text-rose-300 font-semibold">
              {" "}
              · {tr(`${stats.overdueCount} overdue`, `${stats.overdueCount} متأخرة`)}
            </span>
          )}
        </p>
        <p
          className={cn(
            "text-[13px] font-semibold text-amber-300/90 ltr-nums break-words leading-snug",
            blur,
          )}
        >
          {formatCurrency(stats.dueSoonTotal, "EGP")}
        </p>
      </Card>
    </div>
  );
}
