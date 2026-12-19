import {
  AlertCircle,
  Check,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Input } from "../../ui/FormFields";
import { EgyptGoldBreakdownCard } from "../EgyptGoldBreakdownCard";
import {
  computeGoldHoldingMetrics,
  EGYPT_BULLION_WEIGHTS_G,
  GOLD_FORM_PRESETS,
  type GoldFormId,
  type GoldFormPreset,
} from "../../../lib/goldPresets";
import { cn, formatCurrency } from "../../../lib/utils";
import type {
  EgyptGoldMarketData,
  GoldSubtype,
} from "../../../types/investments";
import type { GoldHoldingMetrics } from "./types";

interface GoldPresetFieldsProps {
  mode: "holding" | "watchlist";
  goldFormId: GoldFormId;
  goldSubtype: GoldSubtype;
  goldPreset: GoldFormPreset;
  goldMetrics: GoldHoldingMetrics;
  isPieceBasedGold: boolean;
  barWeightGrams: number;
  pieceCount: string;
  currentPieceNum: number;
  quantity: string;
  liveHintPrice: number | null;
  probingPrice: boolean;
  priceFetchError: string | null;
  egyptMarket?: EgyptGoldMarketData;
  name: string;
  symbol: string;
  manualPrice: string;
  customGoldNameEdited: boolean;
  onApplyGoldFormSelection: (nextFormId: GoldFormId) => void;
  onSelectBarWeight: (grams: number, symbol: string, displayName?: string) => void;
  onChangePieceCount: (v: string) => void;
  onRefreshGold: () => void;
  onChangeName: (v: string) => void;
  onChangeSymbol: (v: string) => void;
  onChangeManualPrice: (v: string) => void;
}

export function GoldPresetFields({
  mode,
  goldFormId,
  goldSubtype,
  goldPreset,
  goldMetrics,
  isPieceBasedGold,
  barWeightGrams,
  pieceCount,
  currentPieceNum,
  quantity,
  liveHintPrice,
  probingPrice,
  priceFetchError,
  egyptMarket,
  name,
  symbol,
  manualPrice,
  customGoldNameEdited,
  onApplyGoldFormSelection,
  onSelectBarWeight,
  onChangePieceCount,
  onRefreshGold,
  onChangeName,
  onChangeSymbol,
  onChangeManualPrice,
}: GoldPresetFieldsProps) {
  return (
    <div className="space-y-3.5 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
      <div>
        <p className="text-xs font-medium text-white/70 mb-2">
          Choose Gold Form — اختر نوع الذهب (جنيه، سبيكة، عيار، أو صندوق)
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {GOLD_FORM_PRESETS.map((preset) => {
            const active = goldFormId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyGoldFormSelection(preset.id)}
                className={cn(
                  "p-2.5 rounded-xl border text-left transition-all min-h-[64px] flex flex-col justify-between",
                  active
                    ? "bg-amber-500/15 border-amber-400/50 text-white shadow-sm"
                    : "bg-white/[0.025] border-white/[0.08] text-white/70 hover:bg-white/[0.06] hover:text-white",
                )}
              >
                <span className="text-xs font-bold leading-tight truncate">
                  {preset.labelAr}
                </span>
                <span className="text-[10px] text-white/50 truncate">
                  {preset.labelEn}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-mono mt-1",
                    active ? "text-amber-300" : "text-white/40",
                  )}
                >
                  {preset.shortSpec}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Standard Egyptian 24K Bullion Bar Weight Selector */}
      {goldPreset.isBullionBar && (
        <div>
          <p className="text-xs font-medium text-white/70 mb-2">
            Bar Weight (24K Bullion) — وزن السبيكة
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {EGYPT_BULLION_WEIGHTS_G.map((w) => {
              const active = barWeightGrams === w.grams;
              return (
                <button
                  key={w.grams}
                  type="button"
                  onClick={() => {
                    const preview = computeGoldHoldingMetrics({
                      formId: "bullion_24k",
                      pieceCount: currentPieceNum || 1,
                      barWeightGrams: w.grams,
                      customGrams: 0,
                      liveGramPriceEgp: liveHintPrice,
                    });
                    onSelectBarWeight(
                      w.grams,
                      preview.defaultSymbol,
                      customGoldNameEdited ? undefined : preview.defaultDisplayName,
                    );
                  }}
                  className={cn(
                    "min-h-[38px] px-2 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-all",
                    active
                      ? "bg-amber-500/20 border-amber-400/55 text-amber-200"
                      : "bg-white/[0.025] border-white/[0.08] text-white/65 hover:text-white hover:bg-white/[0.06]",
                  )}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Piece Count Selector for Coins & Bullion Bars */}
      {isPieceBasedGold && mode === "holding" && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.025] border border-white/[0.07]">
          <div>
            <p className="text-xs font-semibold text-white">
              {goldPreset.isBullionBar
                ? `Number of ${barWeightGrams}g Bars — عدد السبائك`
                : `Number of Coins — عدد الـ ${goldPreset.labelAr}`}
            </p>
            <p className="text-[11px] text-white/45 font-mono mt-0.5">
              {currentPieceNum > 0
                ? `${currentPieceNum} × ${goldMetrics.gramsPerUnit}g = ${goldMetrics.totalGrams}g (${goldSubtype === "gold_24k" ? "24K" : "21K"})`
                : "Choose quantity"}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChangePieceCount(String(Math.max(1, (parseFloat(pieceCount) || 1) - 1)))
              }
              className="w-10 h-10 rounded-lg bg-white/[0.05] border border-white/[0.1] flex items-center justify-center text-white/80 hover:bg-white/[0.1]"
              aria-label="Decrease count"
            >
              <Minus size={15} />
            </button>
            <input
              type="number"
              step="any"
              min="0.1"
              value={pieceCount}
              onChange={(e) => onChangePieceCount(e.target.value)}
              className="input-base w-20 text-center font-mono font-bold min-h-[40px]"
              required
            />
            <button
              type="button"
              onClick={() =>
                onChangePieceCount(String((parseFloat(pieceCount) || 0) + 1))
              }
              className="w-10 h-10 rounded-lg bg-white/[0.05] border border-white/[0.1] flex items-center justify-center text-white/80 hover:bg-white/[0.1]"
              aria-label="Increase count"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Live Egypt Sabayek Gold Breakdown Card (or fallback spot valuation) */}
      {!goldPreset.isFund && (
        goldMetrics.egyptProduct || egyptMarket ? (
          <EgyptGoldBreakdownCard
            product={goldMetrics.egyptProduct}
            egyptMarket={egyptMarket}
            goldSubtype={goldSubtype}
            quantity={
              isPieceBasedGold
                ? currentPieceNum > 0
                  ? currentPieceNum
                  : 1
                : parseFloat(quantity) || 0
            }
            isRefreshing={probingPrice}
            onRefresh={onRefreshGold}
          />
        ) : (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                {probingPrice ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    Fetching live Egypt gold price...
                  </>
                ) : liveHintPrice !== null ? (
                  <>
                    <Check size={14} className="text-emerald-400" />
                    Live Price Auto-Detected (السعر الحالي تلقائياً)
                  </>
                ) : (
                  <>
                    <AlertCircle size={14} className="text-rose-300" />
                    Live price not loaded
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={onRefreshGold}
                disabled={probingPrice}
                className="text-[11px] text-amber-200/80 hover:text-amber-100 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.06]"
              >
                <RefreshCw
                  size={11}
                  className={cn(probingPrice && "animate-spin")}
                />
                Refresh
              </button>
            </div>

            {liveHintPrice !== null ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-xs">
                <div>
                  <p className="text-[10px] text-white/50">
                    {goldSubtype === "gold_24k"
                      ? "24K / gram"
                      : goldSubtype === "gold_21k"
                        ? "21K / gram"
                        : "18K / gram"}
                  </p>
                  <p className="font-mono font-bold text-white tabular-nums">
                    {formatCurrency(liveHintPrice, "EGP")}
                  </p>
                </div>
                {isPieceBasedGold && goldMetrics.liveUnitPriceEgp !== null && (
                  <div>
                    <p className="text-[10px] text-white/50">
                      Per {goldPreset.isBullionBar ? `${barWeightGrams}g Bar` : goldPreset.labelEn}
                    </p>
                    <p className="font-mono font-bold text-amber-200 tabular-nums">
                      {formatCurrency(goldMetrics.liveUnitPriceEgp, "EGP")}
                    </p>
                  </div>
                )}
                {mode === "holding" && goldMetrics.liveTotalValueEgp !== null && (
                  <div>
                    <p className="text-[10px] text-white/50">
                      Total ({goldMetrics.totalGrams}g)
                    </p>
                    <p className="font-mono font-extrabold text-emerald-300 tabular-nums">
                      {formatCurrency(goldMetrics.liveTotalValueEgp, "EGP")}
                    </p>
                  </div>
                )}
              </div>
            ) : priceFetchError ? (
              <p className="text-[11px] text-amber-200/80">{priceFetchError}</p>
            ) : null}
          </div>
        )
      )}

      {/* Gold Fund Code / Custom Name */}
      {goldPreset.isFund ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Input
              label="Fund Name"
              value={name}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="e.g. AZ-Gold Fund or SPDR Gold (GLD)"
              required
            />
            <Input
              label="Fund Code or ETF Ticker"
              value={symbol}
              onChange={(e) => onChangeSymbol(e.target.value.toUpperCase())}
              placeholder="AZ_GOLD or GLD"
              required
            />
          </div>
          {mode === "holding" && (
            <Input
              label="Current Unit NAV / Price (Optional for local Egyptian funds)"
              type="number"
              step="any"
              value={manualPrice}
              onChange={(e) => onChangeManualPrice(e.target.value)}
              placeholder="Leave blank for listed ETFs (e.g. GLD) or enter AZ-Gold NAV"
            />
          )}
        </div>
      ) : (
        <Input
          label="Label / Name (optional to customize)"
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
          placeholder="e.g. جنيه ذهب عيار 21"
          required
        />
      )}
    </div>
  );
}
