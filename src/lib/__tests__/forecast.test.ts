import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXCHANGE_RATES,
  type Account,
  type Installment,
  type RecurringBill,
} from "../../types";
import { computeBalanceForecast } from "../forecast";

const ACCOUNTS: Account[] = [
  {
    id: "acc-1",
    name: "Main",
    type: "bank",
    balance: 10000,
    currency: "EGP",
    color: "#3b82f6",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

describe("computeBalanceForecast", () => {
  it("projects 30-day recurring income and expense accurately", () => {
    const recurring: RecurringBill[] = [
      {
        id: "r1",
        name: "Rent",
        amount: 4000,
        frequency: "monthly",
        nextDueDate: "2026-12-25",
        accountId: "acc-1",
        type: "expense",
        category: "Housing & Rent",
        status: "active",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "r2",
        name: "Salary",
        amount: 15000,
        frequency: "monthly",
        nextDueDate: "2027-01-01",
        accountId: "acc-1",
        type: "income",
        category: "Salary",
        status: "active",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];

    const res = computeBalanceForecast({
      startingLiquidCash: 10000,
      recurring,
      installments: [],
      transactions: [],
      accounts: ACCOUNTS,
      exchangeRates: DEFAULT_EXCHANGE_RATES,
      horizonDays: 30,
      startDate: "2026-12-20",
    });

    expect(res.points).toHaveLength(31);
    expect(res.scheduledOutflow).toBe(4000);
    expect(res.scheduledInflow).toBe(15000);
    expect(res.endBalance).toBe(21000);
    expect(res.firstNegativeDate).toBeNull();
  });

  it("detects negative balance date from upcoming installments over 90 days", () => {
    const installments: Installment[] = [
      {
        id: "i1",
        name: "Laptop Plan",
        totalAmount: 18000,
        monthlyAmount: 3000,
        totalMonths: 6,
        paidMonths: 2,
        nextDueDate: "2026-12-28",
        accountId: "acc-1",
        category: "Debt & Loan Payments",
        status: "active",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];

    const res = computeBalanceForecast({
      startingLiquidCash: 5000,
      recurring: [],
      installments,
      transactions: [],
      accounts: ACCOUNTS,
      exchangeRates: DEFAULT_EXCHANGE_RATES,
      horizonDays: 90,
      startDate: "2026-12-20",
    });

    expect(res.scheduledOutflow).toBe(9000);
    expect(res.firstNegativeDate).toBe("2027-01-28");
    expect(res.endBalance).toBe(-4000);
  });

  it("subtracts average trailing variable daily spend when enabled", () => {
    const base = computeBalanceForecast({
      startingLiquidCash: 10000,
      recurring: [],
      installments: [],
      transactions: [
        {
          id: "t1",
          type: "expense",
          amount: 3000,
          category: "Food & Dining",
          note: "Food",
          date: "2026-12-10",
          accountId: "acc-1",
          createdAt: "2026-12-10T00:00:00.000Z",
        },
      ],
      accounts: ACCOUNTS,
      exchangeRates: DEFAULT_EXCHANGE_RATES,
      horizonDays: 30,
      includeVariableSpend: true,
      startDate: "2026-12-20",
    });

    expect(base.avgDailyVariableSpend).toBe(100);
    expect(base.endBalance).toBe(7000);
  });
});
