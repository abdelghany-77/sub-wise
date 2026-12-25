import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Edit3, EyeOff, TrendingDown, TrendingUp } from "lucide-react";
import { Card } from "../ui/Card";
import { MoneyValue } from "../ui/MoneyValue";
import { Progress } from "../ui/Progress";
import { cn, normalizeDigits } from "../../lib/utils";
import { useT } from "../../lib/i18n";

interface DashboardKpiRibbonProps {
  showWealthTile: boolean;
  showOverviewTiles: boolean;
  showCombinedWealth: boolean;
  totalNetWorth: number;
  combinedTotalWealth: number;
  portfolioTotalEgp: number;
  portfolioPnlPct: number;
  nwDelta30d: number;
  liquidCash: number;
  hardAssets: number;
  netIou: number;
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
  onOpenPortfolio: () => void;
  onHideCombinedWealth: () => void;
  privacyMode: boolean;
}

export function DashboardKpiRibbon({
  showWealthTile,
  showOverviewTiles,
  showCombinedWealth,
  totalNetWorth,
  combinedTotalWealth,
  portfolioTotalEgp,
  portfolioPnlPct,
  nwDelta30d,
  liquidCash,
  hardAssets,
  netIou,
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
  onOpenPortfolio,
  onHideCombinedWealth,
  privacyMode,
}: DashboardKpiRibbonProps) {
  const { t, tr, isRtl } = useT();
  const [wealthMode, setWealthMode] = useState<"combined" | "cash">("combined");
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

  if (!showWealthTile && !showOverviewTiles) return null;

  const displayCombined = showCombinedWealth && wealthMode === "combined";
  const heroValue = displayCombined ? combinedTotalWealth : totalNetWorth;
  const deltaPositive = nwDelta30d >= 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-stretch">
      {/* Tile 1: Total Wealth / Net Worth */}
      {showWealthTile && (
        <Card
          padding="sm"
          className="flex flex-col justify-between gap-2 min-w-0 !p-3.5 hover:border-accent/40 transition-colors"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-semibold text-muted truncate">
              {displayCombined
                ? tr("Total Wealth", "إجمالي الثروة")
                : tr("Cash Net Worth", "صافي الثروة النقدية")}
            </span>
            <div className="flex items-center gap-1 flex-shrink-0">
              {showCombinedWealth && (
                <>
                  <button
                    type="button"
                    onClick={() => setWealthMode((m) => (m === "combined" ? "cash" : "combined"))}
                    className="px-1.5 py-0.5 rounded-md bg-bg border border-border text-[10px] font-semibold text-accent hover:border-accent/50 transition-colors"
                    title={tr("Switch Cash vs Combined", "التبديل بين النقدي والإجمالي")}
                  >
                    {displayCombined ? tr("+Inv", "+استثمار") : tr("Cash", "نقدي")}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenPortfolio}
                    aria-label={tr("Open investments", "فتح المحفظة")}
                    className="w-6 h-6 rounded-md bg-bg border border-border hover:border-accent/50 text-muted hover:text-accent flex items-center justify-center transition-colors"
                  >
                    <ArrowUpRight size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={onHideCombinedWealth}
                    aria-label={tr("Hide investments from dashboard", "إخفاء الاستثمارات")}
                    className="w-6 h-6 rounded-md bg-bg border border-border hover:border-accent/50 text-muted hover:text-ink flex items-center justify-center transition-colors"
                  >
                    <EyeOff size={11} />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-2 flex-wrap min-w-0">
            <MoneyValue
              amount={heroValue}
              currency="EGP"
              size="lg"
              decimals={0}
              privacyMode={privacyMode}
              className="font-bold text-ink"
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] min-w-0 pt-1 border-t border-border/60">
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-semibold ltr-nums whitespace-nowrap",
                deltaPositive ? "text-up" : "text-down",
                privacyMode && "privacy-blur",
              )}
            >
              {deltaPositive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {deltaPositive ? "+" : "-"}
              {Math.round(Math.abs(nwDelta30d)).toLocaleString()} · {tr("30d", "30ي")}
            </span>
            {showCombinedWealth && (
              <span
                className={cn(
                  "truncate font-semibold ltr-nums",
                  portfolioPnlPct >= 0 ? "text-up" : "text-down",
                  privacyMode && "privacy-blur",
                )}
                title={tr("Portfolio value", "قيمة الاستثمارات")}
              >
                {tr("Inv", "استثمار")}: {Math.round(portfolioTotalEgp).toLocaleString()} (
                {portfolioPnlPct >= 0 ? "+" : ""}
                {portfolioPnlPct.toFixed(1)}%)
              </span>
            )}
          </div>
        </Card>
      )}

      {/* Tile 2: Liquid Cash & Savings */}
      {showOverviewTiles && (
        <Card
          padding="sm"
          className="flex flex-col justify-between gap-2 min-w-0 !p-3.5 hover:border-accent/40 transition-colors"
        >
          <span className="text-[11px] font-semibold text-muted">
            {tr("Liquid Cash", "السيولة النقدية")}
          </span>
          <MoneyValue
            amount={liquidCash}
            currency="EGP"
            size="lg"
            decimals={0}
            privacyMode={privacyMode}
            className="font-bold text-ink"
          />
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted pt-1 border-t border-border/60 min-w-0">
            <span className="inline-flex items-center gap-1 truncate">
              <span>{tr("Savings:", "ادخار:")}</span>
              <MoneyValue
                amount={hardAssets}
                currency="EGP"
                decimals={0}
                size="xs"
                privacyMode={privacyMode}
                className="font-semibold text-ink !text-[11px]"
              />
            </span>
            {netIou !== 0 && (
              <span
                className={cn(
                  "font-semibold ltr-nums whitespace-nowrap",
                  netIou >= 0 ? "text-up" : "text-down",
                  privacyMode && "privacy-blur",
                )}
              >
                {tr("IOU", "ديون")}: {netIou >= 0 ? "+" : "-"}
                {Math.round(Math.abs(netIou)).toLocaleString()}
              </span>
            )}
          </div>
        </Card>
      )}

      {/* Tile 3: Cycle Cashflow */}
      {showOverviewTiles && (
        <Card
          padding="sm"
          className="flex flex-col justify-between gap-2 min-w-0 !p-3.5 hover:border-accent/40 transition-colors"
        >
          <span className="text-[11px] font-semibold text-muted">
            {tr("Cycle Cashflow", "صافي الدورة")}
          </span>
          <MoneyValue
            amount={mtdNet}
            currency="EGP"
            sign={mtdNet >= 0 ? "+" : "-"}
            size="lg"
            decimals={0}
            privacyMode={privacyMode}
            className={cn("font-bold", mtdNet >= 0 ? "text-up" : "text-down")}
          />
          <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-border/60 min-w-0">
            <span
              className={cn(
                "font-semibold text-up ltr-nums truncate",
                privacyMode && "privacy-blur",
              )}
            >
              +{Math.round(mtdIncome).toLocaleString()} {tr("in", "دخل")}
            </span>
            <span
              className={cn(
                "font-semibold text-down ltr-nums truncate",
                privacyMode && "privacy-blur",
              )}
            >
              -{Math.round(mtdExpenses).toLocaleString()} {tr("out", "صرف")}
            </span>
          </div>
        </Card>
      )}

      {/* Tile 4: Safe-to-Spend / Day */}
      {showOverviewTiles && (
        <Card
          padding="sm"
          className="flex flex-col justify-between gap-2 min-w-0 !p-3.5 hover:border-accent/40 transition-colors"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-semibold text-muted truncate">
              {tr("Safe-to-Spend / Day", "الصرف اليومي الآمن")}
            </span>
            <button
              type="button"
              onClick={() => {
                setTempBudget(monthlyBudgetTarget > 0 ? String(monthlyBudgetTarget) : "");
                setIsEditingTarget((v) => !v);
              }}
              aria-label={tr("Set spending target", "تحديد سقف الصرف الشهري")}
              className="w-6 h-6 rounded-md bg-bg border border-border hover:border-accent/50 text-muted hover:text-ink flex items-center justify-center transition-colors flex-shrink-0"
            >
              <Edit3 size={11} />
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
                className="flex-1 min-w-0 bg-bg border border-border rounded-lg px-2 h-8 text-xs text-ink placeholder-muted focus:outline-none focus:border-accent"
                autoFocus
              />
              <button
                type="submit"
                aria-label={t("common.save")}
                className="h-8 w-8 rounded-lg bg-accent text-on-accent flex items-center justify-center flex-shrink-0"
              >
                <Check size={13} />
              </button>
            </form>
          ) : (
            <div className="flex items-baseline gap-1">
              <MoneyValue
                amount={dailyAllowance}
                currency="EGP"
                size="lg"
                decimals={0}
                privacyMode={privacyMode}
                className="font-bold text-ink"
              />
              <span className="text-[11px] text-muted">{tr("/d", "/ي")}</span>
            </div>
          )}

          <div className="space-y-1 pt-1 border-t border-border/60">
            <Progress value={spendPercent} className="h-[5px]" />
            <div className="flex items-center justify-between gap-2 text-[10px] text-muted">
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
                {isRtl ? " ي" : "d"} / {daysInMonth}
              </span>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
