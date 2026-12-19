import type { FormEvent } from "react";
import { RefreshCw, Clock } from "lucide-react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input } from "../ui/FormFields";
import { cn } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import {
  PRIMARY_BTN,
  RATE_FIELDS,
  formatRatesTimestamp,
} from "./accountUtils";

interface ExchangeRatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  ratesUpdatedAt: string | null;
  rateDrafts: Record<string, string>;
  setRateDrafts: (drafts: Record<string, string>) => void;
  fetchingLiveRates: boolean;
  ratesError: string | null;
  setRatesError: (err: string | null) => void;
  onFetchLiveRates: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function ExchangeRatesModal({
  isOpen,
  onClose,
  ratesUpdatedAt,
  rateDrafts,
  setRateDrafts,
  fetchingLiveRates,
  ratesError,
  setRatesError,
  onFetchLiveRates,
  onSubmit,
}: ExchangeRatesModalProps) {
  const { t, tr, lang } = useT();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={tr("Exchange Rates & Gold Valuation", "أسعار الصرف وتقييم الذهب")}
      size="md"
    >
      <form onSubmit={onSubmit} className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs">
          <div className="flex items-center gap-2 text-white/60 min-w-0">
            <Clock size={13} className="text-blue-400 flex-shrink-0" />
            <span className="truncate">
              {tr("Last updated:", "آخر تحديث:")}{" "}
              <strong className="text-white font-mono ltr-nums">
                {formatRatesTimestamp(ratesUpdatedAt, lang)}
              </strong>
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onFetchLiveRates}
            disabled={fetchingLiveRates}
            icon={
              <RefreshCw
                size={13}
                className={cn(fetchingLiveRates && "animate-spin")}
              />
            }
            className="border border-blue-500/30 text-blue-300 hover:bg-blue-500/15"
          >
            {fetchingLiveRates
              ? tr("Fetching...", "جارٍ التحديث...")
              : tr("Fetch Live Rates", "جلب الأسعار المباشرة")}
          </Button>
        </div>

        {ratesError && (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
            {ratesError}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {RATE_FIELDS.map((f) => (
            <div key={f.key}>
              <Input
                label={`${lang === "ar" ? f.labelAr : f.label} (${lang === "ar" ? f.unitAr : f.unit})`}
                type="number"
                step="any"
                min="0.0001"
                inputMode="decimal"
                required
                value={rateDrafts[f.key] ?? ""}
                onChange={(e) => {
                  setRateDrafts({ ...rateDrafts, [f.key]: e.target.value });
                  if (ratesError) setRatesError(null);
                }}
                className="font-mono font-bold"
              />
            </div>
          ))}
        </div>

        <p className="text-[11px] text-white/45">
          {tr(
            "Saving immediately updates EGP net worth, multi-currency budgets, cross-currency transfers, and any Gold / Foreign Currency vaults.",
            "الحفظ يحدّث فوراً صافي الثروة بالجنيه والميزانيات متعددة العملات والتحويلات وخزائن الذهب والعملات.",
          )}
        </p>

        <div className="flex gap-3 pt-3 border-t border-white/[0.08]">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="flex-1"
          >
            {t("common.cancel")}
          </Button>
          <Button type="submit" className={cn("flex-1", PRIMARY_BTN)}>
            {tr("Save Rates", "حفظ الأسعار")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
