import { useMemo, useState } from "react";
import { CheckCircle2, Coins, Info } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import {
  DEFAULT_ZAKAT_OPTIONS,
  NISAB_GOLD_24K_GRAMS,
  computeZakat,
  type ZakatOptions,
} from "../../lib/zakat";
import { cn, normalizeDigits } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import { Card } from "../ui/Card";
import { MoneyValue } from "../ui/MoneyValue";
import { Switch } from "../settings/sections/settingsShared";

export function ZakatCalculatorPanel() {
  const { accounts, exchangeRates, ious, installments, privacyMode } = useStore(
    useShallow((s) => ({
      accounts: s.accounts,
      exchangeRates: s.exchangeRates,
      ious: s.ious,
      installments: s.installments,
      privacyMode: s.privacyMode,
    })),
  );
  const holdings = useInvestmentsStore((s) => s.holdings);
  const goldFx = useInvestmentsStore((s) => s.goldFx);
  const getLiveAssetPriceAndCandles = useInvestmentsStore((s) => s.getLiveAssetPriceAndCandles);
  const { tr } = useT();

  const [options, setOptions] = useState<ZakatOptions>(DEFAULT_ZAKAT_OPTIONS);
  const [manualGoldText, setManualGoldText] = useState("");
  const [extraCashText, setExtraCashText] = useState("");

  const result = useMemo(
    () =>
      computeZakat({
        accounts,
        exchangeRates,
        holdings,
        resolveHoldingLivePrice: (h) => getLiveAssetPriceAndCandles(h).price,
        goldFx,
        ious,
        installments,
        options,
      }),
    [
      accounts,
      exchangeRates,
      holdings,
      goldFx,
      ious,
      installments,
      options,
      getLiveAssetPriceAndCandles,
    ],
  );

  const toggleOpt = (key: keyof ZakatOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const rows: Array<{ label: string; amount: number; negative?: boolean }> = [
    {
      label: tr("Cash, Banks & FX Accounts", "النقد والبنوك والعملات"),
      amount: result.cashAndBankEgp,
    },
    { label: tr("Gold (24K / 21K)", "الذهب (عيار 24 / 21)"), amount: result.goldEgp },
    { label: tr("Stocks & Funds", "الأسهم والصناديق"), amount: result.investmentsEgp },
    { label: tr("Fixed Income / CDs", "الشهادات والدخل الثابت"), amount: result.fixedIncomeEgp },
    { label: tr("Crypto", "العملات الرقمية"), amount: result.cryptoEgp },
    { label: tr("Receivables (Lent IOUs)", "أموال لك عند الآخرين"), amount: result.receivablesEgp },
    {
      label: tr("Short-term Debts & Next Installments", "ديون وأقساط مستحقة"),
      amount: result.deductibleDebtsEgp,
      negative: true,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Hero Summary */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted flex items-center gap-1.5">
              <Coins size={14} className="text-accent" />
              {tr("Estimated Zakat Due (2.5%)", "قيمة الزكاة المستحقة (2.5%)")}
            </span>
            <MoneyValue
              amount={result.zakatDueEgp}
              currency="EGP"
              size="xl"
              privacyMode={privacyMode}
              className={cn("font-bold", result.zakatDueEgp > 0 ? "text-up" : "text-ink")}
            />
          </div>

          <div
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5",
              result.aboveNisab
                ? "bg-up/15 text-up border-up/30"
                : "bg-ink/[0.04] text-muted border-border",
            )}
          >
            {result.aboveNisab ? <CheckCircle2 size={14} /> : <Info size={14} />}
            <span>
              {result.aboveNisab
                ? tr("Above Nisab", "بلغ النصاب")
                : tr("Below Nisab", "دون النصاب")}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-3 border-t border-border">
          <div className="p-2.5 rounded-xl bg-ink/[0.04] border border-border">
            <span className="text-[11px] text-muted block">
              {tr(
                `Nisab (${NISAB_GOLD_24K_GRAMS}g 24K Gold)`,
                `النصاب (${NISAB_GOLD_24K_GRAMS} جم ذهب 24)`,
              )}
            </span>
            <MoneyValue
              amount={result.nisabEgp}
              currency="EGP"
              size="sm"
              privacyMode={privacyMode}
              className="font-bold text-ink"
            />
          </div>
          <div className="p-2.5 rounded-xl bg-ink/[0.04] border border-border">
            <span className="text-[11px] text-muted block">
              {tr("24K Gold Price / g", "سعر جرام الذهب 24")}
            </span>
            <MoneyValue
              amount={result.gold24kPerGramEgp}
              currency="EGP"
              size="sm"
              className="font-bold text-ink"
            />
          </div>
          <div className="p-2.5 rounded-xl bg-ink/[0.04] border border-border">
            <span className="text-[11px] text-muted block">
              {tr("Net Zakatable Wealth", "صافي المال الخاضع للزكاة")}
            </span>
            <MoneyValue
              amount={result.netZakatableEgp}
              currency="EGP"
              size="sm"
              privacyMode={privacyMode}
              className="font-bold text-ink"
            />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Breakdown */}
        <Card className="lg:col-span-7 space-y-2.5">
          <h3 className="text-sm font-semibold text-ink">
            {tr("Wealth Breakdown", "تفصيل الأموال")}
          </h3>
          <div className="divide-y divide-border">
            {rows.map((r) => (
              <div key={r.label} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <span className="text-muted">{r.label}</span>
                <MoneyValue
                  amount={r.amount}
                  currency="EGP"
                  sign={r.negative && r.amount > 0 ? "-" : "none"}
                  size="sm"
                  privacyMode={privacyMode}
                  className={cn(
                    "font-semibold",
                    r.negative && r.amount > 0 ? "text-down" : "text-ink",
                  )}
                />
              </div>
            ))}
          </div>
        </Card>

        {/* Controls */}
        <Card className="lg:col-span-5 space-y-3.5">
          <h3 className="text-sm font-semibold text-ink">
            {tr("Calculation Settings", "إعدادات الحساب")}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            <div>
              <label className="text-[11px] font-medium text-muted block mb-1">
                {tr("Manual 24K gold price (EGP/g)", "تعديل سعر جرام الذهب 24 (اختياري)")}
              </label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={manualGoldText}
                onChange={(e) => {
                  const val = normalizeDigits(e.target.value);
                  setManualGoldText(val);
                  const n = Number.parseFloat(val);
                  setOptions((prev) => ({
                    ...prev,
                    manualGold24kEgp: Number.isFinite(n) && n > 0 ? n : null,
                  }));
                }}
                placeholder={String(Math.round(result.gold24kPerGramEgp))}
                className="input-base text-xs py-2 ltr-nums"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-muted block mb-1">
                {tr("Extra untracked cash (EGP)", "نقد إضافي غير مسجل (ج.م)")}
              </label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={extraCashText}
                onChange={(e) => {
                  const val = normalizeDigits(e.target.value);
                  setExtraCashText(val);
                  const n = Number.parseFloat(val);
                  setOptions((prev) => ({
                    ...prev,
                    extraCashEgp: Number.isFinite(n) && n >= 0 ? n : 0,
                  }));
                }}
                placeholder="0"
                className="input-base text-xs py-2 ltr-nums"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-border">
            {(
              [
                ["hawlCompleted", tr("One lunar year (Hawl) passed", "مضى حول هجري كامل")],
                ["includeStocksAndFunds", tr("Include stocks & funds", "إدراج الأسهم والصناديق")],
                ["includeFixedIncome", tr("Include CDs / fixed income", "إدراج الشهادات والادخار")],
                ["includeCrypto", tr("Include crypto", "إدراج العملات الرقمية")],
                ["includeReceivables", tr("Include collectible IOUs", "إدراج الديون لك")],
                [
                  "deductShortTermDebts",
                  tr("Deduct short-term debts", "خصم الديون والأقساط القريبة"),
                ],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-2 text-xs">
                <span id={`zakat-${key}`} className="text-muted">
                  {label}
                </span>
                <Switch
                  checked={Boolean(options[key])}
                  onChange={() => toggleOpt(key)}
                  labelledBy={`zakat-${key}`}
                />
              </div>
            ))}
          </div>

          <p className="text-[11px] text-muted pt-2 border-t border-border">
            {tr(
              "Note: This is an informational estimate based on 85g of 24K gold. Consult a qualified scholar for edge cases.",
              "ملاحظة: هذه حاسبة استرشادية بناءً على نصاب 85 جرام ذهب عيار 24. يُنصح بمراجعة مختص للحالات الخاصة.",
            )}
          </p>
        </Card>
      </div>
    </div>
  );
}
