import {
  Plus,
  Pencil,
  Trash2,
  CalendarClock,
  Check,
  Landmark,
} from "lucide-react";
import { formatCurrency, formatDate, cn } from "../../lib/utils";
import type { Account, SavingsGoal } from "../../types";
import { useT } from "../../lib/i18n";
import {
  DAYS_PER_MONTH,
  RING_CIRCUMFERENCE,
  RING_RADIUS,
  daysUntil,
  describeDays,
} from "./goalUtils";

function GoalRing({
  pct,
  color,
  complete,
  label,
}: {
  pct: number;
  color: string;
  complete: boolean;
  label: string;
}) {
  const clamped = Math.min(Math.max(pct, 0), 100);
  return (
    <div
      className="relative w-12 h-12 flex-shrink-0"
      role="img"
      aria-label={label}
    >
      <svg viewBox="0 0 40 40" className="w-full h-full -rotate-90">
        <circle
          cx="20"
          cy="20"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="4"
          className="stroke-white/[0.08]"
        />
        <circle
          cx="20"
          cy="20"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - clamped / 100)}
          stroke={complete ? "#34d399" : color}
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold font-mono text-white/90 ltr-nums">
        {complete ? (
          <Check size={16} className="text-emerald-400" />
        ) : (
          `${Math.floor(clamped)}%`
        )}
      </span>
    </div>
  );
}

interface GoalCardProps {
  goal: SavingsGoal;
  linkedAccount: Account | null | undefined;
  privacyMode: boolean;
  onEdit: (g: SavingsGoal) => void;
  onDelete: (id: string) => void;
  onContribute: (g: SavingsGoal) => void;
}

export function GoalCard({
  goal: g,
  linkedAccount: linkedAcc,
  privacyMode,
  onEdit,
  onDelete,
  onContribute,
}: GoalCardProps) {
  const { tr } = useT();
  const blur = privacyMode && "privacy-blur";

  const pct = g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0;
  const isComplete = g.currentAmount >= g.targetAmount;
  const days = daysUntil(g.deadline);
  const remaining = Math.max(0, g.targetAmount - g.currentAmount);
  const dayBadge = !isComplete && days !== null ? describeDays(days, tr) : null;
  const monthlyNeed =
    !isComplete && days !== null && days > 0
      ? remaining / Math.max(1, Math.ceil(days / DAYS_PER_MONTH))
      : null;

  return (
    <div
      className={cn(
        "glass-card-hover group p-3 flex flex-col gap-2.5",
        isComplete && "!border-emerald-500/30",
      )}
    >
      <div className="flex items-center gap-3">
        <GoalRing
          pct={pct}
          color={g.color}
          complete={isComplete}
          label={tr(
            `${g.name} savings progress, ${Math.floor(Math.min(pct, 100))}%`,
            `تقدم هدف ${g.name}، ${Math.floor(Math.min(pct, 100))}%`,
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: g.color }}
            />
            <p className="text-sm font-semibold text-white truncate">{g.name}</p>
          </div>
          <p
            className={cn(
              "text-sm font-bold font-mono tabular-nums ltr-nums mt-0.5 break-words leading-snug",
              blur,
            )}
            style={{ color: isComplete ? "#34d399" : g.color }}
          >
            {formatCurrency(g.currentAmount, g.currency)}
          </p>
          <p
            className={cn(
              "text-[11px] text-white/40 font-mono break-words leading-snug",
              blur,
            )}
          >
            {tr("of", "من")}{" "}
            <span className="ltr-nums">
              {formatCurrency(g.targetAmount, g.currency)}
            </span>
            {!isComplete && (
              <>
                {" · "}
                <span className="ltr-nums">
                  {formatCurrency(remaining, g.currency)}
                </span>{" "}
                {tr("to go", "متبقي")}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center flex-shrink-0 gap-0.5">
          <button
            type="button"
            aria-label={tr(`Edit ${g.name}`, `تعديل ${g.name}`)}
            onClick={() => onEdit(g)}
            className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-white/40 sm:text-white/30 hover:text-blue-400 hover:bg-blue-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 sm:group-hover:text-white/50 transition-all"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            aria-label={tr(`Delete ${g.name}`, `حذف ${g.name}`)}
            onClick={() => onDelete(g.id)}
            className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-white/40 sm:text-white/30 hover:text-rose-400 hover:bg-rose-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 sm:group-hover:text-white/50 transition-all"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-[11px]">
          {isComplete ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-emerald-500/15 text-emerald-400 border-emerald-500/25 font-medium">
              <Check size={11} /> {tr("Goal reached", "اكتمل الهدف")}
            </span>
          ) : (
            dayBadge && (
              <span
                title={g.deadline ? formatDate(g.deadline) : undefined}
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-medium",
                  dayBadge.tone,
                )}
              >
                <CalendarClock size={11} /> {dayBadge.text}
              </span>
            )
          )}
          {monthlyNeed !== null && (
            <span
              className={cn("text-white/50 font-mono whitespace-nowrap", blur)}
            >
              {tr("Needs", "يحتاج")}{" "}
              <span className="ltr-nums">
                {formatCurrency(monthlyNeed, g.currency)}
              </span>
              {tr("/mo", "/شهر")}
            </span>
          )}
          {!isComplete && days !== null && days < 0 && (
            <span className={cn("text-white/40", blur)}>
              <span className="ltr-nums">
                {formatCurrency(remaining, g.currency)}
              </span>{" "}
              {tr("still needed", "متبقي")}
            </span>
          )}
          {linkedAcc && (
            <span className="inline-flex items-center gap-1 text-white/30 truncate">
              <Landmark size={11} /> {linkedAcc.name}
            </span>
          )}
        </div>
        {!isComplete && (
          <button
            type="button"
            onClick={() => onContribute(g)}
            aria-label={tr(`Contribute to ${g.name}`, `إضافة مبلغ إلى ${g.name}`)}
            className="flex-shrink-0 inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.1] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 transition-all"
            style={{ color: g.color }}
          >
            <Plus size={13} /> {tr("Add funds", "إضافة مبلغ")}
          </button>
        )}
      </div>
    </div>
  );
}
