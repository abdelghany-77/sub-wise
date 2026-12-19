import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { useShallow } from "zustand/react/shallow";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useToastStore } from "../../store/useToastStore";
import {
  fetchSymbolChart,
  searchMarketSymbols,
} from "../../lib/marketClient";
import {
  computeGoldHoldingMetrics,
  getGoldFormPreset,
  type GoldFormId,
} from "../../lib/goldPresets";
import { todayISO } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import type {
  GoldFxSnapshot,
  GoldSubtype,
  InvestmentAssetClass,
  MarketSearchResult,
  PayoutFrequency,
} from "../../types/investments";
import { AssetTypeSelector } from "./add/AssetTypeSelector";
import { SymbolSearchStep } from "./add/SymbolSearchStep";
import { GoldPresetFields } from "./add/GoldPresetFields";
import { FixedIncomeFormFields } from "./add/FixedIncomeFormFields";
import { HoldingDetailsStep } from "./add/HoldingDetailsStep";
import {
  submitFixedIncomeHolding,
  submitMarketOrGoldAsset,
} from "./add/submitHelpers";
import {
  loadGoldPriceHintHelper,
  verifyDirectTickerHelper,
} from "./add/lookupHelpers";

interface AddInvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "holding" | "watchlist";
}

export function AddInvestmentModal({
  isOpen,
  onClose,
  defaultMode = "holding",
}: AddInvestmentModalProps) {
  const {
    addHolding,
    addToWatchlist,
    goldFx,
    profile,
    setGoldFxSnapshot,
    setQuoteCache,
  } = useInvestmentsStore(
    useShallow((s) => ({
      addHolding: s.addHolding,
      addToWatchlist: s.addToWatchlist,
      goldFx: s.goldFx,
      profile: s.profile,
      setGoldFxSnapshot: s.setGoldFxSnapshot,
      setQuoteCache: s.setQuoteCache,
    })),
  );
  const addToast = useToastStore((s) => s.addToast);
  const { t, tr } = useT();

  const [mode, setMode] = useState<"holding" | "watchlist">(defaultMode);
  const [assetClass, setAssetClass] =
    useState<InvestmentAssetClass>("egx_stock");

  // Search state (ONLY shows results matching what user explicitly types)
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<MarketSearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [probingPrice, setProbingPrice] = useState(false);
  const [priceFetchError, setPriceFetchError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Selected asset fields
  const [symbol, setSymbol] = useState("");
  const [selectedLabel, setSelectedLabel] = useState("");
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("EGP");
  const [liveHintPrice, setLiveHintPrice] = useState<number | null>(null);

  // Position / Watchlist fields
  const [quantity, setQuantity] = useState("");
  const [avgCost, setAvgCost] = useState("");
  const [showCustomPrice, setShowCustomPrice] = useState(false);
  const [manualPrice, setManualPrice] = useState("");
  const [targetBuyPrice, setTargetBuyPrice] = useState("");
  const [targetExitPrice, setTargetExitPrice] = useState("");
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState("");

  // Egyptian Gold form fields (Coins, 24K Bullion Bars, Custom Grams, Gold Fund)
  const [goldFormId, setGoldFormId] = useState<GoldFormId>("gold_pound");
  const [goldSubtype, setGoldSubtype] = useState<GoldSubtype>("gold_21k");
  const [pieceCount, setPieceCount] = useState("1");
  const [barWeightGrams, setBarWeightGrams] = useState<number>(5);
  const [customGoldNameEdited, setCustomGoldNameEdited] = useState(false);

  // Fixed Income / CD fields
  const [institution, setInstitution] = useState("");
  const [principal, setPrincipal] = useState("");
  const [annualYieldPct, setAnnualYieldPct] = useState("");
  const [payoutFrequency, setPayoutFrequency] =
    useState<PayoutFrequency>("monthly");
  const [termMonths, setTermMonths] = useState("12");
  const [cdStartDate, setCdStartDate] = useState(todayISO());

  // Reset form when opened
  useEffect(() => {
    if (!isOpen) return;
    setMode(defaultMode);
    setAssetClass("egx_stock");
    setSearchQuery("");
    setSearchResults([]);
    setSearchError(null);
    setPriceFetchError(null);
    setSubmitting(false);
    setSymbol("");
    setSelectedLabel("");
    setName("");
    setCurrency("EGP");
    setLiveHintPrice(null);
    setQuantity("");
    setAvgCost("");
    setShowCustomPrice(false);
    setManualPrice("");
    setTargetBuyPrice("");
    setTargetExitPrice("");
    setDate(todayISO());
    setNotes("");
    setGoldFormId("gold_pound");
    setGoldSubtype("gold_21k");
    setPieceCount("1");
    setBarWeightGrams(5);
    setCustomGoldNameEdited(false);
    setInstitution("");
    setPrincipal("");
    setAnnualYieldPct("");
    setPayoutFrequency("monthly");
    setTermMonths("12");
    setCdStartDate(todayISO());
  }, [isOpen, defaultMode]);

  const goldPreset = useMemo(() => getGoldFormPreset(goldFormId), [goldFormId]);
  const isPieceBasedGold =
    assetClass === "gold" &&
    (goldPreset.fixedGramsPerPiece !== null || Boolean(goldPreset.isBullionBar));

  const goldMetrics = useMemo(
    () =>
      computeGoldHoldingMetrics({
        formId: goldFormId,
        pieceCount: parseFloat(pieceCount) || 0,
        barWeightGrams,
        customGrams: parseFloat(quantity) || 0,
        liveGramPriceEgp: liveHintPrice,
        egyptMarket: goldFx?.egyptMarket ?? null,
      }),
    [goldFormId, pieceCount, barWeightGrams, quantity, liveHintPrice, goldFx?.egyptMarket],
  );

  // Helper: fetch live gold price for a subtype (and store validated goldFx in Zustand)
  const loadGoldPriceHint = (
    subtype: GoldSubtype,
    forceRefresh = false,
  ): Promise<{ gramPrice: number | null; egyptMarket: GoldFxSnapshot["egyptMarket"] }> =>
    loadGoldPriceHintHelper({
      subtype,
      forceRefresh,
      goldFx,
      goldLocalPremiumPct: profile.goldLocalPremiumPct,
      setGoldFxSnapshot,
      setLiveHintPrice,
      setPriceFetchError,
      setProbingPrice,
    });

  const applyGoldFormSelection = (
    nextFormId: GoldFormId,
    nextBarWeight = barWeightGrams,
  ) => {
    const preset = getGoldFormPreset(nextFormId);
    setGoldFormId(nextFormId);
    setGoldSubtype(preset.goldSubtype);
    setCurrency("EGP");
    setAvgCost("");
    setShowCustomPrice(false);
    setCustomGoldNameEdited(false);

    const preview = computeGoldHoldingMetrics({
      formId: nextFormId,
      pieceCount: parseFloat(pieceCount) || 1,
      barWeightGrams: nextBarWeight,
      customGrams: parseFloat(quantity) || 0,
      liveGramPriceEgp: null,
    });
    setSymbol(preview.defaultSymbol);
    setName(preview.defaultDisplayName);

    if (preset.fixedGramsPerPiece !== null || preset.isBullionBar) {
      if (!pieceCount || parseFloat(pieceCount) <= 0) {
        setPieceCount("1");
      }
    }

    void loadGoldPriceHint(preset.goldSubtype, false);
  };

  // Adjust defaults when asset class changes
  const handleSelectAssetClass = (next: InvestmentAssetClass) => {
    setAssetClass(next);
    setSearchQuery("");
    setSearchResults([]);
    setSearchError(null);
    setPriceFetchError(null);
    setLiveHintPrice(null);
    setManualPrice("");
    setAvgCost("");
    setShowCustomPrice(false);

    if (next === "fixed_income") {
      setMode("holding");
      setCurrency("EGP");
      setSymbol("");
      setName("");
    } else if (next === "gold") {
      applyGoldFormSelection(goldFormId, barWeightGrams);
    } else if (next === "egx_stock") {
      setSymbol("");
      setName("");
      setCurrency("EGP");
    } else if (next === "global_stock" || next === "crypto") {
      setSymbol("");
      setName("");
      setCurrency("USD");
    }
  };

  // Debounced live symbol search (strictly on user input)
  useEffect(() => {
    if (!isOpen || assetClass === "fixed_income" || assetClass === "gold") {
      return;
    }
    const q = searchQuery.trim();
    if (
      q.length < 2 ||
      (selectedLabel && q.toLowerCase() === selectedLabel.toLowerCase()) ||
      (symbol &&
        (q.toUpperCase() === symbol.toUpperCase() ||
          `${q.toUpperCase()}.CA` === symbol.toUpperCase()))
    ) {
      setSearchResults([]);
      setSearchError(null);
      return;
    }

    const marketParam =
      assetClass === "egx_stock"
        ? "egx"
        : assetClass === "crypto"
          ? "crypto"
          : "global";

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const hits = await searchMarketSymbols(q, marketParam);
        if (!cancelled) {
          setSearchResults(hits);
          if (hits.length === 0) {
            setSearchError(
              assetClass === "egx_stock"
                ? `No match for "${q}". Try Arabic/English name or exact EGX ticker (e.g. COMI, TMGH, AMES, GOUR) and tap Verify.`
                : `No match for "${q}". You can enter the exact symbol directly below.`,
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSearchError(
            err instanceof Error
              ? err.message
              : "Live search temporarily unavailable.",
          );
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, assetClass, isOpen, symbol, selectedLabel]);

  const selectSearchHit = async (hit: MarketSearchResult) => {
    const label = hit.egxCode || hit.symbol;
    setSymbol(hit.symbol);
    setSelectedLabel(label);
    setName(hit.nameAr ? `${hit.nameAr} · ${hit.name}` : hit.name);
    setCurrency(hit.currency || (hit.symbol.endsWith(".CA") ? "EGP" : "USD"));
    setSearchResults([]);
    setSearchQuery(label);
    setSearchError(null);
    setPriceFetchError(null);

    setProbingPrice(true);
    try {
      const chart = await fetchSymbolChart(hit.symbol, "1y");
      setQuoteCache(chart);
      setLiveHintPrice(chart.price);
      setCurrency(chart.currency || hit.currency);
      if (mode === "watchlist" && !targetBuyPrice) {
        setTargetBuyPrice(String(Number((chart.price * 0.95).toFixed(2))));
      }
    } catch (err) {
      setLiveHintPrice(null);
      setPriceFetchError(
        err instanceof Error
          ? err.message
          : "Could not fetch live quote right now.",
      );
    } finally {
      setProbingPrice(false);
    }
  };

  const handleVerifyDirectTicker = () =>
    verifyDirectTickerHelper({
      assetClass,
      searchQuery,
      symbol,
      searchResults,
      selectSearchHit,
      setProbingPrice,
      setSearchError,
      setPriceFetchError,
      setQuoteCache,
      setSymbol,
      setName,
      setCurrency,
      setLiveHintPrice,
      addToast,
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (assetClass === "fixed_income") {
      submitFixedIncomeHolding({
        institution,
        name,
        principal,
        annualYieldPct,
        termMonths,
        currency,
        payoutFrequency,
        cdStartDate,
        notes,
        addHolding,
        addToast,
        onClose,
      });
      return;
    }

    await submitMarketOrGoldAsset({
      mode,
      assetClass,
      symbol,
      name,
      currency,
      quantity,
      avgCost,
      manualPrice,
      targetBuyPrice,
      targetExitPrice,
      date,
      notes,
      goldFormId,
      goldSubtype,
      goldPreset,
      goldMetrics,
      isPieceBasedGold,
      pieceCount,
      barWeightGrams,
      liveHintPrice,
      loadGoldPriceHint,
      setQuoteCache,
      setLiveHintPrice,
      setShowCustomPrice,
      setSubmitting,
      addHolding,
      addToWatchlist,
      addToast,
      onClose,
    });
  };

  const isSearchAsset =
    assetClass === "egx_stock" ||
    assetClass === "global_stock" ||
    assetClass === "crypto";

  // Live total value preview for Stocks / Crypto
  const stockQtyNum = parseFloat(quantity);
  const stockLiveTotal =
    isSearchAsset &&
    liveHintPrice !== null &&
    Number.isFinite(stockQtyNum) &&
    stockQtyNum > 0
      ? liveHintPrice * stockQtyNum
      : null;

  const currentPieceNum = parseFloat(pieceCount) || 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        mode === "holding"
          ? tr("Add Investment to Portfolio", "إضافة استثمار إلى المحفظة")
          : tr("Add Asset to Watchlist", "إضافة أصل إلى قائمة المراقبة")
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <AssetTypeSelector
          mode={mode}
          assetClass={assetClass}
          tr={tr}
          onSelectMode={setMode}
          onSelectAssetClass={handleSelectAssetClass}
        />

        {isSearchAsset && (
          <SymbolSearchStep
            assetClass={assetClass}
            searchQuery={searchQuery}
            searching={searching}
            searchResults={searchResults}
            searchError={searchError}
            probingPrice={probingPrice}
            priceFetchError={priceFetchError}
            symbol={symbol}
            name={name}
            currency={currency}
            liveHintPrice={liveHintPrice}
            stockLiveTotal={stockLiveTotal}
            tr={tr}
            onChangeSearchQuery={setSearchQuery}
            onVerifyDirectTicker={() => void handleVerifyDirectTicker()}
            onSelectSearchHit={(hit) => void selectSearchHit(hit)}
            onChangeSymbol={setSymbol}
            onChangeName={setName}
            onChangeCurrency={setCurrency}
          />
        )}

        {assetClass === "gold" && (
          <GoldPresetFields
            mode={mode}
            goldFormId={goldFormId}
            goldSubtype={goldSubtype}
            goldPreset={goldPreset}
            goldMetrics={goldMetrics}
            isPieceBasedGold={isPieceBasedGold}
            barWeightGrams={barWeightGrams}
            pieceCount={pieceCount}
            currentPieceNum={currentPieceNum}
            quantity={quantity}
            liveHintPrice={liveHintPrice}
            probingPrice={probingPrice}
            priceFetchError={priceFetchError}
            egyptMarket={goldFx?.egyptMarket}
            name={name}
            symbol={symbol}
            manualPrice={manualPrice}
            customGoldNameEdited={customGoldNameEdited}
            onApplyGoldFormSelection={(nextFormId) => applyGoldFormSelection(nextFormId)}
            onSelectBarWeight={(grams, sym, displayName) => {
              setBarWeightGrams(grams);
              setSymbol(sym);
              if (displayName) setName(displayName);
            }}
            onChangePieceCount={setPieceCount}
            onRefreshGold={() => void loadGoldPriceHint(goldSubtype, true)}
            onChangeName={(v) => {
              setCustomGoldNameEdited(true);
              setName(v);
            }}
            onChangeSymbol={setSymbol}
            onChangeManualPrice={setManualPrice}
          />
        )}

        {assetClass === "fixed_income" ? (
          <FixedIncomeFormFields
            name={name}
            institution={institution}
            principal={principal}
            annualYieldPct={annualYieldPct}
            termMonths={termMonths}
            currency={currency}
            payoutFrequency={payoutFrequency}
            cdStartDate={cdStartDate}
            tr={tr}
            onChangeName={setName}
            onChangeInstitution={setInstitution}
            onChangePrincipal={setPrincipal}
            onChangeAnnualYieldPct={setAnnualYieldPct}
            onChangeTermMonths={setTermMonths}
            onChangeCurrency={setCurrency}
            onChangePayoutFrequency={setPayoutFrequency}
            onChangeCdStartDate={setCdStartDate}
          />
        ) : (
          <HoldingDetailsStep
            mode={mode}
            assetClass={assetClass}
            isPieceBasedGold={isPieceBasedGold}
            goldPreset={goldPreset}
            goldMetrics={goldMetrics}
            currency={currency}
            quantity={quantity}
            date={date}
            showCustomPrice={showCustomPrice}
            avgCost={avgCost}
            liveHintPrice={liveHintPrice}
            targetExitPrice={targetExitPrice}
            targetBuyPrice={targetBuyPrice}
            notes={notes}
            tr={tr}
            onChangeQuantity={setQuantity}
            onChangeDate={setDate}
            onToggleCustomPrice={() => setShowCustomPrice((v) => !v)}
            onChangeAvgCost={setAvgCost}
            onChangeTargetExitPrice={setTargetExitPrice}
            onChangeTargetBuyPrice={setTargetBuyPrice}
            onChangeNotes={setNotes}
          />
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-white/[0.08]">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="min-h-[44px]"
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="min-h-[44px]"
          >
            {submitting ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 size={14} className="animate-spin" />
                {tr("Fetching Live Price...", "جاري جلب السعر المباشر...")}
              </span>
            ) : mode === "holding" ? (
              tr("Add to My Portfolio", "إضافة إلى محفظتي")
            ) : (
              tr("Add to Watchlist", "إضافة لقائمة المراقبة")
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
