import { Bitcoin, Coins, Eye, Globe, Landmark, TrendingUp } from "lucide-react";
import { cn } from "../../../lib/utils";
import { ASSET_CLASS_META, type InvestmentAssetClass } from "../../../types/investments";
import { getAssetShortLabel, type TranslateFn } from "./types";

interface AssetTypeSelectorProps {
  mode: "holding" | "watchlist";
  assetClass: InvestmentAssetClass;
  tr: TranslateFn;
  onSelectMode: (mode: "holding" | "watchlist") => void;
  onSelectAssetClass: (cls: InvestmentAssetClass) => void;
}

const CLASS_ICONS: Record<InvestmentAssetClass, React.ReactNode> = {
  egx_stock: <TrendingUp size={15} />,
  global_stock: <Globe size={15} />,
  gold: <Coins size={15} />,
  fixed_income: <Landmark size={15} />,
  crypto: <Bitcoin size={15} />,
};

export function AssetTypeSelector({
  mode,
  assetClass,
  tr,
  onSelectMode,
  onSelectAssetClass,
}: AssetTypeSelectorProps) {
  return (
    <>
      {/* Mode Switch: Owned vs Watchlist */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-ink/[0.04] border border-border">
        <button
          type="button"
          onClick={() => onSelectMode("holding")}
          className={cn(
            "min-h-[42px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all",
            mode === "holding" ? "bg-blue-600 text-white shadow-sm" : "text-muted hover:text-ink",
          )}
        >
          <TrendingUp size={14} />
          {tr("I Own This (Portfolio)", "أمتلك هذا الأصل (محفظتي)")}
        </button>
        <button
          type="button"
          disabled={assetClass === "fixed_income"}
          onClick={() => onSelectMode("watchlist")}
          className={cn(
            "min-h-[42px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-35",
            mode === "watchlist" ? "bg-blue-600 text-white shadow-sm" : "text-muted hover:text-ink",
          )}
        >
          <Eye size={14} />
          {tr("Watchlist (Interested)", "قائمة المراقبة (مهتم)")}
        </button>
      </div>

      {/* Asset Class Selector */}
      <div>
        <p className="text-xs font-medium text-muted mb-2">{tr("Asset Type", "نوع الأصل")}</p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {(Object.keys(ASSET_CLASS_META) as InvestmentAssetClass[]).map((cls) => {
            const disabled = mode === "watchlist" && cls === "fixed_income";
            const active = assetClass === cls;
            return (
              <button
                key={cls}
                type="button"
                disabled={disabled}
                onClick={() => onSelectAssetClass(cls)}
                className={cn(
                  "min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all disabled:opacity-30",
                  active
                    ? "bg-blue-500/15 border-blue-500/40 text-ink font-semibold"
                    : "bg-ink/[0.04] border-border text-muted hover:text-ink hover:bg-ink/[0.06]",
                )}
              >
                <span
                  style={{
                    color: active ? ASSET_CLASS_META[cls].color : undefined,
                  }}
                >
                  {CLASS_ICONS[cls]}
                </span>
                <span className="truncate">{getAssetShortLabel(cls, tr)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
