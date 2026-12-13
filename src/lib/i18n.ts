import { useStore } from "../store/useStore";
import type { AccountType, AppLanguage } from "../types";

const EN: Record<string, string> = {
  // Nav & Pages
  "nav.dashboard": "Dashboard",
  "nav.home": "Home",
  "nav.accounts": "Accounts",
  "nav.transactions": "Transactions",
  "nav.activity": "Activity",
  "nav.commitments": "Bills & IOUs",
  "nav.bills": "Bills",
  "nav.installments": "Installments",
  "nav.ious": "IOUs & Splits",
  "nav.budgets": "Budgets & Goals",
  "nav.investments": "Investments",
  "nav.goals": "Savings Goals",
  "nav.reports": "Reports",
  "nav.settings": "Settings",
  "nav.more": "More",
  "nav.quickAdd": "Add",
  "nav.addTransaction": "Add Transaction",
  "nav.search": "Search...",
  "nav.lockApp": "Lock App",
  "nav.hideAmounts": "Hide amounts",
  "nav.showAmounts": "Show amounts",
  // Subtitles
  "sub.dashboard": "Overview & daily safe-to-spend pace",
  "sub.accounts": "Manage cards, wallets & balances",
  "sub.transactions": "Browse history & spending analytics",
  "sub.commitments": "Bills, installments & shared IOUs",
  "sub.budgets": "Spending limits, targets & savings goals",
  "sub.investments": "Standalone personal stocks, gold & fixed-income profile",
  "sub.goals": "Monitor savings milestones",
  "sub.reports": "Analyze spending & cash-flow insights",
  "sub.settings": "Preferences, security & backup",
  // Demo banner
  "demo.title": "Viewing sample demo data",
  "demo.desc":
    "Explore freely, or clear the sample entries to start tracking your real finances.",
  "demo.startFresh": "Start Fresh",
  "demo.dismiss": "Dismiss",
  // Commitments tabs
  "tab.bills": "Bills & Subs",
  "tab.installments": "Installments",
  "tab.ious": "IOUs & Splits",
  // Common
  "common.save": "Save",
  "common.cancel": "Cancel",
  "common.delete": "Delete",
  "common.edit": "Edit",
  "common.close": "Close",
  "common.confirm": "Confirm",
  "common.paid": "Paid",
  "common.active": "Active",
  "common.paused": "Paused",
  "common.completed": "Completed",
  "common.today": "Today",
  "common.yesterday": "Yesterday",
  // PIN
  "pin.title": "Unlock Walleteer",
  "pin.subtitle": "Enter your 4-digit security PIN",
  "pin.bioSubtitle": "Use fingerprint / FaceID or enter your 4-digit PIN",
  "pin.wrong": "Incorrect PIN. Try again.",
};

const AR: Record<string, string> = {
  // Nav & Pages
  "nav.dashboard": "الرئيسية",
  "nav.home": "الرئيسية",
  "nav.accounts": "الحسابات",
  "nav.transactions": "المعاملات",
  "nav.activity": "المعاملات",
  "nav.commitments": "الفواتير والالتزامات",
  "nav.bills": "الفواتير",
  "nav.installments": "الأقساط",
  "nav.ious": "الديون والسلف",
  "nav.budgets": "الميزانيات والأهداف",
  "nav.investments": "الاستثمارات",
  "nav.goals": "أهداف الادخار",
  "nav.reports": "التقارير",
  "nav.settings": "الإعدادات",
  "nav.more": "المزيد",
  "nav.quickAdd": "إضافة",
  "nav.addTransaction": "إضافة معاملة",
  "nav.search": "بحث...",
  "nav.lockApp": "قفل التطبيق",
  "nav.hideAmounts": "إخفاء الأرقام",
  "nav.showAmounts": "إظهار الأرقام",
  // Subtitles
  "sub.dashboard": "نظرة عامة وحد الصرف اليومي الآمن",
  "sub.accounts": "إدارة البطاقات والمحافظ والأرصدة",
  "sub.transactions": "سجل العمليات وتحليل المصروفات",
  "sub.commitments": "الفواتير والأقساط والديون المشتركة",
  "sub.budgets": "حدود الصرف الشهرية وأهداف الادخار",
  "sub.investments": "محفظة مستقلة للأسهم والذهب والشهادات",
  "sub.goals": "متابعة خطط وأهداف الادخار",
  "sub.reports": "تحليل المصروفات والتدفقات النقدية",
  "sub.settings": "اللغة والتفضيلات والأمان والنسخ الاحتياطي",
  // Demo banner
  "demo.title": "أنت تستعرض بيانات تجريبية",
  "demo.desc": "تصفّح بحرية أو امسح البيانات التجريبية للبدء بأرقامك الحقيقية.",
  "demo.startFresh": "ابدأ من جديد",
  "demo.dismiss": "إخفاء",
  // Commitments tabs
  "tab.bills": "الفواتير والاشتراكات",
  "tab.installments": "الأقساط",
  "tab.ious": "الديون والسلف",
  // Common
  "common.save": "حفظ",
  "common.cancel": "إلغاء",
  "common.delete": "حذف",
  "common.edit": "تعديل",
  "common.close": "إغلاق",
  "common.confirm": "تأكيد",
  "common.paid": "مدفوع",
  "common.active": "نشط",
  "common.paused": "متوقف",
  "common.completed": "مكتمل",
  "common.today": "اليوم",
  "common.yesterday": "أمس",
  // PIN
  "pin.title": "فتح Walleteer",
  "pin.subtitle": "أدخل رمز الحماية المكوّن من 4 أرقام",
  "pin.bioSubtitle": "استخدم البصمة أو أدخل رمز الحماية المكوّن من 4 أرقام",
  "pin.wrong": "الرمز غير صحيح، حاول مرة أخرى.",
};

const CATEGORY_AR: Record<string, string> = {
  "Food & Dining": "طعام ومطاعم",
  Groceries: "بقالة وسوبرماركت",
  Shopping: "تسوق ومشتريات",
  Transportation: "مواصلات وتنقل",
  "Housing & Rent": "سكن وإيجار",
  Utilities: "فواتير وخدمات",
  Healthcare: "صحة وعلاج",
  Entertainment: "ترفيه وخروجات",
  Education: "تعليم وكورسات",
  Travel: "سفر ورحلات",
  "Personal Care": "عناية شخصية",
  Insurance: "تأمين",
  Subscriptions: "اشتراكات",
  "Bills & Fees": "فواتير ورسوم",
  "Family & Kids": "عائلة وأطفال",
  "Gifts & Donations": "هدايا وتبرعات",
  "Debt & Loan Payments": "سداد ديون وأقساط",
  "Vehicle & Maintenance": "سيارة وصيانة",
  "Technology & Software": "تقنية وبرامج",
  "Work & Business": "عمل وأعمال",
  Sadaqah: "صدقة",
  Other: "أخرى",
  Salary: "راتب",
  Freelance: "عمل حر",
  Business: "تجارة وأعمال",
  "Investment Returns": "عوائد استثمار",
  "Rental Income": "دخل إيجار",
  Gift: "هدية",
  Refund: "استرداد",
  Transfer: "تحويل",
  Adjustment: "تسوية رصيد",
  "Balance Reconciliation": "مطابقة رصيد",
  Lent: "سلفة مُقرضة",
  Settlement: "تسوية دين",
};

const ACCOUNT_TYPE_AR: Record<AccountType, string> = {
  bank: "حساب بنكي",
  wallet: "محفظة إلكترونية",
  debit_card: "بطاقة خصم",
  card: "بطاقة ائتمان",
  cash: "نقدي (كاش)",
  savings: "حساب ادخار",
  investment: "حساب استثمار",
};

export function translate(lang: AppLanguage, key: string, fallback?: string): string {
  const dict = lang === "ar" ? AR : EN;
  return dict[key] ?? EN[key] ?? fallback ?? key;
}

export function translateCategory(category: string, lang: AppLanguage): string {
  if (lang !== "ar") return category;
  return CATEGORY_AR[category] ?? category;
}

export function translateAccountType(type: AccountType, lang: AppLanguage): string {
  if (lang !== "ar") {
    const enMap: Record<AccountType, string> = {
      bank: "Bank Account",
      wallet: "Digital Wallet",
      debit_card: "Debit Card",
      card: "Credit Card",
      cash: "Cash",
      savings: "Savings",
      investment: "Investment",
    };
    return enMap[type] ?? type;
  }
  return ACCOUNT_TYPE_AR[type] ?? type;
}

export function useT() {
  const rawLang = useStore((s) => s.settings.language);
  const lang: AppLanguage = rawLang === "ar" ? "ar" : "en";
  const isRtl = lang === "ar";
  const t = (key: string, fallback?: string) => translate(lang, key, fallback);
  const tr = (en: string, ar: string) => (isRtl ? ar : en);
  return { t, tr, lang, isRtl };
}
