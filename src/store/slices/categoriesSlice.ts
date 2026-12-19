import type { StateCreator } from "zustand";
import { generateId } from "../../lib/utils";
import type { CategoriesSlice, WealthState } from "../types";

export const createCategoriesSlice: StateCreator<
  WealthState,
  [["zustand/persist", unknown]],
  [],
  CategoriesSlice
> = (set, get) => ({
  customCategories: [],

  addCustomCategory: (cat) => {
    const trimmed = cat.name.trim();
    if (!trimmed) return;
    const exists = get().customCategories.some(
      (c) =>
        c.name.toLowerCase() === trimmed.toLowerCase() &&
        c.type === cat.type,
    );
    if (exists) return;
    set((s) => ({
      customCategories: [
        ...s.customCategories,
        { ...cat, name: trimmed, id: generateId() },
      ],
    }));
  },

  deleteCustomCategory: (id) => {
    set((s) => ({
      customCategories: s.customCategories.filter((c) => c.id !== id),
    }));
  },
});
