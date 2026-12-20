import { useState } from "react";
import { Sparkles } from "lucide-react";
import { parseQuickAdd, type ParsedQuickAdd } from "../../lib/quickAdd/parseQuickAdd";
import { useT } from "../../lib/i18n";
import type { Account, CustomCategory } from "../../types";

interface QuickFillBarProps {
  accounts: Account[];
  customCategories: CustomCategory[];
  onApply: (parsed: ParsedQuickAdd) => void;
}

export function QuickFillBar({ accounts, customCategories, onApply }: QuickFillBarProps) {
  const { tr } = useT();
  const [text, setText] = useState("");
  const [noMatch, setNoMatch] = useState(false);

  const handleApply = () => {
    const parsed = parseQuickAdd(text, { accounts, customCategories });
    if (!parsed) {
      setNoMatch(true);
      return;
    }
    setNoMatch(false);
    onApply(parsed);
    setText("");
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 bg-ink/[0.04] border border-border rounded-xl px-2.5 py-1.5">
        <Sparkles size={14} className="text-accent flex-shrink-0" />
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (noMatch) setNoMatch(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleApply();
            }
          }}
          placeholder={tr("Smart fill: e.g. coffee 85 cash", "إدخال ذكي: مثال قهوة 85 كاش")}
          className="flex-1 min-w-0 bg-transparent text-xs text-ink placeholder-muted focus:outline-none"
        />
        <button
          type="button"
          onClick={handleApply}
          disabled={!text.trim()}
          className="px-2.5 py-1 rounded-lg bg-accent/15 hover:bg-accent/25 text-accent text-[11px] font-semibold disabled:opacity-40 transition-colors flex-shrink-0"
        >
          {tr("Apply", "تطبيق")}
        </button>
      </div>
      {noMatch && (
        <p className="text-[11px] text-amber-300 px-1">
          {tr(
            "Include an amount and description, e.g. lunch 120 cash.",
            "أضف مبلغاً ووصفاً، مثل: غداء 120 كاش.",
          )}
        </p>
      )}
    </div>
  );
}
