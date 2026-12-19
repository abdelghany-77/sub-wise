import { CheckCircle2, ShieldAlert } from "lucide-react";
import type { AssetDecisionAnalysis } from "../../../types/investments";
import type { TranslateFn } from "./helpers";

interface DecisionFactorsSectionProps {
  analysis: AssetDecisionAnalysis;
  tr: TranslateFn;
}

export function DecisionFactorsSection({
  analysis,
  tr,
}: DecisionFactorsSectionProps) {
  return (
    <>
      {/* 4. WHY THIS DECISION? (Bullish vs Bearish Checklist) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07]">
          <h4 className="text-xs font-semibold text-emerald-300 mb-2 flex items-center gap-1.5">
            <CheckCircle2 size={14} /> {tr("Positive / Bullish Signals", "إشارات إيجابية / صعودية")}
          </h4>
          <ul className="space-y-1.5 text-xs text-white/75 leading-relaxed">
            {analysis.bullishFactors.map((f, i) => (
              <li key={i}>• {f}</li>
            ))}
          </ul>
        </div>
        <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07]">
          <h4 className="text-xs font-semibold text-rose-300 mb-2 flex items-center gap-1.5">
            <ShieldAlert size={14} /> {tr("Cautions & Risk Signals", "تنبيهات وإشارات المخاطرة")}
          </h4>
          <ul className="space-y-1.5 text-xs text-white/75 leading-relaxed">
            {analysis.bearishFactors.map((f, i) => (
              <li key={i}>• {f}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* 5. 5-FACTOR TECHNICAL METRICS GRID */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <MetricBox
          label="RSI (14)"
          value={analysis.metrics.rsi14 !== null ? String(analysis.metrics.rsi14) : "—"}
          sub={
            analysis.metrics.rsi14 === null
              ? tr("Needs history", "يحتاج بيانات تاريخية")
              : analysis.metrics.rsi14 <= 35
                ? tr("Oversold", "تشبع بيعي")
                : analysis.metrics.rsi14 >= 70
                  ? tr("Overbought", "تشبع شرائي")
                  : tr("Neutral", "محايد")
          }
        />
        <MetricBox
          label="MACD Hist"
          value={
            analysis.metrics.macdHistogram !== null
              ? `${analysis.metrics.macdHistogram >= 0 ? "+" : ""}${analysis.metrics.macdHistogram}`
              : "—"
          }
          sub={
            analysis.metrics.macdSlopePositive
              ? tr("Rising slope", "زخم صاعد")
              : tr("Cooling slope", "زخم هابط")
          }
        />
        <MetricBox
          label="SMA 50 / 200"
          value={
            analysis.metrics.sma50
              ? `${analysis.metrics.sma50}${analysis.metrics.sma200 ? ` / ${analysis.metrics.sma200}` : ""}`
              : "—"
          }
          sub={`SMA 20: ${analysis.metrics.sma20 ?? "—"}`}
        />
        <MetricBox
          label="Bollinger %B"
          value={
            analysis.metrics.bbPercentB !== null
              ? `${analysis.metrics.bbPercentB}%`
              : "—"
          }
          sub={
            analysis.metrics.bbLower && analysis.metrics.bbUpper
              ? `${analysis.metrics.bbLower} – ${analysis.metrics.bbUpper}`
              : tr("20D Band", "نطاق 20 يوم")
          }
        />
        <MetricBox
          label={tr("Volume vs 20D", "السيولة مقابل 20 يوم")}
          value={
            analysis.metrics.volumeRatio20 !== null
              ? `${analysis.metrics.volumeRatio20}x`
              : "N/A"
          }
          sub={tr("Liquidity check", "فحص السيولة")}
        />
        <MetricBox
          label={tr("ATR Volatility", "تقلب ATR")}
          value={
            analysis.metrics.atrPercent !== null
              ? `${analysis.metrics.atrPercent}%`
              : "—"
          }
          sub={`${tr("1Y Max DD:", "أقصى تراجع سنوي:")} -${analysis.metrics.maxDrawdownPct}%`}
        />
        <MetricBox
          label={tr("Support / Resist", "الدعم / المقاومة")}
          value={`${analysis.metrics.supportLevel} / ${analysis.metrics.resistanceLevel}`}
          sub={tr("65-session pivots", "محاور 65 جلسة")}
        />
        <MetricBox
          label={tr("52-Week Range", "نطاق 52 أسبوع")}
          value={`${analysis.metrics.range52Position}%`}
          sub={`${analysis.metrics.fiftyTwoWeekLow} – ${analysis.metrics.fiftyTwoWeekHigh}`}
        />
      </div>
    </>
  );
}

function MetricBox({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.07] min-w-0">
      <p className="text-[10px] text-white/45 leading-snug">{label}</p>
      <p className="text-xs sm:text-sm font-bold font-mono text-white tabular-nums ltr-nums break-words mt-0.5">
        {value}
      </p>
      <p className="text-[10px] text-white/40 ltr-nums break-words leading-snug">{sub}</p>
    </div>
  );
}
