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
          "flex items-center gap-2 text-xs font-semibold px-3 py-2 min-h-[38px] rounded-xl transition-colors border",
          isRecurring
            ? "bg-accent/15 text-accent border-accent/35"
            : "bg-surface text-muted hover:text-ink border-border hover:border-border-strong",
        )}
      >
        <Repeat size={13} />
        <span>{tr("Make Recurring Commitment", "اجعلها معاملة متكررة")}</span>
      </button>

      {isRecurring && (
        <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 mt-2 p-3 bg-surface border border-border rounded-xl">
          <div>
            <label className="label-base text-[10px]">{tr("Frequency", "التكرار")}</label>
            <select
              value={frequency}
              onChange={(e) =>
                onFrequencyChange(e.target.value as TxFormData["recurrenceFrequency"])
              }
              className="input-base text-xs py-2"
            >
              <option value="daily" className="bg-card text-ink">
                {tr("Daily", "يومياً")}
              </option>
              <option value="weekly" className="bg-card text-ink">
                {tr("Weekly", "أسبوعياً")}
              </option>
              <option value="monthly" className="bg-card text-ink">
                {tr("Monthly", "شهرياً")}
              </option>
              <option value="yearly" className="bg-card text-ink">
                {tr("Yearly", "سنوياً")}
              </option>
            </select>
          </div>

          <div>
            <label className="label-base text-[10px]">{tr("End Date", "تاريخ الانتهاء")}</label>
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
