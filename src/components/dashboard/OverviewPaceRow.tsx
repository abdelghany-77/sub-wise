import { useState, type FormEvent } from "react";
import { Check, Edit3 } from "lucide-react";
import { Card } from "../ui/Card";
import { MoneyValue } from "../ui/MoneyValue";
import { Progress } from "../ui/Progress";
import { cn, normalizeDigits } from "../../lib/utils";
import { useT } from "../../lib/i18n";

interface OverviewPaceRowProps {
  liquidCash: number;
  hardAssets: number;
  mtdIncome: number;
  mtdExpenses: number;
  mtdNet: number;
  dailyAllowance: number;
  remainingDays: number;
  daysInMonth: number;
  spendPercent: number;
  status: string;
  hasNoBaseYet: boolean;
  monthlyBudgetTarget: number;
  onSaveMonthlyBudgetTarget: (val: number) => void;
  privacyMode: boolean;
}

export function OverviewPaceRow({
  liquidCash,
  hardAssets,
  mtdIncome,
  mtdExpenses,
  mtdNet,
  dailyAllowance,
  remainingDays,
  daysInMonth,
  spendPercent,
  status,
  hasNoBaseYet,
  monthlyBudgetTarget,
  onSaveMonthlyBudgetTarget,
  privacyMode,
}: OverviewPaceRowProps) {
  const { t, tr, isRtl } = useT();
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [tempBudget, setTempBudget] = useState(
    monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "",
  );

  const handleSaveBudget = (e: FormEvent) => {
    e.preventDefault();
    const val = parseFloat(normalizeDigits(tempBudget));
    if (!isNaN(val) && val >= 0) onSaveMonthlyBudgetTarget(val);
    setIsEditingTarget(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* Unified Overview Card: Liquid Cash, Savings, Cycle Inflow, Outflow & Net */}
      <Card className="lg:col-span-8 flex flex-col justify-between gap-4">
        <div className="grid grid-cols-1 xs:grid-cols-2 gap-4 pb-3.5 border-b border-border">
          <div className="min-w-0 space-y-1">
            <span className="text-[13px] font-medium text-muted block">
              {tr("Liquid Cash", "السيولة النقدية")}
            </span>
            <MoneyValue
              amount={liquidCash}
              currency="EGP"
              size="lg"
              privacyMode={privacyMode}
              className="font-bold text-ink"
            />
          </div>
          <div className="min-w-0 space-y-1 xs:border-s xs:border-border xs:ps-4">
            <span className="text-[13px] font-medium text-muted block">
              {tr("Savings", "الادخار")}
            </span>
            <MoneyValue
              amount={hardAssets}
              currency="EGP"
              size="lg"
              privacyMode={privacyMode}
              className="font-bold text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="flex items-center justify-between sm:block min-w-0">
            <span className="text-xs font-medium text-muted block">
              {tr("Cycle Inflow", "دخل الدورة")}
            </span>
            <div className="sm:mt-1">
              <MoneyValue
                amount={mtdIncome}
                currency="EGP"
                sign="+"
                size="md"
                privacyMode={privacyMode}
                className="font-bold text-up"
              />
            </div>
          </div>

          <div className="flex items-center justify-between sm:block min-w-0 sm:border-s sm:border-border sm:ps-4">
            <span className="text-xs font-medium text-muted block">
              {tr("Cycle Outflow", "مصروفات الدورة")}
            </span>
            <div className="sm:mt-1">
              <MoneyValue
                amount={mtdExpenses}
                currency="EGP"
                sign="-"
                size="md"
                privacyMode={privacyMode}
                className="font-bold text-down"
              />
            </div>
          </div>

          <div className="flex items-center justify-between sm:block min-w-0 sm:border-s sm:border-border sm:ps-4">
            <span className="text-xs font-medium text-muted block">
              {tr("Cycle Net", "صافي الدورة")}
            </span>
            <div className="sm:mt-1">
              <MoneyValue
                amount={mtdNet}
                currency="EGP"
                sign={mtdNet >= 0 ? "+" : "-"}
                size="md"
                privacyMode={privacyMode}
                className={cn("font-bold", mtdNet >= 0 ? "text-up" : "text-down")}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Safe-to-Spend + 6px Progress */}
      <Card className="lg:col-span-4 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-muted truncate">
            {tr("Safe-to-Spend", "الصرف اليومي الآمن")}
          </span>
          <button
            type="button"
            onClick={() => {
              setTempBudget(monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "");
              setIsEditingTarget(!isEditingTarget);
            }}
            aria-label={tr("Set spending target", "تحديد سقف الصرف الشهري")}
            className="min-h-[32px] min-w-[32px] rounded-lg bg-bg border border-border hover:border-accent/50 text-muted hover:text-ink flex items-center justify-center transition-colors flex-shrink-0"
          >
            <Edit3 size={13} />
          </button>
        </div>

        {isEditingTarget ? (
          <form onSubmit={handleSaveBudget} className="flex items-center gap-1.5">
            <input
              type="text"
              inputMode="decimal"
              value={tempBudget}
              onChange={(e) => setTempBudget(normalizeDigits(e.target.value))}
              placeholder={tr("Target EGP", "السقف ج.م")}
              dir="ltr"
              className="flex-1 min-w-0 bg-bg border border-border rounded-lg px-2.5 min-h-[38px] text-xs text-ink placeholder-muted focus:outline-none focus:border-accent"
              autoFocus
            />
            <button
              type="submit"
              aria-label={t("common.save")}
              className="min-h-[38px] min-w-[38px] rounded-lg bg-accent text-on-accent flex items-center justify-center flex-shrink-0"
            >
              <Check size={14} />
            </button>
          </form>
        ) : (
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <MoneyValue
              amount={dailyAllowance}
              currency="EGP"
              size="lg"
              privacyMode={privacyMode}
              className="font-bold text-ink"
            />
            <span className="text-xs text-muted">{tr("/ day", "/ يوم")}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <Progress value={spendPercent} />
          <div className="flex items-center justify-between gap-2 text-xs text-muted">
            <span
              className={cn(
                "font-semibold ltr-nums",
                spendPercent > 85 || status === "overpace" ? "text-down" : "text-muted",
              )}
            >
              {hasNoBaseYet
                ? tr("Set target", "حدد السقف")
                : `${spendPercent}% ${tr("used", "مُنفَق")}`}
            </span>
            <span className="ltr-nums">
              {remainingDays}
              {isRtl ? " يوم" : "d"} / {daysInMonth}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
