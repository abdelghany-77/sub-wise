import type { FormEvent } from "react";
import { Tags, Plus, X } from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { cn } from "../../../lib/utils";
import { PRESET_COLORS, type CustomCategory } from "../../../types";
import { useT } from "../../../lib/i18n";
import { SectionHeader } from "./settingsShared";

interface CategoriesSettingsSectionProps {
  customCategories: CustomCategory[];
  newCatName: string;
  setNewCatName: (val: string) => void;
  newCatType: "expense" | "income";
  setNewCatType: (val: "expense" | "income") => void;
  newCatColor: string;
  setNewCatColor: (val: string) => void;
  onAddCategory: (e: FormEvent) => void;
  onDeleteCategory: (id: string) => void;
}

export function CategoriesSettingsSection({
  customCategories,
  newCatName,
  setNewCatName,
  newCatType,
  setNewCatType,
  newCatColor,
  setNewCatColor,
  onAddCategory,
  onDeleteCategory,
}: CategoriesSettingsSectionProps) {
  const { tr } = useT();

  return (
    <Card padding="sm" className="space-y-3 lg:col-span-2">
      <SectionHeader
        icon={Tags}
        tint="sky"
        title={tr("Custom Categories", "التصنيفات المخصصة")}
        description={tr(
          "Create your own expense or income categories for transactions, budgets, and reports",
          "أنشئ تصنيفاتك الخاصة للمصروفات أو الدخل في المعاملات والميزانيات والتقارير",
        )}
      />
      <form
        onSubmit={onAddCategory}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <input
          type="text"
          placeholder={tr("e.g. Coffee, Pet Care, Bonus...", "مثال: قهوة، مواصلات، مكافأة...")}
          value={newCatName}
          onChange={(e) => setNewCatName(e.target.value)}
          className="input-base text-xs py-2 flex-1"
        />
        <select
          value={newCatType}
          onChange={(e) =>
            setNewCatType(e.target.value as "expense" | "income")
          }
          className="input-base text-xs py-2 sm:w-32 [&>option]:bg-[#111827]"
          aria-label="Category type"
        >
          <option value="expense">{tr("Expense", "مصروف")}</option>
          <option value="income">{tr("Income", "دخل")}</option>
        </select>
        <div className="flex items-center gap-1.5 justify-between sm:justify-start">
          <div className="flex items-center gap-1">
            {PRESET_COLORS.slice(0, 6).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewCatColor(c)}
                aria-label={`Color ${c}`}
                className={cn(
                  "w-6 h-6 rounded-full transition-transform",
                  newCatColor === c
                    ? "ring-2 ring-white scale-110"
                    : "opacity-60 hover:opacity-100",
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <Button
            type="submit"
            size="sm"
            icon={<Plus size={14} />}
            disabled={!newCatName.trim()}
          >
            {tr("Add", "إضافة")}
          </Button>
        </div>
      </form>

      {customCategories.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {customCategories.map((c) => (
            <span
              key={c.id}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full text-xs bg-white/[0.04] border border-white/[0.08] text-white/85"
            >
              <span
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: c.color }}
              />
              <span>{c.name}</span>
              <span className="text-[10px] text-white/35 capitalize">
                ({c.type})
              </span>
              <button
                type="button"
                onClick={() => onDeleteCategory(c.id)}
                aria-label={`Delete category ${c.name}`}
                className="p-0.5 rounded-full text-white/40 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}
