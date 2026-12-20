import type { AppSettings } from "../store/useStore";
import type { InvestmentsSnapshot } from "../store/useInvestmentsStore";
import {
  DEFAULT_EXCHANGE_RATES,
  type Account,
  type AccountType,
  type Budget,
  type CustomCategory,
  type ExchangeRates,
  type Installment,
  type Iou,
  type RecurringBill,
  type SavingsGoal,
  type Transaction,
  type TransactionType,
} from "../types";

export interface ImportPayload {
  accounts: Account[];
  transactions: Transaction[];
  budgets?: Budget[];
  savingsGoals?: SavingsGoal[];
  recurring?: RecurringBill[];
  ious?: Iou[];
  installments?: Installment[];
  customCategories?: CustomCategory[];
  exchangeRates?: ExchangeRates;
  monthlyBudgetTarget?: number;
  settings?: Partial<AppSettings>;
  investmentsPortfolio?: Partial<InvestmentsSnapshot>;
}

const VALID_ACCOUNT_TYPES = new Set<AccountType>([
  "bank",
  "wallet",
  "debit_card",
  "card",
  "cash",
  "savings",
  "investment",
]);

const VALID_TX_TYPES = new Set<TransactionType>(["income", "expense", "transfer"]);
const VALID_ASSET_TYPES = new Set(["standard", "foreign_currency", "gold_24k", "gold_21k"]);
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const ISO_DATE_PREFIX_RE = /^\d{4}-\d{2}-\d{2}/;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function isValidDateString(v: unknown): v is string {
  if (typeof v !== "string" || !ISO_DATE_PREFIX_RE.test(v)) return false;
  const [y, m, d] = v.slice(0, 10).split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(y, m - 1, d);
  return check.getFullYear() === y && check.getMonth() === m - 1 && check.getDate() === d;
}

export function validateBackupPayload(
  raw: unknown,
): { ok: true; payload: ImportPayload } | { ok: false; error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "Backup file must be a JSON object." };
  }

  if (!Array.isArray(raw.accounts) || !Array.isArray(raw.transactions)) {
    return {
      ok: false,
      error: "Backup file is missing required accounts or transactions arrays.",
    };
  }

  // Validate accounts
  for (let i = 0; i < raw.accounts.length; i++) {
    const acc = raw.accounts[i];
    if (!isPlainObject(acc)) {
      return { ok: false, error: `Account #${i + 1} is malformed.` };
    }
    if (!isNonEmptyString(acc.id) || !isNonEmptyString(acc.name)) {
      return { ok: false, error: `Account #${i + 1} is missing an id or name.` };
    }
    if (!VALID_ACCOUNT_TYPES.has(acc.type as AccountType)) {
      return {
        ok: false,
        error: `Account "${acc.name}" has an invalid type.`,
      };
    }
    if (!isFiniteNumber(acc.balance)) {
      return {
        ok: false,
        error: `Account "${acc.name}" has an invalid balance.`,
      };
    }
    if (!isNonEmptyString(acc.currency)) {
      return {
        ok: false,
        error: `Account "${acc.name}" is missing a valid currency.`,
      };
    }
    if (acc.assetType !== undefined && !VALID_ASSET_TYPES.has(String(acc.assetType))) {
      return {
        ok: false,
        error: `Account "${acc.name}" has an invalid assetType.`,
      };
    }
    if (acc.unitBalance !== undefined && !isFiniteNumber(acc.unitBalance)) {
      return {
        ok: false,
        error: `Account "${acc.name}" has an invalid unitBalance.`,
      };
    }
    if (
      acc.exchangeRateToBase !== undefined &&
      (!isFiniteNumber(acc.exchangeRateToBase) || acc.exchangeRateToBase <= 0)
    ) {
      return {
        ok: false,
        error: `Account "${acc.name}" has an invalid exchangeRateToBase.`,
      };
    }
  }

  // Validate transactions
  for (let i = 0; i < raw.transactions.length; i++) {
    const tx = raw.transactions[i];
    if (!isPlainObject(tx)) {
      return { ok: false, error: `Transaction #${i + 1} is malformed.` };
    }
    if (!isNonEmptyString(tx.id) || !isNonEmptyString(tx.accountId)) {
      return {
        ok: false,
        error: `Transaction #${i + 1} is missing an id or accountId.`,
      };
    }
    if (!VALID_TX_TYPES.has(tx.type as TransactionType)) {
      return {
        ok: false,
        error: `Transaction #${i + 1} has an invalid type.`,
      };
    }
    if (!isFiniteNumber(tx.amount) || tx.amount < 0) {
      return {
        ok: false,
        error: `Transaction #${i + 1} has an invalid amount.`,
      };
    }
    if (!isValidDateString(tx.date)) {
      return {
        ok: false,
        error: `Transaction #${i + 1} has an invalid date.`,
      };
    }
    if (tx.toAmount !== undefined && (!isFiniteNumber(tx.toAmount) || tx.toAmount <= 0)) {
      return {
        ok: false,
        error: `Transaction #${i + 1} has an invalid transfer destination amount.`,
      };
    }
    if (tx.type === "transfer") {
      if (!isNonEmptyString(tx.toAccountId) || tx.toAccountId === tx.accountId) {
        return {
          ok: false,
          error: `Transfer transaction #${i + 1} has an invalid destination account.`,
        };
      }
    }
    if (
      tx.tags !== undefined &&
      (!Array.isArray(tx.tags) || tx.tags.some((t) => typeof t !== "string"))
    ) {
      return {
        ok: false,
        error: `Transaction #${i + 1} has invalid tags.`,
      };
    }
    if (tx.hasReceipt !== undefined && typeof tx.hasReceipt !== "boolean") {
      return {
        ok: false,
        error: `Transaction #${i + 1} has invalid hasReceipt flag.`,
      };
    }
  }

  // Optional arrays validation
  const optionalArrayKeys = [
    "budgets",
    "savingsGoals",
    "recurring",
    "ious",
    "installments",
    "customCategories",
  ] as const;

  for (const key of optionalArrayKeys) {
    if (raw[key] !== undefined && !Array.isArray(raw[key])) {
      return { ok: false, error: `Field "${key}" must be an array.` };
    }
  }

  if (Array.isArray(raw.budgets)) {
    for (let i = 0; i < raw.budgets.length; i++) {
      const b = raw.budgets[i];
      if (
        !isPlainObject(b) ||
        !isNonEmptyString(b.id) ||
        !isNonEmptyString(b.category) ||
        !isFiniteNumber(b.limit) ||
        b.limit <= 0 ||
        !isNonEmptyString(b.currency)
      ) {
        return { ok: false, error: `Budget #${i + 1} is malformed.` };
      }
    }
  }

  if (Array.isArray(raw.savingsGoals)) {
    for (let i = 0; i < raw.savingsGoals.length; i++) {
      const g = raw.savingsGoals[i];
      if (
        !isPlainObject(g) ||
        !isNonEmptyString(g.id) ||
        !isNonEmptyString(g.name) ||
        !isFiniteNumber(g.targetAmount) ||
        g.targetAmount <= 0 ||
        !isFiniteNumber(g.currentAmount) ||
        g.currentAmount < 0 ||
        !isNonEmptyString(g.currency)
      ) {
        return { ok: false, error: `Savings goal #${i + 1} is malformed.` };
      }
    }
  }

  if (Array.isArray(raw.recurring)) {
    for (let i = 0; i < raw.recurring.length; i++) {
      const r = raw.recurring[i];
      if (
        !isPlainObject(r) ||
        !isNonEmptyString(r.id) ||
        !isNonEmptyString(r.name) ||
        !isFiniteNumber(r.amount) ||
        r.amount <= 0 ||
        !isValidDateString(r.nextDueDate) ||
        (r.frequency !== "monthly" && r.frequency !== "yearly") ||
        (r.type !== "income" && r.type !== "expense")
      ) {
        return { ok: false, error: `Recurring bill #${i + 1} is malformed.` };
      }
    }
  }

  if (Array.isArray(raw.ious)) {
    for (let i = 0; i < raw.ious.length; i++) {
      const iou = raw.ious[i];
      if (
        !isPlainObject(iou) ||
        !isNonEmptyString(iou.id) ||
        !isNonEmptyString(iou.personName) ||
        !isFiniteNumber(iou.amount) ||
        iou.amount < 0 ||
        (iou.type !== "lent" && iou.type !== "borrowed") ||
        (iou.status !== "pending" && iou.status !== "settled")
      ) {
        return { ok: false, error: `IOU #${i + 1} is malformed.` };
      }
    }
  }

  if (Array.isArray(raw.installments)) {
    for (let i = 0; i < raw.installments.length; i++) {
      const inst = raw.installments[i];
      if (
        !isPlainObject(inst) ||
        !isNonEmptyString(inst.id) ||
        !isNonEmptyString(inst.name) ||
        !isFiniteNumber(inst.monthlyAmount) ||
        inst.monthlyAmount <= 0 ||
        !isFiniteNumber(inst.totalMonths) ||
        inst.totalMonths <= 0 ||
        !isFiniteNumber(inst.paidMonths) ||
        inst.paidMonths < 0
      ) {
        return { ok: false, error: `Installment #${i + 1} is malformed.` };
      }
    }
  }

  // Sanitize exchangeRates (reject prototype pollution & non-positive rates)
  let safeRates: ExchangeRates | undefined;
  if (raw.exchangeRates !== undefined) {
    if (!isPlainObject(raw.exchangeRates)) {
      return { ok: false, error: 'Field "exchangeRates" must be an object.' };
    }
    const sanitized: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw.exchangeRates)) {
      if (DANGEROUS_KEYS.has(k)) {
        return { ok: false, error: "Invalid key in exchangeRates." };
      }
      if (!isFiniteNumber(v) || v <= 0) {
        return {
          ok: false,
          error: `Exchange rate for "${k}" must be a positive finite number.`,
        };
      }
      sanitized[k] = v;
    }
    safeRates = { ...DEFAULT_EXCHANGE_RATES, ...sanitized };
  }

  let monthlyBudgetTarget: number | undefined;
  if (raw.monthlyBudgetTarget !== undefined) {
    if (!isFiniteNumber(raw.monthlyBudgetTarget) || raw.monthlyBudgetTarget < 0) {
      return {
        ok: false,
        error: 'Field "monthlyBudgetTarget" must be a non-negative number.',
      };
    }
    monthlyBudgetTarget = raw.monthlyBudgetTarget;
  }

  let safeSettings: Partial<AppSettings> | undefined;
  if (raw.settings !== undefined) {
    if (!isPlainObject(raw.settings)) {
      return { ok: false, error: 'Field "settings" must be an object.' };
    }
    for (const k of Object.keys(raw.settings)) {
      if (DANGEROUS_KEYS.has(k)) {
        return { ok: false, error: "Invalid key in settings." };
      }
    }
    safeSettings = raw.settings as Partial<AppSettings>;
  }

  let safeInvestments: Partial<InvestmentsSnapshot> | undefined;
  if (raw.investmentsPortfolio !== undefined) {
    if (!isPlainObject(raw.investmentsPortfolio)) {
      return {
        ok: false,
        error: 'Field "investmentsPortfolio" must be an object.',
      };
    }
    const inv = raw.investmentsPortfolio;
    if (
      (inv.holdings !== undefined && !Array.isArray(inv.holdings)) ||
      (inv.watchlist !== undefined && !Array.isArray(inv.watchlist))
    ) {
      return {
        ok: false,
        error: "Investments portfolio holdings/watchlist must be arrays.",
      };
    }
    safeInvestments = inv as Partial<InvestmentsSnapshot>;
  }

  return {
    ok: true,
    payload: {
      accounts: raw.accounts as Account[],
      transactions: raw.transactions as Transaction[],
      budgets: raw.budgets as Budget[] | undefined,
      savingsGoals: raw.savingsGoals as SavingsGoal[] | undefined,
      recurring: raw.recurring as RecurringBill[] | undefined,
      ious: raw.ious as Iou[] | undefined,
      installments: raw.installments as Installment[] | undefined,
      customCategories: raw.customCategories as CustomCategory[] | undefined,
      exchangeRates: safeRates,
      monthlyBudgetTarget,
      settings: safeSettings,
      investmentsPortfolio: safeInvestments,
    },
  };
}
