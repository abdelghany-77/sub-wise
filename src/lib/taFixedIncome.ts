import type { FixedIncomeAnalysis, FixedIncomeDetails } from "../types/investments";
import { parseLocalDate } from "./utils";

/** Deterministic Bank CD / Deposit / Fixed-Income Engine */
export function analyzeFixedIncome(
  details: FixedIncomeDetails,
  inflationRatePct = 18,
): FixedIncomeAnalysis {
  const start = parseLocalDate(details.startDate);
  const maturity = new Date(
    start.getFullYear(),
    start.getMonth() + Math.max(1, details.termMonths),
    start.getDate(),
  );
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const msPerDay = 86_400_000;
  const totalDays = Math.max(1, Math.round((maturity.getTime() - start.getTime()) / msPerDay));
  const daysElapsed = Math.max(
    0,
    Math.min(totalDays, Math.round((today.getTime() - start.getTime()) / msPerDay)),
  );
  const daysRemaining = Math.max(0, totalDays - daysElapsed);
  const progressPct = Math.min(100, Math.round((daysElapsed / totalDays) * 100));

  const annualInterest = details.principal * (details.annualYieldPct / 100);
  const monthlyIncome = annualInterest / 12;
  const totalInterestAtMaturity = annualInterest * (details.termMonths / 12);
  const accruedInterestToDate = totalInterestAtMaturity * (daysElapsed / totalDays);
  const realYieldPct = Number((details.annualYieldPct - inflationRatePct).toFixed(2));

  const isMatured = daysRemaining === 0;
  const isMaturingSoon = !isMatured && daysRemaining <= 30;

  const maturityDate = `${maturity.getFullYear()}-${String(maturity.getMonth() + 1).padStart(2, "0")}-${String(maturity.getDate()).padStart(2, "0")}`;

  const highlights: string[] = [
    `Generates ~${Math.round(monthlyIncome).toLocaleString()} / month equivalent (${details.annualYieldPct}% annual yield).`,
    `Total projected return at maturity: ${Math.round(totalInterestAtMaturity).toLocaleString()}.`,
  ];
  const cautions: string[] = [];

  if (realYieldPct >= 0) {
    highlights.push(
      `Beats your ${inflationRatePct}% inflation benchmark by +${realYieldPct}% real annual yield.`,
    );
  } else {
    cautions.push(
      `Yield trails your ${inflationRatePct}% inflation benchmark by ${realYieldPct}% — consider balancing with Gold or EGX equities at renewal.`,
    );
  }

  let verdictLabel = "Hold to Maturity";
  let actionSummary =
    "Keep earning locked-in fixed yield; breaking early usually forfeits a large share of earned interest.";

  if (isMatured) {
    verdictLabel = "Matured — Ready to Reinvest";
    actionSummary =
      "This certificate has reached maturity. Decide whether to renew at current bank rates or reallocate into undervalued holdings.";
    cautions.push("Principal is now unlocked — avoid leaving funds idle without yield.");
  } else if (isMaturingSoon) {
    verdictLabel = `Maturing in ${daysRemaining}d — Plan Rollover`;
    actionSummary =
      "Maturity is within 30 days. Compare new bank CD rates, Gold, and EGX buy-zone opportunities before automatic renewal.";
    cautions.push(`Check auto-renewal settings before ${maturityDate}.`);
  } else if (daysElapsed < 180) {
    cautions.push(
      "Most Egyptian bank CDs cannot be redeemed during the first 6 months from issuance.",
    );
  }

  if (cautions.length === 0) {
    cautions.push("Monitor Central Bank interest rate decisions ahead of maturity.");
  }

  return {
    principal: details.principal,
    annualYieldPct: details.annualYieldPct,
    monthlyIncome: Math.round(monthlyIncome),
    totalInterestAtMaturity: Math.round(totalInterestAtMaturity),
    accruedInterestToDate: Math.round(accruedInterestToDate),
    maturityDate,
    daysElapsed,
    daysRemaining,
    totalDays,
    progressPct,
    realYieldPct,
    isMatured,
    isMaturingSoon,
    verdictLabel,
    actionSummary,
    highlights,
    cautions,
  };
}

export function localizeFixedIncomeAnalysis(
  cd: FixedIncomeAnalysis,
  isRtl: boolean,
  inflationRatePct = 18,
): FixedIncomeAnalysis {
  if (!isRtl) return cd;

  const verdictLabel = cd.isMatured
    ? "مستحقة — جاهزة لإعادة الاستثمار"
    : cd.isMaturingSoon
      ? `تستحق خلال ${cd.daysRemaining} يوم — خطط للتجديد`
      : "احتفظ حتى الاستحقاق";

  const actionSummary = cd.isMatured
    ? "وصلت هذه الشهادة لتاريخ الاستحقاق. قرر التجديد بأسعار الفائدة الحالية أو إعادة التوزيع في أصول ذات عائد أفضل."
    : cd.isMaturingSoon
      ? "تاريخ الاستحقاق خلال 30 يوماً. قارن عوائد الشهادات الجديدة والذهب والأسهم قبل التجديد التلقائي."
      : "استمر في تحقيق العائد الثابت؛ كسر الشهادة مبكراً يُفقدك جزءاً كبيراً من الفوائد المستحقة.";

  const highlights = [
    `تُحقق عائداً شهرياً مكافئاً ~${cd.monthlyIncome.toLocaleString()} (${cd.annualYieldPct}% سنوياً).`,
    `إجمالي العائد المتوقع عند الاستحقاق: ${cd.totalInterestAtMaturity.toLocaleString()}.`,
  ];
  const cautions: string[] = [];

  if (cd.realYieldPct >= 0) {
    highlights.push(
      `يتفوق على معدل التضخم المرجعي (${inflationRatePct}%) بعائد حقيقي +${cd.realYieldPct}%.`,
    );
  } else {
    cautions.push(
      `العائد أقل من التضخم المرجعي (${inflationRatePct}%) بـ ${cd.realYieldPct}% — يُنصح بالموازنة مع الذهب أو الأسهم عند التجديد.`,
    );
  }

  if (cd.isMatured) {
    cautions.push("أصل المبلغ متاح الآن — تجنب ترك السيولة بدون عائد.");
  } else if (cd.isMaturingSoon) {
    cautions.push(`راجع إعدادات التجديد التلقائي قبل ${cd.maturityDate}.`);
  } else if (cd.daysElapsed < 180) {
    cautions.push("معظم الشهادات البنكية المصرية لا يمكن استردادها خلال أول 6 أشهر.");
  }

  if (cautions.length === 0) {
    cautions.push("تابع قرارات الفائدة للبنك المركزي قبل موعد الاستحقاق.");
  }

  return {
    ...cd,
    verdictLabel,
    actionSummary,
    highlights,
    cautions,
  };
}
