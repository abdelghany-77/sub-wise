import { Pencil, Trash2, Coins } from "lucide-react";
import { formatCurrency, cn } from "../../lib/utils";
import { CATEGORY_COLORS, type Budget, type CustomCategory } from "../../types";
import { useT, translateCategory } from "../../lib/i18n";
import {
  RING_CIRCUMFERENCE,
  RING_RADIUS,
  TONES,
  getTone,
  type Tone,
} from "./budgetUtils";

function BudgetRing({
  pct,
  tone,
  label: ariaLabel,
}: {
  pct: number;
  tone: Tone;
  label: string;
}) {
  const clamped = Math.min(Math.max(pct, 0), 100);
  const label = pct > 999 ? "999+" : `${Math.round(pct)}`;
  return (
    <div
      className="relative w-11 h-11 flex-shrink-0"
      role="img"
      aria-label={ariaLabel}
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
          className={cn("transition-all duration-500", TONES[tone].stroke)}
        />
      </svg>
      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center text-[10px] font-bold font-mono ltr-nums",
          TONES[tone].text,
        )}
      >
        {label}%
      </span>
    </div>
  );
}

interface BudgetCardProps {
  budget: Budget;
  spent: number;
  pct: number;
  remaining: number;
  missingRate: boolean;
  remainingDays: number;
  customCategories: CustomCategory[];
  privacyMode: boolean;
  onEdit: (b: Budget) => void;
  onDelete: (id: string) => void;
}

export function BudgetCard({
  budget: b,
  spent,
  pct,
  remaining,
  missingRate,
  remainingDays,
  customCategories,
  privacyMode,
  onEdit,
  onDelete,
}: BudgetCardProps) {
  const { tr, lang } = useT();
  const blur = privacyMode && "privacy-blur";

  const tone = getTone(pct);
  const isOver = !missingRate && spent > b.limit;
  const customColor = customCategories.find((c) => c.name === b.category)?.color;
  const catColor = customColor ?? CATEGORY_COLORS[b.category] ?? "#94a3b8";
  const perDay =
    !missingRate && !isOver && remaining > 0
      ? remaining / Math.max(1, remainingDays)
      : 0;
  const displayCat = translateCategory(b.category, lang);

  return (
    <div
      className={cn(
        "glass-card-hover group p-3 rounded-xl flex items-center gap-3",
        isOver && "!border-rose-500/30",
      )}
    >
      <BudgetRing
        pct={pct}
        tone={tone}
        label={tr(
          `${displayCat} budget, ${Math.round(pct)}% used`,
          `ميزانية ${displayCat}، مستخدم ${Math.round(pct)}%`,
        )}
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: catColor }}
          />
          <p className="text-sm font-semibold text-white truncate">{displayCat}</p>
          {b.deductFromNetWorth && (
            <span
              title={tr(
                "Auto-deducts from Net Worth",
                "يُخصم تلقائياً من صافي الثروة",
              )}
              className="flex-shrink-0 text-blue-400"
            >
              <Coins
                size={12}
                aria-label={tr(
                  "Auto-deducts from Net Worth",
                  "يُخصم تلقائياً من صافي الثروة",
                )}
              />
            </span>
          )}
        </div>
        <p
          className={cn(
            "text-sm font-bold font-mono mt-0.5 break-words leading-snug",
            missingRate
              ? "text-amber-300"
              : isOver
                ? "text-rose-400"
                : "text-white/90",
            blur,
          )}
        >
          {missingRate ? (
            tr(`Missing ${b.currency} rate`, `سعر صرف ${b.currency} غير محدد`)
          ) : isOver ? (
            <>
              <span className="ltr-nums">
                {formatCurrency(-remaining, b.currency)}
              </span>{" "}
              {tr("over", "زيادة")}
            </>
          ) : (
            <>
              <span className="ltr-nums">
                {formatCurrency(remaining, b.currency)}
              </span>{" "}
              {tr("left", "متبقي")}
            </>
          )}
        </p>
        <p
          className={cn(
            "text-[11px] text-white/40 font-mono break-words leading-snug",
            blur,
          )}
        >
          {missingRate ? (
            <>
              {tr("Limit", "الحد")}{" "}
              <span className="ltr-nums">{formatCurrency(b.limit, b.currency)}</span>{" "}
              · {tr("Set rate in Accounts", "حدد السعر في الحسابات")}
            </>
          ) : (
            <>
              <span className="ltr-nums">
                {formatCurrency(spent, b.currency)} / {formatCurrency(b.limit, b.currency)}
              </span>
              {perDay > 0 && (
                <>
                  {" · "}
                  <span className="ltr-nums">
                    {formatCurrency(perDay, b.currency)}
                  </span>
                  {tr("/day", "/يوم")}
                </>
              )}
            </>
          )}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center flex-shrink-0 gap-0.5">
        <button
          type="button"
          aria-label={tr(`Edit ${displayCat} budget`, `تعديل ميزانية ${displayCat}`)}
          onClick={() => onEdit(b)}
          className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-white/40 sm:text-white/30 hover:text-blue-400 hover:bg-blue-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 sm:group-hover:text-white/50 transition-all"
        >
          <Pencil size={14} />
        </button>
        <button
          type="button"
          aria-label={tr(`Delete ${displayCat} budget`, `حذف ميزانية ${displayCat}`)}
          onClick={() => onDelete(b.id)}
          className="h-10 w-10 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-white/40 sm:text-white/30 hover:text-rose-400 hover:bg-rose-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 sm:group-hover:text-white/50 transition-all"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}
