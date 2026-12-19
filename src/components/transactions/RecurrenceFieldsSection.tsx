import { Repeat } from "lucide-react";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type { TxFormData } from "./txFormHelpers";

interface RecurrenceFieldsSectionProps {
  isRecurring: boolean;
  frequency: TxFormData["recurrenceFrequency"];
  endDate: string;
  onToggleRecurring: () => void;
  onFrequencyChange: (freq: TxFormData["recurrenceFrequency"]) => void;
  onEndDateChange: (date: string) => void;
}

export function RecurrenceFieldsSection({
  isRecurring,
  frequency,
  endDate,
  onToggleRecurring,
  onFrequencyChange,
  onEndDateChange,
}: RecurrenceFieldsSectionProps) {
  const { tr } = useT();

  return (
    <div>
      <button
        type="button"
        onClick={onToggleRecurring}
        className={cn(
          "flex items-center gap-2 text-xs font-medium px-3 py-2 min-h-[38px] rounded-xl transition-all border",
          isRecurring
            ? "bg-blue-500/20 text-blue-300 border-blue-500/30"
            : "bg-white/[0.03] text-white/45 hover:text-white/75 border-white/[0.06]",
        )}
      >
        <Repeat size={13} />
        <span>{tr("Make Recurring Commitment", "اجعلها معاملة متكررة")}</span>
      </button>

      {isRecurring && (
        <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 mt-2 p-3 bg-white/[0.02] border border-white/[0.06] rounded-xl">
          <div>
            <label className="label-base text-[10px]">
              {tr("Frequency", "التكرار")}
            </label>
            <select
              value={frequency}
              onChange={(e) =>
                onFrequencyChange(
                  e.target.value as TxFormData["recurrenceFrequency"],
                )
              }
              className="input-base text-xs py-2"
            >
              <option value="daily" className="bg-[#111827]">
                {tr("Daily", "يومياً")}
              </option>
              <option value="weekly" className="bg-[#111827]">
                {tr("Weekly", "أسبوعياً")}
              </option>
              <option value="monthly" className="bg-[#111827]">
                {tr("Monthly", "شهرياً")}
              </option>
              <option value="yearly" className="bg-[#111827]">
                {tr("Yearly", "سنوياً")}
              </option>
            </select>
          </div>

          <div>
            <label className="label-base text-[10px]">
              {tr("End Date", "تاريخ الانتهاء")}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="input-base text-xs py-2"
            />
          </div>
        </div>
      )}
    </div>
  );
}
