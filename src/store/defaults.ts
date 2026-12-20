import type { RecurringBill, Iou } from "../types";
import { addDaysISO } from "../lib/utils";
import type { AppSettings, DashboardWidgetPref } from "./types";

// Migrate localStorage key from old "subwise-wealth-data" to "walleteer-wealth-data"
(function migrateStorageKey() {
  const OLD_KEY = "subwise-wealth-data";
  const NEW_KEY = "walleteer-wealth-data";
  try {
    const oldData = localStorage.getItem(OLD_KEY);
    if (oldData && !localStorage.getItem(NEW_KEY)) {
      localStorage.setItem(NEW_KEY, oldData);
      localStorage.removeItem(OLD_KEY);
    }
  } catch {
    // Silently ignore storage errors
  }
})();

export const DEFAULT_DASHBOARD_LAYOUT: DashboardWidgetPref[] = [
  { id: "overview", visible: true },
  { id: "net_worth", visible: true },
  { id: "recent_activity", visible: true },
  { id: "combined_wealth", visible: true },
  { id: "forecast", visible: true },
  { id: "insights", visible: true },
  { id: "commitments_donut", visible: true },
];

export const DEFAULT_SETTINGS: AppSettings = {
  defaultCurrency: "EGP",
  dateFormat: "MMM D, YYYY",
  weekStartsOn: "saturday",
  monthStartsOnDay: 1,
  notificationsEnabled: true,
  language: "en",
  pinHash: null,
  autoLockOnResume: false,
  biometricCredentialId: null,
  showInvestmentsOnDashboard: true,
  theme: "dark",
  haptics: true,
  onboardingCompleted: false,
  numerals: "latin",
  dashboardLayout: DEFAULT_DASHBOARD_LAYOUT,
  autoBackup: {
    enabled: false,
    frequency: "weekly",
    keepLast: 5,
    lastRunAt: null,
  },
};

export const INITIAL_RECURRING: RecurringBill[] = [
  {
    id: "rec-1",
    name: "Home Internet & Fiber",
    amount: 520,
    frequency: "monthly",
    nextDueDate: addDaysISO(3),
    accountId: "acc-1",
    type: "expense",
    category: "Utilities",
    status: "active",
    createdAt: new Date().toISOString(),
  },
  {
    id: "rec-2",
    name: "Gym & Fitness Membership",
    amount: 1200,
    frequency: "monthly",
    nextDueDate: addDaysISO(5),
    accountId: "acc-1",
    type: "expense",
    category: "Personal Care",
    status: "active",
    createdAt: new Date().toISOString(),
  },
  {
    id: "rec-3",
    name: "Netflix & Spotify Bundle",
    amount: 450,
    frequency: "monthly",
    nextDueDate: addDaysISO(12),
    accountId: "acc-1",
    type: "expense",
    category: "Subscriptions",
    status: "active",
    createdAt: new Date().toISOString(),
  },
];

export const INITIAL_IOUS: Iou[] = [
  {
    id: "iou-1",
    personName: "Ahmed Tarek",
    amount: 2500,
    type: "lent", // Owed to user
    accountId: "acc-1",
    dueDate: addDaysISO(10),
    note: "Emergency weekend loan",
    status: "pending",
    createdAt: new Date().toISOString(),
  },
  {
    id: "iou-2",
    personName: "Mohamed Samir",
    amount: 1400,
    type: "borrowed", // User owes
    accountId: "acc-1",
    dueDate: addDaysISO(15),
    note: "Group dinner split contribution",
    status: "pending",
    createdAt: new Date().toISOString(),
  },
];
