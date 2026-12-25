import { useMemo, useState } from "react";
import { Coins, Plus, RefreshCw, Scale } from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { Input, Select } from "../../ui/FormFields";
import { MoneyValue } from "../../ui/MoneyValue";
import { EgyptGoldBreakdownCard } from "../EgyptGoldBreakdownCard";
import {
  computeGoldHoldingMetrics,
  EGYPT_BULLION_WEIGHTS_G,
  type GoldFormId,
} from "../../../lib/goldPresets";
import { cn, formatCurrency } from "../../../lib/utils";
import type { GoldFxSnapshot } from "../../../types/investments";
import type { EvaluatedHolding, TranslateFn } from "./types";

interface GoldDeskTabProps {
  goldFx: GoldFxSnapshot | null;
  goldHoldings: EvaluatedHolding[];
  dispCur: string;
  isRefreshing: boolean;
  privacyMode: boolean;
  isRtl: boolean;
  tr: TranslateFn;
  onRefresh: () => void;
  onAddGold: () => void;
}

const GOLD_PRODUCTS: Array<{ id: GoldFormId; en: string; ar: string }> = [
  { id: "gold_pound", en: "Gold Pound (8g · 21K)", ar: "جنيه ذهب (8 جم · عيار 21)" },
  { id: "half_pound", en: "Half Pound (4g · 21K)", ar: "نصف جنيه (4 جم · عيار 21)" },
  { id: "quarter_pound", en: "Quarter Pound (2g · 21K)", ar: "ربع جنيه (2 جم · عيار 21)" },
  { id: "bullion_24k", en: "24K Bullion Bar", ar: "سبيكة ذهب عيار 24" },
  { id: "grams_21k", en: "Custom 21K Grams", ar: "جرامات عيار 21" },
  { id: "grams_24k", en: "Custom 24K Grams", ar: "جرامات عيار 24" },
  { id: "grams_18k", en: "Custom 18K Grams", ar: "جرامات عيار 18" },
];

export function GoldDeskTab({
  goldFx,
  goldHoldings,
  dispCur,
  isRefreshing,
  privacyMode,
  isRtl,
  tr,
  onRefresh,
  onAddGold,
}: GoldDeskTabProps) {
  const [formId, setFormId] = useState<GoldFormId>("gold_pound");
  const [barWeight, setBarWeight] = useState<number>(10);
  const [countOrGrams, setCountOrGrams] = useState<string>("1");

  const market = goldFx?.egyptMarket ?? null;
  const k24 = market?.karats.k24 ?? {
    sell: goldFx?.gold24kEgp ?? 0,
    buy: goldFx?.gold24kEgp ? goldFx.gold24kEgp * 0.99 : 0,
  };
  const k21 = market?.karats.k21 ?? {
    sell: goldFx?.gold21kEgp ?? 0,
    buy: goldFx?.gold21kEgp ? goldFx.gold21kEgp * 0.99 : 0,
  };
  const k18 = market?.karats.k18 ?? {
    sell: goldFx?.gold18kEgp ?? 0,
    buy: goldFx?.gold18kEgp ? goldFx.gold18kEgp * 0.99 : 0,
  };
  const goldUsd = market?.goldDollarEgp ?? 0;
  const bankUsd = market?.bankDollarEgp ?? goldFx?.usdEgp ?? 0;
  const spreadPct = bankUsd > 0 && goldUsd > 0 ? ((goldUsd - bankUsd) / bankUsd) * 100 : 0;

  const vaultStats = useMemo(() => {
    const physical = goldHoldings.filter(
      (e) => !e.isClosed && e.holding.goldSubtype !== "gold_fund",
    );
    const totalGrams = physical.reduce((s, e) => s + e.holding.quantity, 0);
    const pure24kGrams = physical.reduce((s, e) => {
      const purity =
        e.holding.goldSubtype === "gold_21k"
          ? 21 / 24
          : e.holding.goldSubtype === "gold_18k"
            ? 18 / 24
            : 1;
      return s + e.holding.quantity * purity;
    }, 0);
    const totalValue = goldHoldings
      .filter((e) => !e.isClosed)
      .reduce((s, e) => s + e.valueDisplay, 0);
    const totalCost = goldHoldings
      .filter((e) => !e.isClosed)
      .reduce((s, e) => s + e.costDisplay, 0);
    const pnl = totalValue - totalCost;
    const pnlPct = totalCost > 0 ? (pnl / totalCost) * 100 : 0;
    return { totalGrams, pure24kGrams, totalValue, pnl, pnlPct, count: physical.length };
  }, [goldHoldings]);

  const parsedNum = Math.max(0, parseFloat(countOrGrams) || 0);
  const isCustomGrams = formId === "grams_24k" || formId === "grams_21k" || formId === "grams_18k";
  const selectedSubtype =
    formId === "bullion_24k" || formId === "grams_24k"
      ? "gold_24k"
      : formId === "grams_18k"
        ? "gold_18k"
        : "gold_21k";
  const liveGram =
    selectedSubtype === "gold_24k"
      ? k24.sell
      : selectedSubtype === "gold_18k"
        ? k18.sell
        : k21.sell;

  const calc = useMemo(
    () =>
      computeGoldHoldingMetrics({
        formId,
        pieceCount: isCustomGrams ? 1 : parsedNum || 1,
        barWeightGrams: barWeight,
        customGrams: isCustomGrams ? parsedNum || 1 : 0,
        liveGramPriceEgp: liveGram > 0 ? liveGram : null,
        egyptMarket: market,
      }),
    [formId, isCustomGrams, parsedNum, barWeight, liveGram, market],
  );

  return (
    <div className="space-y-4">
      {/* Live Egypt Sagha Rates Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: tr("Gold 24K (EGP/g)", "ذهب عيار 24 (ج.م/جم)"),
            sell: k24.sell,
            buy: k24.buy,
            highlight: false,
          },
          {
            label: tr("Gold 21K (EGP/g)", "ذهب عيار 21 (ج.م/جم)"),
            sell: k21.sell,
            buy: k21.buy,
            highlight: true,
          },
          {
            label: tr("Gold 18K (EGP/g)", "ذهب عيار 18 (ج.م/جم)"),
            sell: k18.sell,
            buy: k18.buy,
            highlight: false,
          },
        ].map((item) => (
          <Card
            key={item.label}
            padding="sm"
            className={cn("!p-3.5 space-y-1", item.highlight && "border-amber-500/40")}
          >
            <p className="text-[11px] font-semibold text-muted">{item.label}</p>
            <p className="text-lg font-extrabold text-ink ltr-nums tabular-nums">
              {item.sell > 0 ? Math.round(item.sell).toLocaleString() : "—"}
              <span className="text-xs font-medium text-muted ms-1">{isRtl ? "بيع" : "sell"}</span>
            </p>
            <p className="text-[11px] text-up ltr-nums tabular-nums font-semibold">
              {item.buy > 0 ? Math.round(item.buy).toLocaleString() : "—"}{" "}
              <span className="font-normal text-muted">
                {isRtl ? "شراء (إعادة بيع)" : "buyback"}
              </span>
            </p>
          </Card>
        ))}

        {/* Gold Dollar vs Bank Dollar Spread */}
        <Card padding="sm" className="!p-3.5 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-semibold text-muted">
              {tr("Gold USD Spread", "فارق دولار الصاغة")}
            </p>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label={tr("Refresh gold prices", "تحديث أسعار الذهب")}
              className="text-accent hover:text-ink transition-colors"
            >
              <RefreshCw size={12} className={cn(isRefreshing && "animate-spin")} />
            </button>
          </div>
          <p className="text-lg font-extrabold text-ink ltr-nums tabular-nums">
            {goldUsd > 0 ? goldUsd.toFixed(2) : bankUsd > 0 ? bankUsd.toFixed(2) : "—"}
            <span className="text-xs font-medium text-muted ms-1">{isRtl ? "ج.م" : "EGP"}</span>
          </p>
          <p className="text-[11px] text-muted ltr-nums flex items-center gap-1.5 flex-wrap">
            <span>
              {tr("Bank", "البنك")}: {bankUsd > 0 ? bankUsd.toFixed(2) : "—"}
            </span>
            {goldUsd > 0 && bankUsd > 0 && (
              <span className={cn("font-semibold", spreadPct > 3 ? "text-down" : "text-up")}>
                ({spreadPct >= 0 ? "+" : ""}
                {spreadPct.toFixed(1)}%)
              </span>
            )}
          </p>
        </Card>
      </div>

      {/* Main Split: Vault Summary + Interactive Sabayek Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Your Gold Vault */}
        <Card className="lg:col-span-5 !p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <Coins size={15} className="text-amber-600 dark:text-amber-400" />
              <span>{tr("Your Gold Vault", "خزنة الذهب الخاصة بك")}</span>
            </h3>
            <Button type="button" size="sm" onClick={onAddGold} icon={<Plus size={14} />}>
              {tr("Add Gold", "إضافة ذهب")}
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-bg border border-border">
              <span className="text-[11px] text-muted block">
                {tr("Total Value", "القيمة الحالية")}
              </span>
              <MoneyValue
                amount={vaultStats.totalValue}
                currency={dispCur}
                decimals={0}
                size="md"
                privacyMode={privacyMode}
                className="font-bold text-ink mt-0.5"
              />
            </div>
            <div className="p-3 rounded-xl bg-bg border border-border">
              <span className="text-[11px] text-muted block">
                {tr("Net Gold P/L", "صافي ربح الذهب")}
              </span>
              <MoneyValue
                amount={vaultStats.pnl}
                currency={dispCur}
                decimals={0}
                showPlus
                size="md"
                privacyMode={privacyMode}
                className={cn("font-bold mt-0.5", vaultStats.pnl >= 0 ? "text-up" : "text-down")}
              />
              <span
                className={cn(
                  "text-[10px] font-semibold ltr-nums block",
                  vaultStats.pnl >= 0 ? "text-up" : "text-down",
                )}
              >
                {vaultStats.pnlPct >= 0 ? "+" : ""}
                {vaultStats.pnlPct.toFixed(1)}%
              </span>
            </div>
            <div className="p-3 rounded-xl bg-bg border border-border">
              <span className="text-[11px] text-muted block">
                {tr("Physical Weight", "إجمالي الوزن")}
              </span>
              <p className="text-base font-bold text-ink ltr-nums tabular-nums mt-0.5">
                {vaultStats.totalGrams.toFixed(2)}{" "}
                <span className="text-xs font-normal text-muted">{isRtl ? "جم" : "g"}</span>
              </p>
            </div>
            <div className="p-3 rounded-xl bg-bg border border-border">
              <span className="text-[11px] text-muted block">
                {tr("Pure 24K Eq.", "صافي عيار 24")}
              </span>
              <p className="text-base font-bold text-amber-700 dark:text-amber-300 ltr-nums tabular-nums mt-0.5">
                {vaultStats.pure24kGrams.toFixed(2)}{" "}
                <span className="text-xs font-normal text-muted">{isRtl ? "جم" : "g"}</span>
              </p>
            </div>
          </div>

          {goldFx && (
            <div className="pt-2 border-t border-border flex items-center justify-between text-xs text-muted">
              <span>{tr("Global Gold Ounce", "أونصة الذهب العالمية")}</span>
              <span className="font-bold text-ink ltr-nums tabular-nums">
                {formatCurrency(goldFx.goldOunceUsd, "USD")}
              </span>
            </div>
          )}
        </Card>

        {/* Interactive Sabayek / Bullion Spread & Break-Even Calculator */}
        <div className="lg:col-span-7 space-y-3">
          <Card padding="sm" className="!p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <Scale size={15} className="text-accent" />
                <span>
                  {tr("Sabayek & Making-Charge Calculator", "حاسبة السبائك والمصنعية وإعادة البيع")}
                </span>
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Select
                label={tr("Product Type", "نوع الذهب")}
                value={formId}
                onChange={(e) => setFormId(e.target.value as GoldFormId)}
                options={GOLD_PRODUCTS.map((p) => ({
                  value: p.id,
                  label: isRtl ? p.ar : p.en,
                }))}
              />
              {formId === "bullion_24k" && (
                <Select
                  label={tr("Bar Weight", "وزن السبيكة")}
                  value={String(barWeight)}
                  onChange={(e) => setBarWeight(Number(e.target.value))}
                  options={EGYPT_BULLION_WEIGHTS_G.map((w) => ({
                    value: String(w.grams),
                    label: w.label,
                  }))}
                />
              )}
              <Input
                label={
                  isCustomGrams ? tr("Weight (Grams)", "الوزن (جرام)") : tr("Pieces", "عدد القطع")
                }
                type="number"
                step="any"
                min="0.1"
                value={countOrGrams}
                onChange={(e) => setCountOrGrams(e.target.value)}
              />
            </div>
          </Card>

          {market ? (
            <EgyptGoldBreakdownCard
              product={calc.egyptProduct}
              egyptMarket={market}
              goldSubtype={selectedSubtype}
              quantity={isCustomGrams ? parsedNum || 1 : parsedNum || 1}
              isRefreshing={isRefreshing}
              onRefresh={onRefresh}
            />
          ) : (
            <Card className="!p-6 text-center space-y-2.5">
              <p className="text-xs text-muted">
                {tr(
                  "Live Egypt Sagha feed hasn't synced yet. Tap Refresh to pull live 24K/21K/18K making charges & cashback.",
                  "لم يتم جلب أسعار الصاغة المصرية المباشرة بعد. اضغط تحديث لجلب أسعار العيارات والمصنعية والكاش باك.",
                )}
              </p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onRefresh}
                disabled={isRefreshing}
              >
                <RefreshCw size={13} className={cn(isRefreshing && "animate-spin")} />
                <span>{tr("Sync Live Gold Feed", "تحديث أسعار الذهب")}</span>
              </Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
