import type { ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, Scale } from "lucide-react";
import { Card } from "../ui/Card";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import { MoneyValue } from "./IouRowCard";

interface KpiProps {
  label: string;
  hint?: string;
  icon: ReactNode;
  iconClass: string;
  borderClass?: string;
  className?: string;
  title?: string;
  children: ReactNode;
}

function Kpi({
  label,
  hint,
  icon,
  iconClass,
  borderClass,
  className,
  title,
  children,
}: KpiProps) {
  return (
    <Card
      padding="sm"
      className={cn("p-2.5 sm:p-3.5 min-w-0", borderClass, className)}
      title={title}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="stat-label !tracking-wider text-[10px] sm:text-[11px] truncate">
          {label}
          {hint && (
            <span className="hidden lg:inline normal-case tracking-normal">
              {" "}
              · {hint}
            </span>
          )}
        </span>
        <span
          className={cn(
            "w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0",
            iconClass,
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <p className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums ltr-nums break-words leading-snug">
        {children}
      </p>
    </Card>
  );
}

interface IouSummaryRowProps {
  totalLent: number;
  totalBorrowed: number;
  net: number;
  blur: string | false;
}

export function IouSummaryRow({
  totalLent,
  totalBorrowed,
  net,
  blur,
}: IouSummaryRowProps) {
  const { tr } = useT();
  const netTone =
    net > 0 ? "text-emerald-400" : net < 0 ? "text-rose-400" : "text-white/70";

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
      <Kpi
        label={tr("Lent", "أقرضت")}
        hint={tr("others owe you", "لك عند الآخرين")}
        icon={<ArrowUpRight size={14} />}
        iconClass="bg-emerald-500/20 text-emerald-400"
        borderClass="border-emerald-500/20"
        title={tr("Pending money others owe you", "المبالغ المعلقة التي لك عند الآخرين")}
      >
        <span className={cn("text-emerald-400 ltr-nums", blur)}>
          {totalLent > 0 && "+"}
          <MoneyValue value={totalLent} />
        </span>
      </Kpi>
      <Kpi
        label={tr("Borrowed", "اقترضت")}
        hint={tr("you owe", "عليك للآخرين")}
        icon={<ArrowDownLeft size={14} />}
        iconClass="bg-rose-500/20 text-rose-400"
        borderClass="border-rose-500/20"
        title={tr("Pending money you owe others", "المبالغ المعلقة التي عليك للآخرين")}
      >
        <span className={cn("text-rose-400 ltr-nums", blur)}>
          {totalBorrowed > 0 && "-"}
          <MoneyValue value={totalBorrowed} />
        </span>
      </Kpi>
      <Kpi
        label={tr("Net", "الصافي")}
        icon={<Scale size={14} />}
        iconClass="bg-blue-500/20 text-blue-400"
        className="col-span-2 sm:col-span-1"
        title={tr(
          "Net position = lent − borrowed (pending only)",
          "صافي المركز = لك − عليك (المعلق فقط)",
        )}
      >
        <span className={cn("ltr-nums", netTone, blur)}>
          {net > 0 && "+"}
          {net < 0 && "-"}
          <MoneyValue value={net} />
        </span>
      </Kpi>
    </div>
  );
}
