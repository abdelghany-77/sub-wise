import { todayISO, tryAmountInBase } from "./utils";
import type { Account, ExchangeRates, Installment, RecurringBill, Transaction } from "../types";

export interface ForecastPoint {
  date: string;
  label: string;
  balance: number;
  delta: number;
  events: string[];
}

export interface ForecastResult {
  points: ForecastPoint[];
  endBalance: number;
  lowestBalance: number;
  lowestDate: string;
  firstNegativeDate: string | null;
  scheduledInflow: number;
  scheduledOutflow: number;
  avgDailyVariableSpend: number;
}

export interface ComputeForecastInput {
  startingLiquidCash: number;
  recurring: RecurringBill[];
  installments: Installment[];
  transactions: Transaction[];
  accounts: Account[];
  exchangeRates: ExchangeRates;
  horizonDays: 30 | 90;
  includeVariableSpend?: boolean;
  startDate?: string;
}

function addDays(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.slice(0, 10).split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function addMonthsClamped(baseISO: string, months: number, anchorDay: number): string {
  const [y, m] = baseISO.slice(0, 10).split("-").map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const clamped = Math.min(Math.max(1, anchorDay), lastDay);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

function parseAnchorDay(iso: string, fallback?: number): number {
  if (typeof fallback === "number" && fallback >= 1 && fallback <= 31) return fallback;
  const day = Number(iso.slice(8, 10));
  return Number.isFinite(day) && day >= 1 ? day : 1;
}

export function computeBalanceForecast({
  startingLiquidCash,
  recurring,
  installments,
  transactions,
  accounts,
  exchangeRates,
  horizonDays,
  includeVariableSpend = false,
  startDate = todayISO(),
}: ComputeForecastInput): ForecastResult {
  const endDate = addDays(startDate, horizonDays);
  const accMap = new Map(accounts.map((a) => [a.id, a]));

  // Map date -> { delta, events }
  const schedule = new Map<string, { inflow: number; outflow: number; events: string[] }>();
  const pushEvent = (date: string, amount: number, isIncome: boolean, label: string) => {
    if (date <= startDate || date > endDate) return;
    let bucket = schedule.get(date);
    if (!bucket) {
      bucket = { inflow: 0, outflow: 0, events: [] };
      schedule.set(date, bucket);
    }
    if (isIncome) bucket.inflow += amount;
    else bucket.outflow += amount;
    bucket.events.push(label);
  };

  // 1. Recurring bills (monthly / yearly)
  for (const bill of recurring) {
    if ((bill.status ?? "active") !== "active") continue;
    const baseAmt =
      tryAmountInBase(bill.amount, accMap.get(bill.accountId), exchangeRates) ?? bill.amount;
    if (!Number.isFinite(baseAmt) || baseAmt <= 0) continue;

    let due = bill.nextDueDate;
    const anchor = parseAnchorDay(due, bill.anchorDay);
    let safety = 0;
    while (due <= startDate && safety < 24) {
      due = addMonthsClamped(due, bill.frequency === "yearly" ? 12 : 1, anchor);
      safety++;
    }
    while (due <= endDate && safety < 60) {
      pushEvent(due, baseAmt, bill.type === "income", bill.name);
      due = addMonthsClamped(due, bill.frequency === "yearly" ? 12 : 1, anchor);
      safety++;
    }
  }

  // 2. Active unpaid installments
  for (const inst of installments) {
    if (inst.status === "completed") continue;
    const remaining = Math.max(0, inst.totalMonths - inst.paidMonths);
    if (remaining === 0) continue;
    const baseAmt =
      tryAmountInBase(inst.monthlyAmount, accMap.get(inst.accountId), exchangeRates) ??
      inst.monthlyAmount;
    if (!Number.isFinite(baseAmt) || baseAmt <= 0) continue;

    let due = inst.nextDueDate;
    const anchor = parseAnchorDay(due, inst.anchorDay);
    let count = 0;
    let safety = 0;
    while (due <= startDate && safety < 24) {
      due = addMonthsClamped(due, 1, anchor);
      safety++;
    }
    while (due <= endDate && count < remaining && safety < 60) {
      pushEvent(due, baseAmt, false, inst.name);
      due = addMonthsClamped(due, 1, anchor);
      count++;
      safety++;
    }
  }

  // 3. Trailing 30-day average non-recurring variable expense
  const windowStart = addDays(startDate, -30);
  let trailingVarSpend = 0;
  for (const tx of transactions) {
    if (tx.type !== "expense" || tx.isRecurring || tx.isIou || tx.isReconciliation) continue;
    if (tx.date > windowStart && tx.date <= startDate) {
      const baseAmt = tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ?? 0;
      if (baseAmt > 0) trailingVarSpend += baseAmt;
    }
  }
  const avgDailyVariableSpend = trailingVarSpend / 30;

  // Build daily points
  let balance = startingLiquidCash;
  let lowestBalance = balance;
  let lowestDate = startDate;
  let firstNegativeDate: string | null = balance < 0 ? startDate : null;
  let scheduledInflow = 0;
  let scheduledOutflow = 0;

  const points: ForecastPoint[] = [
    {
      date: startDate,
      label: startDate.slice(5),
      balance: Math.round(balance),
      delta: 0,
      events: [],
    },
  ];

  for (let d = 1; d <= horizonDays; d++) {
    const date = addDays(startDate, d);
    const bucket = schedule.get(date);
    const inflow = bucket?.inflow ?? 0;
    const outflow = bucket?.outflow ?? 0;
    const varSpend = includeVariableSpend ? avgDailyVariableSpend : 0;
    const delta = inflow - outflow - varSpend;

    scheduledInflow += inflow;
    scheduledOutflow += outflow;
    balance += delta;

    if (balance < lowestBalance) {
      lowestBalance = balance;
      lowestDate = date;
    }
    if (firstNegativeDate === null && balance < 0) {
      firstNegativeDate = date;
    }

    points.push({
      date,
      label: date.slice(5),
      balance: Math.round(balance),
      delta: Math.round(delta),
      events: bucket?.events ?? [],
    });
  }

  return {
    points,
    endBalance: Math.round(balance),
    lowestBalance: Math.round(lowestBalance),
    lowestDate,
    firstNegativeDate,
    scheduledInflow: Math.round(scheduledInflow),
    scheduledOutflow: Math.round(scheduledOutflow),
    avgDailyVariableSpend: Math.round(avgDailyVariableSpend),
  };
}
