import type {
  Account,
  Transaction,
  Budget,
  SavingsGoal,
  RecurringBill,
  Iou,
  Installment,
  CustomCategory,
  AppLanguage,
  ExchangeRates,
  SafeToSpendResult,
  NetWorthBreakdown,
} from "../types";

export type ThemeMode = "system" | "light" | "dark" | "amoled";
export type NumeralSystem = "latin" | "arabic";
export type DashboardWidgetId =
  | "overview"
  | "net_worth"
  | "combined_wealth"
  | "recent_activity"
  | "forecast"
  | "insights"
  | "commitments_donut";

export interface DashboardWidgetPref {
  id: DashboardWidgetId;
  visible: boolean;
}

export interface AutoBackupSettings {
  enabled: boolean;
  frequency: "daily" | "weekly";
  keepLast: number;
  lastRunAt: string | null;
}

export interface AppSettings {
  defaultCurrency: string;
  dateFormat: "MMM D, YYYY" | "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD";
  weekStartsOn: "sunday" | "monday" | "saturday";
  monthStartsOnDay: number; // 1 to 31 (e.g. 26 for salary payday)
  notificationsEnabled: boolean;
  language: AppLanguage;
  pinHash: string | null;
  autoLockOnResume: boolean;
  biometricCredentialId: string | null;
  showInvestmentsOnDashboard: boolean;
  theme: ThemeMode;
  haptics: boolean;
  onboardingCompleted: boolean;
  numerals: NumeralSystem;
  dashboardLayout: DashboardWidgetPref[];
  autoBackup?: AutoBackupSettings;
  smsAccountMap?: Record<string, string>;
  importedSmsHashes?: string[];
}

export interface AccountsSlice {
  accounts: Account[];
  addAccount: (account: Omit<Account, "id" | "createdAt">) => void;
  updateAccount: (id: string, updates: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
  reconcileAccountBalance: (accountId: string, actualBalance: number, note?: string) => void;
  getAccountById: (id: string) => Account | undefined;
}

export interface TransactionsSlice {
  transactions: Transaction[];
  addTransaction: (tx: Omit<Transaction, "id" | "createdAt">) => void;
  updateTransaction: (id: string, updates: Omit<Transaction, "id" | "createdAt">) => void;
  deleteTransaction: (id: string) => void;
  stopRecurringTransaction: (id: string) => void;
  processRecurringTransactions: () => void;
}

export interface CategoriesSlice {
  customCategories: CustomCategory[];
  addCustomCategory: (cat: Omit<CustomCategory, "id">) => void;
  deleteCustomCategory: (id: string) => void;
}

export interface RecurringSlice {
  recurring: RecurringBill[];
  addRecurringBill: (bill: Omit<RecurringBill, "id" | "createdAt">) => void;
  updateRecurring: (id: string, updates: Partial<RecurringBill>) => void;
  toggleRecurringStatus: (id: string) => void;
  deleteRecurringBill: (id: string) => void;
  markBillAsPaid: (id: string, customDate?: string) => void;
}

export interface BudgetsGoalsSlice {
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  addBudget: (budget: Omit<Budget, "id" | "createdAt">) => void;
  updateBudget: (id: string, updates: Partial<Budget>) => void;
  deleteBudget: (id: string) => void;
  addSavingsGoal: (goal: Omit<SavingsGoal, "id" | "createdAt">) => void;
  updateSavingsGoal: (id: string, updates: Partial<SavingsGoal>) => void;
  deleteSavingsGoal: (id: string) => void;
  /** When the goal has a linked account and `fromAccountId` is given, the amount is transferred into it. */
  contributeSavingsGoal: (id: string, amount: number, fromAccountId?: string) => void;
}

export interface CommitmentsSlice {
  ious: Iou[];
  installments: Installment[];
  addInstallment: (plan: Omit<Installment, "id" | "createdAt" | "status">) => void;
  updateInstallment: (id: string, updates: Partial<Installment>) => void;
  deleteInstallment: (id: string) => void;
  payInstallment: (id: string, customDate?: string) => void;
  addIou: (iou: Omit<Iou, "id" | "createdAt" | "status">, deductFromAccount?: boolean) => void;
  updateIou: (id: string, updates: Partial<Iou>) => void;
  /** When `reverseTransactions` is true the IOU's ledger entries are deleted and balances restored. */
  deleteIou: (id: string, reverseTransactions?: boolean) => void;
  settleIou: (id: string, targetAccountId?: string, partialAmount?: number) => void;
}

export interface AnalyticsSlice {
  monthlyBudgetTarget: number;
  setMonthlyBudgetTarget: (target: number) => void;
  getSafeToSpend: () => SafeToSpendResult;
  getNetWorthBreakdown: () => NetWorthBreakdown;
  getAccount30DayNetFlow: (accountId: string) => number;
}

export interface SettingsDataSlice {
  exchangeRates: ExchangeRates;
  ratesUpdatedAt: string | null;
  lastBackupDate: string | null;
  transactionsSinceLastBackup: number;
  privacyMode: boolean;
  isDemoData: boolean;
  settings: AppSettings;
  togglePrivacyMode: () => void;
  updateSettings: (updates: Partial<AppSettings>) => void;
  dismissDemoMode: () => void;
  loadDemoData: () => void;
  startFresh: () => void;
  updateExchangeRates: (rates: Partial<ExchangeRates>) => void;
  recordBackup: () => void;
  isBackupNeeded: () => boolean;
  importData: (data: {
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
    lastBackupDate?: string | null;
    settings?: Partial<AppSettings>;
  }) => void;
  clearAll: () => void;
}

export type WealthState = AccountsSlice &
  TransactionsSlice &
  CategoriesSlice &
  RecurringSlice &
  BudgetsGoalsSlice &
  CommitmentsSlice &
  AnalyticsSlice &
  SettingsDataSlice;
