import { useStore } from "../store/useStore";

const TRANSLATIONS: Record<string, string> = {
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
  "pin.wrong": "Incorrect PIN. Try again.",
};

export function translate(_lang: string, key: string, fallback?: string): string {
  return TRANSLATIONS[key] ?? fallback ?? key;
}

export function useT() {
  const lang = "en";
  // keep reading store to avoid stale references
  useStore((s) => s.settings);
  const t = (key: string, fallback?: string) => translate(lang, key, fallback);
  return { t, lang, isRtl: false };
}
