import { Suspense, lazy, useMemo, useState } from "react";
import { AlertTriangle, TrendingUp } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { computeBalanceForecast } from "../../lib/forecast";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import { Card } from "../ui/Card";
import { MoneyValue } from "../ui/MoneyValue";
import { Skeleton } from "../ui/Skeleton";

const ForecastChart = lazy(() =>
  import("./ForecastChart").then((m) => ({ default: m.ForecastChart })),
);

export function ForecastCard() {
  const {
    accounts,
    transactions,
    recurring,
    installments,
    exchangeRates,
    privacyMode,
    getNetWorthBreakdown,
  } = useStore(
    useShallow((s) => ({
      accounts: s.accounts,
      transactions: s.transactions,
      recurring: s.recurring,
      installments: s.installments,
      exchangeRates: s.exchangeRates,
      privacyMode: s.privacyMode,
      getNetWorthBreakdown: s.getNetWorthBreakdown,
    })),
  );
  const { tr } = useT();
  const [horizonDays, setHorizonDays] = useState<30 | 90>(30);
  const [includeVariable, setIncludeVariable] = useState(false);

  const liquidCash = getNetWorthBreakdown().liquidCash;
  const forecast = useMemo(
    () =>
      computeBalanceForecast({
        startingLiquidCash: liquidCash,
        recurring,
        installments,
        transactions,
        accounts,
        exchangeRates,
        horizonDays,
        includeVariableSpend: includeVariable,
      }),
    [
      liquidCash,
      recurring,
      installments,
      transactions,
      accounts,
      exchangeRates,
      horizonDays,
      includeVariable,
    ],
  );

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
            <TrendingUp size={15} className="text-accent" />
            <span>{tr("Balance Forecast", "توقّع الرصيد المستقبلي")}</span>
          </h3>
          <p className="text-xs text-muted mt-0.5">
            {tr(
              "Projected liquid cash from recurring bills & installments",
              "السيولة المتوقعة بناءً على الفواتير والأقساط القادمة",
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-0.5 rounded-lg bg-ink/[0.04] border border-border">
            {([30, 90] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setHorizonDays(days)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11px] font-semibold ltr-nums transition-colors",
                  horizonDays === days ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
                )}
              >
                {tr(`${days}d`, `${days} يوم`)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setIncludeVariable((v) => !v)}
            className={cn(
              "px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors",
              includeVariable
                ? "bg-accent/15 text-accent border-accent/40"
                : "bg-bg text-muted border-border hover:text-ink",
            )}
          >
            {tr("+ Avg spend", "+ متوسط الصرف")}
          </button>
        </div>
      </div>

      {forecast.firstNegativeDate && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-down/10 border border-down/30 text-xs text-down">
          <AlertTriangle size={14} className="flex-shrink-0" />
          <span>
            {tr(
              `Projected balance drops below zero on ${forecast.firstNegativeDate}.`,
              `الرصيد المتوقع قد يصبح سالباً يوم ${forecast.firstNegativeDate}.`,
            )}
          </span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="p-2.5 rounded-xl bg-ink/[0.04] border border-border">
          <span className="text-[11px] text-muted block">
            {tr(`In ${horizonDays}d`, `بعد ${horizonDays} يوم`)}
          </span>
          <MoneyValue
            amount={forecast.endBalance}
            currency="EGP"
            size="sm"
            privacyMode={privacyMode}
            className={cn("font-bold", forecast.endBalance >= 0 ? "text-ink" : "text-down")}
          />
        </div>
        <div className="p-2.5 rounded-xl bg-ink/[0.04] border border-border">
          <span className="text-[11px] text-muted block">{tr("Scheduled In", "دخل متوقع")}</span>
          <MoneyValue
            amount={forecast.scheduledInflow}
            currency="EGP"
            sign="+"
            size="sm"
            privacyMode={privacyMode}
            className="font-bold text-up"
          />
        </div>
        <div className="p-2.5 rounded-xl bg-ink/[0.04] border border-border">
          <span className="text-[11px] text-muted block">{tr("Scheduled Out", "التزامات")}</span>
          <MoneyValue
            amount={forecast.scheduledOutflow}
            currency="EGP"
            sign="-"
            size="sm"
            privacyMode={privacyMode}
            className="font-bold text-down"
          />
        </div>
      </div>

      <Suspense fallback={<Skeleton className="h-[210px] rounded-xl" />}>
        <ForecastChart points={forecast.points} privacyMode={privacyMode} />
      </Suspense>
    </Card>
  );
}
