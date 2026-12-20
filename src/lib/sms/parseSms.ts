import { normalizeDigits } from "../numerals";
import { todayISO } from "../utils";
import type { ParsedSmsTransaction, SmsSource } from "./types";

/**
 * Deterministic 64-bit FNV-1a-like hash on normalized SMS text for fast client-side deduplication.
 */
export function hashSms(text: string): string {
  const normalized = normalizeDigits(text).toLowerCase().replace(/\s+/g, " ").trim();
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0).toString(16).padStart(8, "0")}`;
}

function normalizeSmsText(raw: string): string {
  return normalizeDigits(raw)
    .replace(/٬/g, ",")
    .replace(/٫/g, ".")
    .replace(/[\u200e\u200f\u061c]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectSmsSource(normalized: string): SmsSource {
  const lower = normalized.toLowerCase();

  if (
    lower.includes("vodafone cash") ||
    lower.includes("vf cash") ||
    lower.includes("vfcash") ||
    normalized.includes("فودافون كاش") ||
    normalized.includes("محفظة فودافون")
  ) {
    return "vodafone_cash";
  }

  if (
    lower.includes("instapay") ||
    /\bipn\b/i.test(lower) ||
    normalized.includes("إنستاباي") ||
    normalized.includes("انستاباي") ||
    normalized.includes("انستا باي")
  ) {
    return "instapay";
  }

  if (
    /\bcib\b/i.test(lower) ||
    lower.includes("commercial international bank") ||
    normalized.includes("البنك التجاري الدولي")
  ) {
    return "cib";
  }

  if (
    /\bnbe\b/i.test(lower) ||
    lower.includes("national bank of egypt") ||
    normalized.includes("البنك الأهلي") ||
    normalized.includes("البنك الاهلي") ||
    normalized.includes("الأهلي المصري") ||
    normalized.includes("الاهلي المصري") ||
    normalized.includes("الأهلي نت")
  ) {
    return "nbe";
  }

  if (
    lower.includes("banque misr") ||
    lower.includes("bm online") ||
    /\bbm\b/i.test(lower) ||
    normalized.includes("بنك مصر")
  ) {
    return "banque_misr";
  }

  return "generic";
}

function normalizeCurrency(token: string): string {
  const up = token.toUpperCase().replace(/\./g, "").trim();
  if (up === "EGP" || up === "LE" || up === "EG" || token.includes("ج") || token.includes("جنيه")) {
    return "EGP";
  }
  if (up === "USD" || token.includes("دولار")) return "USD";
  if (up === "EUR" || token.includes("يورو")) return "EUR";
  if (up === "GBP") return "GBP";
  if (up === "SAR" || token.includes("ريال")) return "SAR";
  if (up === "AED" || token.includes("درهم")) return "AED";
  return "EGP";
}

const CURRENCY_TOKEN =
  "(?:EGP|LE|L\\.E\\.?|USD|EUR|GBP|SAR|AED|ج\\.م\\.?|جنيه(?:\\s*مصري)?|دولار|ريال|درهم)";
const AMOUNT_NUM = "(\\d{1,3}(?:,\\d{3})*(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)";

const BALANCE_BEFORE_RE =
  /(?:avail(?:able)?\s*(?:bal(?:ance)?)?|bal(?:ance)?|new\s*bal(?:ance)?|rem(?:aining)?|limit|الرصيد(?:\s*(?:الحالي|المتاح|المتبقي))?|رصيدك(?:\s*(?:الحالي|المتاح|المتبقي))?|الحد\s*المتاح)\s*(?:is|هو|:)?\s*$/i;

function extractAmountAndCurrency(
  normalized: string,
): { amount: number; currency: string; matchIndex: number } | null {
  const candidates: Array<{ amount: number; currency: string; matchIndex: number; score: number }> =
    [];

  const curBefore = new RegExp(`(${CURRENCY_TOKEN})\\s*${AMOUNT_NUM}`, "gi");
  const curAfter = new RegExp(`${AMOUNT_NUM}\\s*(${CURRENCY_TOKEN})`, "gi");

  const collect = (re: RegExp, curGroup: number, amtGroup: number) => {
    let m: RegExpExecArray | null;
    while ((m = re.exec(normalized)) !== null) {
      const amount = Number.parseFloat(m[amtGroup].replace(/,/g, ""));
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const before = normalized.slice(Math.max(0, m.index - 28), m.index);
      const isBalance = BALANCE_BEFORE_RE.test(before);
      candidates.push({
        amount,
        currency: normalizeCurrency(m[curGroup]),
        matchIndex: m.index,
        score: isBalance ? -10 : 10 - m.index / 1000,
      });
    }
  };

  collect(curBefore, 1, 2);
  collect(curAfter, 2, 1);

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  if (candidates[0].score < 0) return null;
  return candidates[0];
}

const INCOME_PATTERNS: RegExp[] = [
  /\b(?:credited|deposited|received|refund(?:ed)?|reversal|reversed|cashback|salary)\b/i,
  /\bincoming\s+transfer\b/i,
  /\btransfer\s+(?:from|received)\b/i,
  /تم\s*(?:إيداع|ايداع|استلام|إضافة|اضافة|رد|إرجاع|استرجاع)/,
  /تحويل\s*وارد/,
  /(?:إيداع|ايداع)\s*(?:نقدي|بمبلغ|مبلغ)/,
  /راتب|مرتب|كاش\s*باك/,
];

const EXPENSE_PATTERNS: RegExp[] = [
  /\b(?:debited|purchased?|spent|withdrawn?|withdrawal|paid|payment|deducted|charged|pos|atm|bill)\b/i,
  /\b(?:sent|transferred)\b/i,
  /\boutgoing\s+transfer\b/i,
  /تم\s*(?:خصم|سحب|دفع|شراء|تحويل|إرسال|ارسال|شحن|سداد)/,
  /عملية\s*(?:شراء|سحب|خصم|دفع)/,
  /(?:سحب\s*نقدي|مشتريات|شراء\s*بمبلغ|دفع\s*فاتورة|شحن\s*رصيد)/,
];

function detectTxType(normalized: string): "expense" | "income" | null {
  const isIncome = INCOME_PATTERNS.some((re) => re.test(normalized));
  const isExpense = EXPENSE_PATTERNS.some((re) => re.test(normalized));

  // Disambiguate "تم تحويل مبلغ ... إلى حسابك" (incoming) vs "تم تحويل مبلغ ... إلى 010..." (outgoing)
  if (/تم\s*تحويل|transferred/.test(normalized.toLowerCase())) {
    if (/(?:إلى|الى|to)\s*(?:حسابك|محفظتك|your\s*account)/i.test(normalized)) {
      return "income";
    }
    if (
      /(?:من|from)\s*(?:رقم|01\d|.+?)\s*(?:إلى|الى|to)\s*(?:حسابك|محفظتك|your)/i.test(normalized)
    ) {
      return "income";
    }
    if (/تم\s*استلام|received|credited|from\s+[A-Za-z]/i.test(normalized) && !isExpense) {
      return "income";
    }
    return "expense";
  }

  if (isIncome && !isExpense) return "income";
  if (isExpense) return "expense";
  if (isIncome) return "income";
  return null;
}

function extractDateISO(normalized: string, refDateISO: string): string {
  const isoMatch = normalized.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }
  const dmyMatch = normalized.match(
    /\b(0?[1-9]|[12]\d|3[01])[/.-](0?[1-9]|1[0-2])[/.-](20\d{2}|\d{2})\b/,
  );
  if (dmyMatch) {
    const year = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    return `${year}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
  }
  return refDateISO;
}

function extractAccountHint(normalized: string, source: SmsSource): string {
  const cardMatch = normalized.match(
    /(?:card|acct?|account|ending|بطاقة|بطاقتك|حساب|حسابك|رقم)\s*(?:no\.?|ending(?:\s*with)?|منت(?:هية|هي)\s*بـ?)?\s*[*xX•-]*(\d{4})\b/i,
  );
  if (cardMatch) return `${source}:*${cardMatch[1]}`;
  const maskedMatch = normalized.match(/(?:\*{2,}|x{2,}|X{2,})(\d{4})\b/);
  if (maskedMatch) return `${source}:*${maskedMatch[1]}`;
  return source;
}

function extractMerchant(
  normalized: string,
  source: SmsSource,
  type: "expense" | "income",
): string {
  const atMatch = normalized.match(
    /\b(?:at|from|to|merchant:?)\s+([A-Za-z0-9\u0600-\u06FF][A-Za-z0-9\u0600-\u06FF &._'-]{1,36}?)(?=\s+(?:on|dated?|avail|bal|ref|for|with|egp|usd|date|at|بتاريخ|الرصيد|رصيدك|رقم|برقم|في)\b|[.,;\n]|$)/i,
  );
  if (atMatch?.[1]) {
    return atMatch[1].trim();
  }

  const arMatch = normalized.match(
    /(?:لدى|من|إلى|الى|لـ)\s+([\u0600-\u06FFA-Za-z0-9][^\n.,;]{1,32}?)(?=\s+(?:بتاريخ|يوم|الرصيد|رصيدك|رقم|برقم|مبلغ|بقيمة|ج\.م|جنيه|EGP|في)\b|[.,;\n]|$)/,
  );
  if (arMatch?.[1]) {
    return arMatch[1].trim();
  }

  if (/atm|سحب نقدي/i.test(normalized)) return "ATM Withdrawal";
  if (type === "income") return `Incoming (${source.toUpperCase()})`;
  return `Transaction (${source.toUpperCase()})`;
}

const CATEGORY_RULES: Array<{ re: RegExp; category: string }> = [
  {
    re: /uber|careem|indrive|didi|swvl|taxi|petrol|fuel|total|mobil|chillout|أوبر|كريم|بنزين|وقود/i,
    category: "Transportation",
  },
  {
    re: /talabat|breadfast|starbucks|costa|mcdonald|kfc|burger|cilantro|tbs|cafe|coffee|restaurant|طلبات|كافيه|قهوة|مطعم/i,
    category: "Food & Dining",
  },
  {
    re: /carrefour|spinneys|seoudi|hyper|kazyon|bim|metro\s*market|oscar|gourmet|كارفور|سعودي|سوبرماركت|كازيون|مترو ماركت/i,
    category: "Groceries",
  },
  {
    re: /vodafone|orange|etisalat|we\s|telecom|electricity|water|gas|fawry|كهرباء|مياه|غاز|فوري|فاتورة|شحن|انترنت|نت/i,
    category: "Utilities",
  },
  {
    re: /netflix|spotify|apple|google|youtube|shahid|anghami|openai|chatgpt|microsoft|adobe|نتفليكس|سبوتيفاي|شاهد/i,
    category: "Subscriptions",
  },
  {
    re: /pharmacy|elezaby|seif|hospital|clinic|lab|medical|صيدلية|العزبي|سيف|مستشفى|عيادة/i,
    category: "Healthcare",
  },
  {
    re: /amazon|noon|jumia|zara|h&m|ikea|mall|city\s*stars|أمازون|امازون|نون|جوميا/i,
    category: "Shopping",
  },
  {
    re: /salary|payroll|مرتب|راتب/i,
    category: "Salary",
  },
];

function inferCategory(normalized: string, merchant: string, type: "expense" | "income"): string {
  const haystack = `${merchant} ${normalized}`;
  for (const rule of CATEGORY_RULES) {
    if (rule.re.test(haystack)) {
      if (type === "income" && rule.category !== "Salary") continue;
      return rule.category;
    }
  }
  return type === "income" ? "Other Income" : "Other";
}

export function parseSmsMessage(
  raw: string,
  refDateISO: string = todayISO(),
): ParsedSmsTransaction | null {
  if (!raw || raw.trim().length < 10) return null;
  const normalized = normalizeSmsText(raw);
  const amountInfo = extractAmountAndCurrency(normalized);
  if (!amountInfo) return null;

  const type = detectTxType(normalized);
  if (!type) return null;

  const source = detectSmsSource(normalized);
  const dateISO = extractDateISO(normalized, refDateISO);
  const accountHint = extractAccountHint(normalized, source);
  const merchant = extractMerchant(normalized, source, type);
  const category = inferCategory(normalized, merchant, type);

  return {
    source,
    type,
    amount: amountInfo.amount,
    currency: amountInfo.currency,
    merchant,
    category,
    accountHint,
    dateISO,
    rawText: raw.trim(),
    rawHash: hashSms(raw),
  };
}

export function parseSmsBatch(
  batchText: string,
  refDateISO: string = todayISO(),
): ParsedSmsTransaction[] {
  const trimmed = batchText.trim();
  if (!trimmed) return [];

  // Prefer blank-line separation; fall back to per-line parsing if each line is a standalone SMS
  const blocks = trimmed
    .split(/\r?\n\s*\r?\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  const results: ParsedSmsTransaction[] = [];
  for (const block of blocks) {
    const whole = parseSmsMessage(block, refDateISO);
    if (whole && !block.includes("\n")) {
      results.push(whole);
      continue;
    }
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 1) {
      const lineParsed = lines
        .map((l) => parseSmsMessage(l, refDateISO))
        .filter((x): x is ParsedSmsTransaction => x !== null);
      if (lineParsed.length >= 2) {
        results.push(...lineParsed);
        continue;
      }
    }
    if (whole) results.push(whole);
  }
  return results;
}
