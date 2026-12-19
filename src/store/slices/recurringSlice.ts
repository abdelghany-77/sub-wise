import type { StateCreator } from "zustand";
import type { RecurringBill } from "../../types";
import {
  generateId,
  todayISO,
  nextRecurrenceDate,
  parseLocalDate,
  getAccountBalanceCurrency,
} from "../../lib/utils";
import { useToastStore } from "../useToastStore";
import { NotificationService } from "../../lib/NotificationService";
import { INITIAL_RECURRING } from "../defaults";
import type { RecurringSlice, WealthState } from "../types";

export const createRecurringSlice: StateCreator<
  WealthState,
  [["zustand/persist", unknown]],
  [],
  RecurringSlice
> = (set, get) => ({
  recurring: INITIAL_RECURRING,

  addRecurringBill: (bill) => {
    const newBill: RecurringBill = {
      ...bill,
      id: generateId(),
      status: bill.status || "active",
      createdAt: new Date().toISOString(),
    };
    set((s) => ({ recurring: [...s.recurring, newBill] }));
    const cur = getAccountBalanceCurrency(
      get().accounts.find((a) => a.id === bill.accountId),
    );
    if (get().settings.notificationsEnabled !== false) {
      NotificationService.scheduleBillReminder(newBill, cur).catch(() => {});
    }
    useToastStore.getState().addToast({
      type: "success",
      message: `Recurring bill "${bill.name}" added successfully`,
    });
  },

  updateRecurring: (id, updates) => {
    set((s) => ({
      recurring: s.recurring.map((r) =>
        r.id === id
          ? {
              ...r,
              ...updates,
              // A manually edited due date resets the month-end anchor
              ...(updates.nextDueDate && updates.anchorDay === undefined
                ? { anchorDay: undefined }
                : {}),
            }
          : r,
      ),
    }));
    const updated = get().recurring.find((r) => r.id === id);
    if (updated && get().settings.notificationsEnabled !== false) {
      const cur = getAccountBalanceCurrency(
        get().accounts.find((a) => a.id === updated.accountId),
      );
      NotificationService.scheduleBillReminder(updated, cur).catch(() => {});
    }
    useToastStore.getState().addToast({
      type: "info",
      message: `Recurring commitment updated`,
    });
  },

  toggleRecurringStatus: (id) => {
    const bill = get().recurring.find((r) => r.id === id);
    if (!bill) return;
    const currentStatus = bill.status ?? "active";
    const nextStatus = currentStatus === "active" ? "paused" : "active";
    set((s) => ({
      recurring: s.recurring.map((r) =>
        r.id === id ? { ...r, status: nextStatus } : r,
      ),
    }));
    if (
      nextStatus === "active" &&
      get().settings.notificationsEnabled !== false
    ) {
      const cur = getAccountBalanceCurrency(
        get().accounts.find((a) => a.id === bill.accountId),
      );
      NotificationService.scheduleBillReminder(
        { ...bill, status: "active" },
        cur,
      ).catch(() => {});
    } else {
      NotificationService.cancelBillReminder(bill.id).catch(() => {});
    }
    useToastStore.getState().addToast({
      type: "info",
      message: `"${bill.name}" is now ${nextStatus === "active" ? "Active" : "Paused"}`,
    });
  },

  deleteRecurringBill: (id) => {
    NotificationService.cancelBillReminder(id).catch(() => {});
    set((s) => ({
      recurring: s.recurring.filter((r) => r.id !== id),
    }));
    useToastStore.getState().addToast({
      type: "info",
      message: "Commitment deleted",
    });
  },

  markBillAsPaid: (id, customDate) => {
    const bill = get().recurring.find((r) => r.id === id);
    if (!bill || bill.status === "paused") return;

    const today = todayISO();
    const date = customDate || today;

    // 1. Log transaction into chosen account
    get().addTransaction({
      type: bill.type,
      amount: bill.amount,
      category: bill.category,
      note: `Recurring: ${bill.name} (Auto-logged)`,
      date,
      accountId: bill.accountId,
    });

    // 2. Advance the due date by at least one cycle, catching up if it was overdue
    const anchorDay =
      bill.anchorDay ?? parseLocalDate(bill.nextDueDate).getDate();
    let nextDate = nextRecurrenceDate(
      bill.nextDueDate,
      bill.frequency,
      anchorDay,
    );
    let skipped = 0;
    while (nextDate <= today && skipped < 120) {
      nextDate = nextRecurrenceDate(nextDate, bill.frequency, anchorDay);
      skipped++;
    }
    set((s) => ({
      recurring: s.recurring.map((r) =>
        r.id === id
          ? { ...r, nextDueDate: nextDate, lastPaidDate: date, anchorDay }
          : r,
      ),
    }));

    const updatedBill = get().recurring.find((r) => r.id === id);
    if (updatedBill && get().settings.notificationsEnabled !== false) {
      const cur = getAccountBalanceCurrency(
        get().accounts.find((a) => a.id === updatedBill.accountId),
      );
      NotificationService.scheduleBillReminder(updatedBill, cur).catch(
        () => {},
      );
    }

    useToastStore.getState().addToast({
      type: "success",
      message:
        `${bill.type === "income" ? "Received" : "Paid"} "${bill.name}". Next due ${nextDate}` +
        (skipped > 0
          ? ` (skipped ${skipped} missed cycle${skipped > 1 ? "s" : ""})`
          : ""),
    });
  },
});
