import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  Car,
  CircleDollarSign,
  Clapperboard,
  Cpu,
  Gift,
  GraduationCap,
  HandCoins,
  HandHeart,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  Receipt,
  Repeat,
  Scale,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Undo2,
  Users,
  Utensils,
  Wallet,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  CATEGORY_COLORS,
  DEFAULT_MUTED_COLOR,
  type CustomCategory,
  type Transaction,
  type TransactionType,
} from "../../types";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "Food & Dining": Utensils,
  Groceries: ShoppingCart,
  Shopping: ShoppingBag,
  Transportation: Car,
  "Housing & Rent": Home,
  Utilities: Zap,
  Healthcare: HeartPulse,
  Entertainment: Clapperboard,
  Education: GraduationCap,
  Travel: Plane,
  "Personal Care": Sparkles,
  Insurance: ShieldCheck,
  Subscriptions: Repeat,
  "Bills & Fees": Receipt,
  "Family & Kids": Users,
  "Gifts & Donations": Gift,
  "Debt & Loan Payments": HandCoins,
  "Vehicle & Maintenance": Wrench,
  "Technology & Software": Cpu,
  "Work & Business": Briefcase,
  Sadaqah: HandHeart,
  Salary: Briefcase,
  Freelance: Laptop,
  Business: Building2,
  "Investment Returns": TrendingUp,
  "Rental Income": Home,
  Gift: Gift,
  Refund: Undo2,
  Transfer: ArrowLeftRight,
  Adjustment: Scale,
  "Balance Reconciliation": Scale,
  Lent: HandCoins,
  Settlement: HandCoins,
};

function normalizeCategoryKey(category: string): string {
  if (category.startsWith("Balance Reconciliation")) return "Balance Reconciliation";
  if (category.startsWith("Lent")) return "Lent";
  if (category.startsWith("Settlement")) return "Settlement";
  return category;
}

export function getCategoryIcon(category: string, type: TransactionType): LucideIcon {
  const normalized = normalizeCategoryKey(category);
  if (CATEGORY_ICONS[normalized]) return CATEGORY_ICONS[normalized];
  if (type === "transfer") return ArrowLeftRight;
  return type === "income" ? Wallet : CircleDollarSign;
}

export function getCategoryColor(
  tx: Pick<Transaction, "category" | "type">,
  customCategories?: CustomCategory[],
): string {
  if (tx.type === "transfer") return CATEGORY_COLORS.Transfer;
  const custom = customCategories?.find((c) => c.name === tx.category);
  if (custom) return custom.color;
  const normalized = normalizeCategoryKey(tx.category);
  return CATEGORY_COLORS[normalized] ?? DEFAULT_MUTED_COLOR;
}

export interface TxTypeMeta {
  label: string;
  sign: "+" | "-" | "";
  text: string;
  softBg: string;
  border: string;
  /** Tailwind gradient used to tint the detail popup hero. */
  heroGradient: string;
  hex: string;
}

export const TX_TYPE_META: Record<TransactionType, TxTypeMeta> = {
  income: {
    label: "Income",
    sign: "+",
    text: "text-up",
    softBg: "bg-up/15",
    border: "border-up/30",
    heroGradient: "bg-card",
    hex: "var(--up)",
  },
  expense: {
    label: "Expense",
    sign: "-",
    text: "text-down",
    softBg: "bg-down/15",
    border: "border-down/30",
    heroGradient: "bg-card",
    hex: "var(--down)",
  },
  transfer: {
    label: "Transfer",
    sign: "",
    text: "text-accent",
    softBg: "bg-accent/15",
    border: "border-accent/30",
    heroGradient: "bg-card",
    hex: "var(--accent)",
  },
};
