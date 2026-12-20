import { describe, expect, it } from "vitest";
import type { Account } from "../../../types";
import { parseQuickAdd } from "../parseQuickAdd";

const ACCOUNTS: Account[] = [
  {
    id: "acc-cash",
    name: "Pocket Cash",
    type: "cash",
    balance: 2000,
    currency: "EGP",
    color: "#10b981",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "acc-cib",
    name: "CIB Bank",
    type: "bank",
    balance: 50000,
    currency: "EGP",
    color: "#3b82f6",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "acc-vf",
    name: "Vodafone Cash",
    type: "wallet",
    balance: 3000,
    currency: "EGP",
    color: "#ef4444",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "acc-card",
    name: "Visa Gold",
    type: "card",
    balance: 15000,
    currency: "EGP",
    color: "#f59e0b",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

const CASES: Array<{
  input: string;
  type: "expense" | "income";
  amount: number;
  category: string;
  accountId?: string;
}> = [
  {
    input: "قهوة 85 كاش",
    type: "expense",
    amount: 85,
    category: "Food & Dining",
    accountId: "acc-cash",
  },
  {
    input: "غداء ١٨٠ فيزا",
    type: "expense",
    amount: 180,
    category: "Food & Dining",
    accountId: "acc-card",
  },
  { input: "عشاء 350", type: "expense", amount: 350, category: "Food & Dining" },
  {
    input: "فطار 45 كاش",
    type: "expense",
    amount: 45,
    category: "Food & Dining",
    accountId: "acc-cash",
  },
  {
    input: "طلبات 290 فيزا",
    type: "expense",
    amount: 290,
    category: "Food & Dining",
    accountId: "acc-card",
  },
  {
    input: "سوبرماركت 620 كاش",
    type: "expense",
    amount: 620,
    category: "Groceries",
    accountId: "acc-cash",
  },
  {
    input: "كارفور 1,250.50 فيزا",
    type: "expense",
    amount: 1250.5,
    category: "Groceries",
    accountId: "acc-card",
  },
  {
    input: "أوبر 95 كاش",
    type: "expense",
    amount: 95,
    category: "Transportation",
    accountId: "acc-cash",
  },
  {
    input: "بنزين 450 بنك",
    type: "expense",
    amount: 450,
    category: "Transportation",
    accountId: "acc-cib",
  },
  {
    input: "كريم 110 محفظة",
    type: "expense",
    amount: 110,
    category: "Transportation",
    accountId: "acc-vf",
  },
  {
    input: "فاتورة كهرباء 320 فودافون",
    type: "expense",
    amount: 320,
    category: "Utilities",
    accountId: "acc-vf",
  },
  {
    input: "انترنت 520 بنك",
    type: "expense",
    amount: 520,
    category: "Utilities",
    accountId: "acc-cib",
  },
  {
    input: "إيجار 6500 بنك",
    type: "expense",
    amount: 6500,
    category: "Housing & Rent",
    accountId: "acc-cib",
  },
  {
    input: "صيدلية 215 كاش",
    type: "expense",
    amount: 215,
    category: "Healthcare",
    accountId: "acc-cash",
  },
  {
    input: "جيم 1200 فيزا",
    type: "expense",
    amount: 1200,
    category: "Subscriptions",
    accountId: "acc-card",
  },
  {
    input: "راتب 25000 بنك",
    type: "income",
    amount: 25000,
    category: "Salary",
    accountId: "acc-cib",
  },
  {
    input: "مرتب ٣٠٠٠٠ cib",
    type: "income",
    amount: 30000,
    category: "Salary",
    accountId: "acc-cib",
  },
  {
    input: "فريلانس 4500 محفظة",
    type: "income",
    amount: 4500,
    category: "Freelance",
    accountId: "acc-vf",
  },
  {
    input: "coffee 85 cash",
    type: "expense",
    amount: 85,
    category: "Food & Dining",
    accountId: "acc-cash",
  },
  {
    input: "uber 120 cash",
    type: "expense",
    amount: 120,
    category: "Transportation",
    accountId: "acc-cash",
  },
  {
    input: "groceries 750.25 card",
    type: "expense",
    amount: 750.25,
    category: "Groceries",
    accountId: "acc-card",
  },
  {
    input: "netflix 199 egp visa",
    type: "expense",
    amount: 199,
    category: "Subscriptions",
    accountId: "acc-card",
  },
  {
    input: "amazon 1.5k bank",
    type: "expense",
    amount: 1500,
    category: "Shopping",
    accountId: "acc-cib",
  },
  {
    input: "salary 20000 cib",
    type: "income",
    amount: 20000,
    category: "Salary",
    accountId: "acc-cib",
  },
  {
    input: "freelance 4500 cib",
    type: "income",
    amount: 4500,
    category: "Freelance",
    accountId: "acc-cib",
  },
  {
    input: "pharmacy 310 wallet",
    type: "expense",
    amount: 310,
    category: "Healthcare",
    accountId: "acc-vf",
  },
  {
    input: "cinema 240 cash",
    type: "expense",
    amount: 240,
    category: "Entertainment",
    accountId: "acc-cash",
  },
];

describe("parseQuickAdd", () => {
  for (const tc of CASES) {
    it(`parses "${tc.input}"`, () => {
      const parsed = parseQuickAdd(tc.input, { accounts: ACCOUNTS });
      expect(parsed).not.toBeNull();
      expect(parsed!.type).toBe(tc.type);
      expect(parsed!.amount).toBeCloseTo(tc.amount, 2);
      expect(parsed!.category).toBe(tc.category);
      if (tc.accountId) {
        expect(parsed!.accountId).toBe(tc.accountId);
      }
      expect(parsed!.note.length).toBeGreaterThan(0);
    });
  }

  it("matches custom categories and returns null without an amount", () => {
    const custom = parseQuickAdd("شيشة 120 كاش", {
      accounts: ACCOUNTS,
      customCategories: [{ id: "c1", name: "شيشة", type: "expense", color: "#000" }],
    });
    expect(custom?.category).toBe("شيشة");
    expect(parseQuickAdd("coffee only no price", { accounts: ACCOUNTS })).toBeNull();
    expect(parseQuickAdd("", { accounts: ACCOUNTS })).toBeNull();
  });
});
