import { useMemo, useState } from "react";
import { Check, ClipboardPaste, MessageSquareText } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import { BottomSheet } from "../ui/BottomSheet";
import { Button } from "../ui/Button";
import { cn, formatCurrency } from "../../lib/utils";
import { translateCategory, useT } from "../../lib/i18n";
import { parseSmsBatch } from "../../lib/sms/parseSms";
import { SMS_SOURCE_LABELS, type ParsedSmsTransaction } from "../../lib/sms/types";

const MAX_IMPORTED_HASHES = 2000;

interface SmsImportSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SmsImportSheet({ isOpen, onClose }: SmsImportSheetProps) {
  const { accounts, settings, updateSettings, addTransaction } = useStore(
    useShallow((s) => ({
      accounts: s.accounts,
      settings: s.settings,
      updateSettings: s.updateSettings,
      addTransaction: s.addTransaction,
    })),
  );
  const addToast = useToastStore((s) => s.addToast);
  const { tr, lang } = useT();

  const [rawInput, setRawInput] = useState("");
  const [excludedHashes, setExcludedHashes] = useState<Set<string>>(() => new Set());
  const [accountOverrides, setAccountOverrides] = useState<Record<string, string>>({});

  const importedHashSet = useMemo(
    () => new Set(settings.importedSmsHashes ?? []),
    [settings.importedSmsHashes],
  );
  const savedAccountMap = settings.smsAccountMap ?? {};

  const parsedItems = useMemo(() => parseSmsBatch(rawInput), [rawInput]);

  const resolveAccountId = (item: ParsedSmsTransaction): string =>
    accountOverrides[item.accountHint] ??
    savedAccountMap[item.accountHint] ??
    savedAccountMap[item.source] ??
    accounts[0]?.id ??
    "";

  const selectedItems = parsedItems.filter(
    (item) => !importedHashSet.has(item.rawHash) && !excludedHashes.has(item.rawHash),
  );

  const toggleItem = (hash: string) => {
    setExcludedHashes((prev) => {
      const next = new Set(prev);
      if (next.has(hash)) next.delete(hash);
      else next.add(hash);
      return next;
    });
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setRawInput((prev) => (prev ? `${prev}\n\n${text}` : text));
      }
    } catch {
      addToast({
        type: "warning",
        message: tr(
          "Clipboard access denied — paste messages manually.",
          "تعذر الوصول إلى الحافظة — الصق الرسائل يدوياً.",
        ),
      });
    }
  };

  const handleImport = () => {
    if (selectedItems.length === 0 || accounts.length === 0) return;

    const nextAccountMap = { ...savedAccountMap };
    const nextHashes = [...(settings.importedSmsHashes ?? [])];

    for (const item of selectedItems) {
      const accountId = resolveAccountId(item);
      if (!accountId) continue;
      nextAccountMap[item.accountHint] = accountId;
      addTransaction({
        type: item.type,
        amount: item.amount,
        category: item.category,
        note: `${SMS_SOURCE_LABELS[item.source][lang]} · ${item.merchant}`,
        date: item.dateISO,
        accountId,
      });
      nextHashes.push(item.rawHash);
    }

    updateSettings({
      smsAccountMap: nextAccountMap,
      importedSmsHashes: Array.from(new Set(nextHashes)).slice(-MAX_IMPORTED_HASHES),
    });

    addToast({
      type: "success",
      message: tr(
        `Imported ${selectedItems.length} transaction(s) from SMS.`,
        `تم استيراد ${selectedItems.length} معاملة من الرسائل.`,
      ),
    });
    setRawInput("");
    setExcludedHashes(new Set());
    onClose();
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={tr("Import Bank & Wallet SMS", "استيراد رسائل البنوك والمحافظ")}
      size="lg"
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">
              {tr(
                "Paste one or more SMS messages from CIB, NBE, Banque Misr, Vodafone Cash, or InstaPay (separate messages with a blank line).",
                "الصق رسالة أو أكثر من CIB أو الأهلي أو بنك مصر أو فودافون كاش أو إنستاباي (افصل بين الرسائل بسطر فارغ).",
              )}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={<ClipboardPaste size={14} />}
              onClick={() => void handlePaste()}
              className="flex-shrink-0"
            >
              {tr("Paste", "لصق")}
            </Button>
          </div>
          <textarea
            rows={4}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={tr(
              "CIB: Your credit card ending 4829 was debited with EGP 450.00 at CARREFOUR...",
              "فودافون كاش: تم تحويل مبلغ 250.00 جنيه إلى رقم 010...",
            )}
            className="input-base text-xs leading-relaxed resize-y min-h-[100px]"
          />
        </div>

        {parsedItems.length === 0 ? (
          <div className="rounded-xl bg-ink/[0.04] border border-border p-6 text-center text-xs text-muted">
            <MessageSquareText size={22} className="mx-auto mb-2 text-muted/60" />
            {rawInput.trim()
              ? tr(
                  "No recognizable bank/wallet transactions found.",
                  "لم يتم العثور على معاملات معروفة.",
                )
              : tr(
                  "Paste SMS messages above to preview detected transactions.",
                  "الصق الرسائل أعلاه لمعاينة المعاملات المكتشفة.",
                )}
          </div>
        ) : (
          <div className="space-y-2 max-h-[42vh] overflow-y-auto pe-1">
            {parsedItems.map((item) => {
              const isDup = importedHashSet.has(item.rawHash);
              const isSelected = !isDup && !excludedHashes.has(item.rawHash);
              const chosenAccountId = resolveAccountId(item);

              return (
                <div
                  key={item.rawHash}
                  className={cn(
                    "p-3 rounded-xl border transition-colors space-y-2",
                    isSelected
                      ? "bg-card border-accent/50"
                      : "bg-ink/[0.02] border-border opacity-60",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      disabled={isDup}
                      onClick={() => toggleItem(item.rawHash)}
                      className="flex items-start gap-2.5 text-start min-w-0 flex-1"
                    >
                      <span
                        className={cn(
                          "mt-0.5 w-4 h-4 rounded border flex items-center justify-center flex-shrink-0",
                          isSelected
                            ? "bg-accent border-accent text-on-accent"
                            : "border-border text-transparent",
                        )}
                      >
                        <Check size={11} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-ink truncate">
                            {item.merchant}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-ink/[0.06] text-[10px] font-medium text-muted">
                            {SMS_SOURCE_LABELS[item.source][lang]}
                          </span>
                          {isDup && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[10px] font-semibold text-amber-300">
                              {tr("Duplicate", "مكرر")}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted mt-0.5">
                          {translateCategory(item.category, lang)} · {item.dateISO}
                        </p>
                      </div>
                    </button>

                    <span
                      className={cn(
                        "text-xs font-bold font-mono ltr-nums whitespace-nowrap",
                        item.type === "income" ? "text-up" : "text-down",
                      )}
                    >
                      {item.type === "income" ? "+" : "-"}
                      {formatCurrency(item.amount, item.currency)}
                    </span>
                  </div>

                  {!isDup && accounts.length > 0 && (
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-[10px] text-muted">{tr("Account:", "الحساب:")}</span>
                      <select
                        value={chosenAccountId}
                        onChange={(e) =>
                          setAccountOverrides((prev) => ({
                            ...prev,
                            [item.accountHint]: e.target.value,
                          }))
                        }
                        className="bg-bg border border-border rounded-lg px-2 py-1 text-[11px] text-ink focus:outline-none focus:border-accent"
                      >
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name} ({acc.currency})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
          <span className="text-xs text-muted">
            {tr(`${selectedItems.length} selected`, `${selectedItems.length} محدد`)}
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              {tr("Cancel", "إلغاء")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={selectedItems.length === 0 || accounts.length === 0}
              onClick={handleImport}
            >
              {tr(`Import ${selectedItems.length}`, `استيراد ${selectedItems.length}`)}
            </Button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
