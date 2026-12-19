import type { StateCreator } from "zustand";
import type { Iou, Installment } from "../../types";
import {
  generateId,
  todayISO,
  nextRecurrenceDate,
  parseLocalDate,
  convertTransferAmount,
  getAccountBalanceCurrency,
} from "../../lib/utils";
import { useToastStore } from "../useToastStore";
import { INITIAL_IOUS } from "../defaults";
import type { CommitmentsSlice, WealthState } from "../types";

export const createCommitmentsSlice: StateCreator<
  WealthState,
  [["zustand/persist", unknown]],
  [],
  CommitmentsSlice
> = (set, get) => ({
  ious: INITIAL_IOUS,
  installments: [],

  // Installments / BNPL Tracker
  addInstallment: (plan) => {
    const paid = Math.max(0, Math.min(plan.paidMonths, plan.totalMonths));
    const newPlan: Installment = {
      ...plan,
      paidMonths: paid,
      status: paid >= plan.totalMonths ? "completed" : "active",
      id: generateId(),
      createdAt: new Date().toISOString(),
    };
    set((s) => ({ installments: [newPlan, ...s.installments] }));
    useToastStore.getState().addToast({
      type: "success",
      message: `Installment plan "${plan.name}" added`,
    });
  },

  updateInstallment: (id, updates) => {
    set((s) => ({
      installments: s.installments.map((inst) => {
        if (inst.id !== id) return inst;
        const merged = { ...inst, ...updates };
        const clampedPaid = Math.max(
          0,
          Math.min(merged.paidMonths, merged.totalMonths),
        );
        return {
          ...merged,
          paidMonths: clampedPaid,
          status:
            clampedPaid >= merged.totalMonths ? "completed" : "active",
        };
      }),
    }));
  },

  deleteInstallment: (id) => {
    set((s) => ({
      installments: s.installments.filter((inst) => inst.id !== id),
    }));
    useToastStore.getState().addToast({
      type: "info",
      message: "Installment plan removed",
    });
  },

  payInstallment: (id, customDate) => {
    const inst = get().installments.find((i) => i.id === id);
    if (!inst || inst.status === "completed") return;

    const today = todayISO();
    const date = customDate || today;
    const nextPaid = inst.paidMonths + 1;
    const isDone = nextPaid >= inst.totalMonths;

    get().addTransaction({
      type: "expense",
      amount: inst.monthlyAmount,
      category: inst.category || "Debt & Loan Payments",
      note: `Installment (${nextPaid}/${inst.totalMonths}): ${inst.name}${inst.provider ? ` · ${inst.provider}` : ""}`,
      date,
      accountId: inst.accountId,
    });

    const anchorDay =
      inst.anchorDay ?? parseLocalDate(inst.nextDueDate).getDate();
    const nextDate = nextRecurrenceDate(
      inst.nextDueDate,
      "monthly",
      anchorDay,
    );

    set((s) => ({
      installments: s.installments.map((item) =>
        item.id === id
          ? {
              ...item,
              paidMonths: nextPaid,
              nextDueDate: nextDate,
              lastPaidDate: date,
              anchorDay,
              status: isDone ? "completed" : "active",
            }
          : item,
      ),
    }));

    useToastStore.getState().addToast({
      type: "success",
      message: isDone
        ? `🎉 Final installment paid for "${inst.name}"! Plan completed.`
        : `Paid installment ${nextPaid}/${inst.totalMonths} for "${inst.name}"`,
    });
  },

  // IOUs: Split, Lent & Borrowed
  addIou: (iou, deductFromAccount = true) => {
    const newId = generateId();
    const newIou: Iou = {
      ...iou,
      id: newId,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    set((s) => ({ ious: [newIou, ...s.ious] }));

    // Deduct from account if lent, or deposit if borrowed
    if (deductFromAccount && iou.accountId) {
      const today = todayISO();
      if (iou.type === "lent") {
        // Deduct from account balance, marked as IOU so excluded from personal spending categories
        get().addTransaction({
          type: "expense",
          amount: iou.amount,
          category: "Lent",
          note: `Lent to ${iou.personName}${iou.note ? ` - ${iou.note}` : ""}`,
          date: today,
          accountId: iou.accountId,
          isIou: true,
          iouId: newId,
        });
      } else if (iou.type === "borrowed") {
        // Add cash to account
        get().addTransaction({
          type: "income",
          amount: iou.amount,
          category: "Other",
          note: `Borrowed from ${iou.personName}${iou.note ? ` - ${iou.note}` : ""}`,
          date: today,
          accountId: iou.accountId,
          isIou: true,
          iouId: newId,
        });
      }
    }

    const cur = getAccountBalanceCurrency(
      get().accounts.find((a) => a.id === iou.accountId),
    );
    useToastStore.getState().addToast({
      type: "success",
      message: `IOU record created for ${iou.personName} (${iou.amount.toLocaleString()} ${cur})`,
    });
  },

  updateIou: (id, updates) => {
    set((s) => ({
      ious: s.ious.map((i) => (i.id === id ? { ...i, ...updates } : i)),
    }));
  },

  deleteIou: (id, reverseTransactions = false) => {
    const linked = get().transactions.filter((t) => t.iouId === id);
    set((s) => ({
      ious: s.ious.filter((i) => i.id !== id),
    }));
    if (reverseTransactions) {
      for (const tx of linked) get().deleteTransaction(tx.id);
    }
  },

  settleIou: (id, targetAccountId, partialAmount) => {
    const { ious, accounts, exchangeRates } = get();
    const iou = ious.find((i) => i.id === id);
    if (!iou || iou.status === "settled") return;

    if (partialAmount !== undefined) {
      if (!Number.isFinite(partialAmount) || partialAmount <= 0) return;
    }

    const settleAccountId = targetAccountId || iou.accountId;
    const iouAcc = accounts.find((a) => a.id === iou.accountId);
    const settleAcc = accounts.find((a) => a.id === settleAccountId);
    const today = todayISO();
    const settleCur = getAccountBalanceCurrency(settleAcc);

    const payAmountInIouCur =
      partialAmount !== undefined
        ? Math.min(partialAmount, iou.amount)
        : iou.amount;

    if (!(payAmountInIouCur > 0)) return;

    // Convert into settlement account currency if settling in a different currency
    const txAmount = convertTransferAmount(
      payAmountInIouCur,
      iouAcc,
      settleAcc,
      exchangeRates,
    );
    if (!Number.isFinite(txAmount) || txAmount <= 0) {
      useToastStore.getState().addToast({
        type: "error",
        message:
          "Missing exchange rate for cross-currency IOU settlement. Update Exchange Rates first.",
      });
      return;
    }

    const remaining = Math.max(
      0,
      Math.round((iou.amount - payAmountInIouCur) * 100) / 100,
    );
    const isFull = remaining < 0.01;

    set((s) => ({
      ious: s.ious.map((i) => {
        if (i.id !== id) return i;
        return {
          ...i,
          originalAmount: i.originalAmount ?? i.amount,
          amount: isFull ? i.originalAmount ?? i.amount : remaining,
          status: isFull ? "settled" : "pending",
          settledDate: isFull ? today : undefined,
        };
      }),
    }));

    // Return money / pay back
    if (iou.type === "lent") {
      get().addTransaction({
        type: "income",
        amount: txAmount,
        category: "Settlement",
        note: isFull
          ? `Settlement from ${iou.personName}`
          : `Partial settlement from ${iou.personName} (${remaining.toLocaleString()} left)`,
        date: today,
        accountId: settleAccountId,
        isIou: true,
        iouId: id,
      });
      useToastStore.getState().addToast({
        type: "success",
        message: isFull
          ? `Settled! Received ${txAmount.toLocaleString()} ${settleCur} back from ${iou.personName}`
          : `Partial payment received (${txAmount.toLocaleString()} ${settleCur}). Remaining: ${remaining.toLocaleString()} ${getAccountBalanceCurrency(iouAcc)}`,
      });
    } else {
      get().addTransaction({
        type: "expense",
        amount: txAmount,
        category: "Settlement",
        note: isFull
          ? `Repaid debt to ${iou.personName}`
          : `Partial repayment to ${iou.personName} (${remaining.toLocaleString()} left)`,
        date: today,
        accountId: settleAccountId,
        isIou: true,
        iouId: id,
      });
      useToastStore.getState().addToast({
        type: "success",
        message: isFull
          ? `Settled! Repaid ${txAmount.toLocaleString()} ${settleCur} to ${iou.personName}`
          : `Partial payment made (${txAmount.toLocaleString()} ${settleCur}). Remaining: ${remaining.toLocaleString()} ${getAccountBalanceCurrency(iouAcc)}`,
      });
    }
  },
});
