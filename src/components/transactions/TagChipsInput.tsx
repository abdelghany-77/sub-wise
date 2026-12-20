import { useState } from "react";
import { Hash, X } from "lucide-react";
import { normalizeTag } from "../../lib/tags";
import { useT } from "../../lib/i18n";

interface TagChipsInputProps {
  tags: string[];
  onChange: (next: string[]) => void;
  suggestions?: string[];
}

export function TagChipsInput({ tags, onChange, suggestions = [] }: TagChipsInputProps) {
  const { tr } = useT();
  const [draft, setDraft] = useState("");

  const commitDraft = (raw: string) => {
    const parts = raw.split(",");
    const next = [...tags];
    for (const part of parts) {
      const cleaned = normalizeTag(part);
      if (cleaned && !next.includes(cleaned) && next.length < 10) {
        next.push(cleaned);
      }
    }
    if (next.length !== tags.length) onChange(next);
    setDraft("");
  };

  const removeTag = (tag: string) => {
    onChange(tags.filter((t) => t !== tag));
  };

  const availableSuggestions = suggestions.filter((s) => !tags.includes(s)).slice(0, 6);

  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-semibold text-muted uppercase tracking-wider flex items-center gap-1">
        <Hash size={11} />
        <span>{tr("Tags / Projects (Optional)", "الوسوم / المشاريع (اختياري)")}</span>
      </label>

      <div className="flex flex-wrap items-center gap-1.5 min-h-[40px] bg-ink/[0.04] border border-border rounded-xl px-2.5 py-1.5 focus-within:ring-1 focus-within:ring-accent">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-accent/15 text-accent text-[11px] font-semibold"
          >
            #{tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              aria-label={tr(`Remove tag ${tag}`, `حذف وسم ${tag}`)}
              className="hover:text-ink"
            >
              <X size={11} />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={draft}
          onChange={(e) => {
            if (e.target.value.includes(",")) {
              commitDraft(e.target.value);
            } else {
              setDraft(e.target.value);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              e.preventDefault();
              commitDraft(draft);
            } else if (e.key === "Backspace" && !draft && tags.length > 0) {
              removeTag(tags[tags.length - 1]);
            }
          }}
          onBlur={() => {
            if (draft.trim()) commitDraft(draft);
          }}
          placeholder={tr("e.g. trip, wedding, work", "مثال: رحلة، فرح، عمل")}
          className="flex-1 min-w-[110px] bg-transparent text-xs text-ink placeholder-muted focus:outline-none py-0.5"
        />
      </div>

      {availableSuggestions.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {availableSuggestions.map((sug) => (
            <button
              key={sug}
              type="button"
              onClick={() => commitDraft(sug)}
              className="px-2 py-0.5 rounded-md bg-ink/[0.04] hover:bg-ink/[0.08] border border-border text-[10px] text-muted hover:text-ink transition-colors"
            >
              +#{sug}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
