import { normalizeDigits } from "../numerals";
import type { Account, CustomCategory } from "../../types";

export interface ParsedQuickAdd {
  type: "expense" | "income";
  amount: number;
  category: string;
  accountId?: string;
  note: string;
}

const INCOME_KEYWORDS = [
  "salary",
  "payroll",
  "bonus",
  "freelance",
  "dividend",
  "refund",
  "income",
  "received",
  "deposit",
  "راتب",
  "مرتب",
  "مكافأة",
  "فريلانس",
  "أرباح",
  "ارباح",
  "دخل",
  "استلمت",
  "إيداع",
  "ايداع",
  "تحصيل",
  "عائد",
];

const CATEGORY_KEYWORDS: Array<{
  type: "expense" | "income";
  category: string;
  words: string[];
}> = [
  {
    type: "income",
    category: "Salary",
    words: ["salary", "payroll", "paycheck", "راتب", "مرتب"],
  },
  {
    type: "income",
    category: "Freelance",
    words: ["freelance", "project", "client", "فريلانس", "مشروع", "عميل"],
  },
  {
    type: "income",
    category: "Investment Returns",
    words: ["dividend", "dividends", "interest", "coupon", "أرباح", "ارباح", "عائد", "فوائد"],
  },
  {
    type: "income",
    category: "Gift / Bonus",
    words: ["bonus", "gift", "هدية", "مكافأة", "عيدية"],
  },
  {
    type: "expense",
    category: "Food & Dining",
    words: [
      "coffee",
      "cafe",
      "espresso",
      "latte",
      "lunch",
      "dinner",
      "breakfast",
      "food",
      "restaurant",
      "pizza",
      "burger",
      "shawarma",
      "talabat",
      "starbucks",
      "costa",
      "قهوة",
      "كافيه",
      "اسبريسو",
      "لاتيه",
      "شاي",
      "غداء",
      "غدا",
      "عشاء",
      "عشا",
      "فطار",
      "فطور",
      "أكل",
      "اكل",
      "مطعم",
      "طلبات",
      "بيتزا",
      "برجر",
      "شاورما",
    ],
  },
  {
    type: "expense",
    category: "Groceries",
    words: [
      "groceries",
      "grocery",
      "supermarket",
      "market",
      "carrefour",
      "spinneys",
      "breadfast",
      "vegetables",
      "milk",
      "bread",
      "سوبرماركت",
      "ماركت",
      "كارفور",
      "سبينيس",
      "خضار",
      "فاكهة",
      "لبن",
      "عيش",
      "خبز",
      "مشتريات البيت",
      "بقالة",
    ],
  },
  {
    type: "expense",
    category: "Transportation",
    words: [
      "uber",
      "careem",
      "indrive",
      "taxi",
      "metro",
      "bus",
      "transport",
      "fuel",
      "gas",
      "petrol",
      "parking",
      "أوبر",
      "اوبر",
      "كريم",
      "تاكسي",
      "مترو",
      "مواصلات",
      "بنزين",
      "سولار",
      "ركنة",
      "ميكروباص",
    ],
  },
  {
    type: "expense",
    category: "Utilities",
    words: [
      "internet",
      "wifi",
      "electricity",
      "electric",
      "water",
      "bill",
      "mobile",
      "recharge",
      "نت",
      "انترنت",
      "إنترنت",
      "كهرباء",
      "كهربا",
      "مياه",
      "ميه",
      "غاز",
      "فاتورة",
      "شحن",
      "باقة",
      "تليفون",
    ],
  },
  {
    type: "expense",
    category: "Housing & Rent",
    words: ["rent", "maintenance", "إيجار", "ايجار", "سكن", "صيانة"],
  },
  {
    type: "expense",
    category: "Subscriptions",
    words: [
      "netflix",
      "spotify",
      "subscription",
      "icloud",
      "youtube",
      "gym",
      "نتفليكس",
      "سبوتيفاي",
      "اشتراك",
      "جيم",
    ],
  },
  {
    type: "expense",
    category: "Healthcare",
    words: [
      "pharmacy",
      "medicine",
      "doctor",
      "clinic",
      "hospital",
      "lab",
      "صيدلية",
      "دواء",
      "دوا",
      "دكتور",
      "عيادة",
      "مستشفى",
      "تحاليل",
      "كشف",
    ],
  },
  {
    type: "expense",
    category: "Shopping",
    words: [
      "amazon",
      "noon",
      "clothes",
      "shoes",
      "shopping",
      "mall",
      "أمازون",
      "امازون",
      "نون",
      "لبس",
      "ملابس",
      "شوز",
      "تسوق",
      "مول",
    ],
  },
  {
    type: "expense",
    category: "Entertainment",
    words: ["cinema", "movie", "games", "gaming", "outing", "سينما", "فيلم", "ألعاب", "خروجة"],
  },
  {
    type: "expense",
    category: "Education",
    words: ["course", "book", "books", "tuition", "كورس", "كتاب", "كتب", "مصاريف دراسة", "دروس"],
  },
];

const ACCOUNT_TYPE_ALIASES: Array<{ type: Account["type"]; words: string[] }> = [
  { type: "cash", words: ["cash", "pocket", "كاش", "نقدي", "نقداً", "جيب"] },
  {
    type: "card",
    words: ["credit", "visa", "mastercard", "card", "فيزا", "ماستر", "كارت", "كريدت"],
  },
  { type: "debit_card", words: ["debit", "ديبت", "ميزة"] },
  {
    type: "wallet",
    words: [
      "wallet",
      "vodafone",
      "instapay",
      "orange",
      "etisalat",
      "محفظة",
      "فودافون",
      "انستاباي",
      "إنستاباي",
    ],
  },
  { type: "bank", words: ["bank", "cib", "nbe", "ahly", "misr", "بنك", "الأهلي", "الاهلي", "مصر"] },
  { type: "savings", words: ["savings", "ادخار", "توفير"] },
];

const FILLER_WORDS = new Set([
  "egp",
  "le",
  "usd",
  "eur",
  "sar",
  "aed",
  "جنيه",
  "ج.م",
  "جم",
  "دولار",
  "في",
  "من",
  "على",
  "بـ",
  "on",
  "at",
  "from",
  "with",
  "via",
  "for",
]);

function escapeRe(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasWord(text: string, word: string): boolean {
  const lowerText = text.toLowerCase();
  const lowerWord = word.toLowerCase();
  if (/[\u0600-\u06FF]/.test(lowerWord)) {
    return lowerText.includes(lowerWord);
  }
  return new RegExp(`(?:^|[^a-z0-9])${escapeRe(lowerWord)}(?:$|[^a-z0-9])`, "i").test(lowerText);
}

function extractAmount(normalized: string): { amount: number; rawToken: string } | null {
  const match = normalized.match(
    /\b(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(k|الف|ألف)?\b/i,
  );
  if (!match) return null;
  let amount = Number.parseFloat(match[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (match[2]) amount *= 1000;
  return { amount, rawToken: match[0] };
}

function matchAccount(
  normalized: string,
  accounts: Account[],
): { accountId: string; matchedToken: string } | null {
  if (accounts.length === 0) return null;
  const lower = normalized.toLowerCase();

  // 1. Direct account name match (longest name first)
  const byLen = [...accounts].sort((a, b) => b.name.length - a.name.length);
  for (const acc of byLen) {
    const nameLower = acc.name.toLowerCase().trim();
    if (nameLower.length >= 2 && lower.includes(nameLower)) {
      return { accountId: acc.id, matchedToken: acc.name };
    }
  }

  // 2. Alias match by account type
  for (const alias of ACCOUNT_TYPE_ALIASES) {
    for (const w of alias.words) {
      if (hasWord(normalized, w)) {
        const acc = accounts.find((a) => a.type === alias.type);
        if (acc) return { accountId: acc.id, matchedToken: w };
        // Also check account name containing the alias word (e.g. "Vodafone Cash" typed as wallet)
        const nameMatch = accounts.find((a) => a.name.toLowerCase().includes(w.toLowerCase()));
        if (nameMatch) return { accountId: nameMatch.id, matchedToken: w };
      }
    }
  }

  return null;
}

export function parseQuickAdd(
  input: string,
  ctx: { accounts: Account[]; customCategories?: CustomCategory[] } = { accounts: [] },
): ParsedQuickAdd | null {
  const normalized = normalizeDigits(input).replace(/٬/g, ",").replace(/٫/g, ".").trim();
  if (!normalized) return null;

  const amt = extractAmount(normalized);
  if (!amt) return null;

  const isIncome = INCOME_KEYWORDS.some((kw) => hasWord(normalized, kw));
  const type: "expense" | "income" = isIncome ? "income" : "expense";

  const matchedAcc = matchAccount(normalized, ctx.accounts);

  // Category detection: custom categories first, then built-in dictionary
  let category = type === "income" ? "Other Income" : "Other";
  const customMatch = (ctx.customCategories ?? []).find(
    (c) => c.type === type && hasWord(normalized, c.name),
  );
  if (customMatch) {
    category = customMatch.name;
  } else {
    for (const entry of CATEGORY_KEYWORDS) {
      if (entry.type !== type) continue;
      if (entry.words.some((w) => hasWord(normalized, w))) {
        category = entry.category;
        break;
      }
    }
  }

  // Build clean note by stripping amount token, matched account alias, and filler words
  let noteRaw = normalized.replace(amt.rawToken, " ");
  if (matchedAcc) {
    noteRaw = noteRaw.replace(new RegExp(escapeRe(matchedAcc.matchedToken), "ig"), " ");
  }
  const noteParts = noteRaw
    .split(/\s+/)
    .map((p) => p.replace(/^[,.\-–—]+|[,.\-–—]+$/g, "").trim())
    .filter((p) => p.length > 0 && !FILLER_WORDS.has(p.toLowerCase()));

  const note = noteParts.join(" ").trim() || category;

  return {
    type,
    amount: amt.amount,
    category,
    accountId: matchedAcc?.accountId,
    note,
  };
}
