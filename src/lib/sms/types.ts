export type SmsSource = "cib" | "nbe" | "banque_misr" | "vodafone_cash" | "instapay" | "generic";

export interface ParsedSmsTransaction {
  source: SmsSource;
  type: "expense" | "income";
  amount: number;
  currency: string;
  merchant: string;
  category: string;
  accountHint: string;
  dateISO: string;
  rawText: string;
  rawHash: string;
}

export const SMS_SOURCE_LABELS: Record<SmsSource, { en: string; ar: string }> = {
  cib: { en: "CIB", ar: "CIB التجاري الدولي" },
  nbe: { en: "NBE (Al Ahly)", ar: "البنك الأهلي المصري" },
  banque_misr: { en: "Banque Misr", ar: "بنك مصر" },
  vodafone_cash: { en: "Vodafone Cash", ar: "فودافون كاش" },
  instapay: { en: "InstaPay", ar: "إنستاباي" },
  generic: { en: "Other Bank / Wallet", ar: "بنك / محفظة أخرى" },
};
