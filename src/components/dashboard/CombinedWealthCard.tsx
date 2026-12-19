import { ChevronRight, EyeOff } from "lucide-react";
import { Card } from "../ui/Card";
import { MoneyValue } from "../ui/MoneyValue";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";

interface CombinedWealthCardProps {
  combinedTotalWealth: number;
  accountsNetWorth: number;
  stocksEgp: number;
  goldEgp: number;
  unrealizedEgp: number;
  portfolioPnlPct: number;
  privacyMode: boolean;
  onOpenPortfolio: () => void;
  onHide: () => void;
}

export function CombinedWealthCard({
  combinedTotalWealth,
  accountsNetWorth,
  stocksEgp,
  goldEgp,
  unrealizedEgp,
  portfolioPnlPct,
  privacyMode,
  onOpenPortfolio,
  onHide,
}: CombinedWealthCardProps) {
  const { tr, isRtl } = useT();

  return (
    <Card className="space-y-4">
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted">
            {tr("Total Combined Wealth", "صافي الثروة الكلية")}
          </p>
          <div className="mt-1">
            <MoneyValue
              amount={combinedTotalWealth}
              currency="EGP"
              size="hero"
              privacyMode={privacyMode}
              className="font-bold text-ink"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenPortfolio}
            className="min-h-[44px] px-4 rounded-xl bg-transparent hover:bg-accent/10 border border-accent text-accent text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <span>{tr("Portfolio", "المحفظة")}</span>
            <ChevronRight size={14} className={cn(isRtl && "rotate-180")} />
          </button>
          <button
            type="button"
            onClick={onHide}
            title={tr(
              "Hide from Dashboard (re-enable anytime in Settings)",
              "إخفاء من الرئيسية (يمكن إعادته من الإعدادات)",
            )}
            aria-label={tr(
              "Hide combined wealth card",
              "إخفاء بطاقة الثروة الكلية",
            )}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-bg border border-border hover:border-accent/50 text-muted hover:text-ink flex items-center justify-center transition-colors"
          >
            <EyeOff size={15} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-4 gap-3 pt-3.5 border-t border-border">
        <div className="min-w-0 space-y-1">
          <span className="text-xs text-muted block">
            {tr("Accounts", "الحسابات")}
          </span>
          <MoneyValue
            amount={accountsNetWorth}
            currency="EGP"
            size="sm"
            privacyMode={privacyMode}
            className="font-bold text-ink"
          />
        </div>
        <div className="min-w-0 space-y-1">
          <span className="text-xs text-muted block">
            {tr("Stocks", "الأسهم")}
          </span>
          <MoneyValue
            amount={stocksEgp}
            currency="EGP"
            size="sm"
            privacyMode={privacyMode}
            className="font-bold text-ink"
          />
        </div>
        <div className="min-w-0 space-y-1">
          <span className="text-xs text-muted block">
            {tr("Gold", "الذهب")}
          </span>
          <MoneyValue
            amount={goldEgp}
            currency="EGP"
            size="sm"
            privacyMode={privacyMode}
            className="font-bold text-ink"
          />
        </div>
        <div className="min-w-0 space-y-1">
          <span className="text-xs text-muted block">
            {tr("Investments P/L", "ربح الاستثمارات")}
          </span>
          <div className="flex items-baseline flex-wrap gap-1.5">
            <MoneyValue
              amount={unrealizedEgp}
              currency="EGP"
              sign={unrealizedEgp >= 0 ? "+" : "-"}
              size="sm"
              privacyMode={privacyMode}
              className={cn(
                "font-bold",
                unrealizedEgp >= 0 ? "text-up" : "text-down",
              )}
            />
            <span
              className={cn(
                "text-xs font-semibold ltr-nums",
                unrealizedEgp >= 0 ? "text-up" : "text-down",
                privacyMode && "privacy-blur",
              )}
            >
              ({portfolioPnlPct >= 0 ? "+" : ""}
              {portfolioPnlPct.toFixed(1)}%)
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
