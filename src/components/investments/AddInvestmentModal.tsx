import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Loader2,
  Check,
  TrendingUp,
  Eye,
  Coins,
  Landmark,
  Globe,
  Bitcoin,
  AlertCircle,
  RefreshCw,
  Minus,
  Plus,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
import { useShallow } from "zustand/react/shallow";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useToastStore } from "../../store/useToastStore";
import {
  fetchLiveGoldAndFx,
  fetchSymbolChart,
  isValidGoldFxSnapshot,
  searchMarketSymbols,
} from "../../lib/marketClient";
import {
  computeGoldHoldingMetrics,
  EGYPT_BULLION_WEIGHTS_G,
  getGoldFormPreset,
  GOLD_FORM_PRESETS,
  type GoldFormId,
} from "../../lib/goldPresets";
import { cn, formatCurrency, todayISO } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import {
  ASSET_CLASS_META,
  type GoldSubtype,
  type InvestmentAssetClass,
  type MarketSearchResult,
  type PayoutFrequency,
} from "../../types/investments";
import { EgyptGoldBreakdownCard } from "./EgyptGoldBreakdownCard";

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

  const assetShortLabel = (cls: InvestmentAssetClass) =>
    cls === "egx_stock"
      ? tr("EGX", "البورصة")
      : cls === "global_stock"
        ? tr("Global", "عالمي")
        : cls === "gold"
          ? tr("Gold", "الذهب")
          : cls === "fixed_income"
            ? tr("CDs / Fixed", "شهادات")
            : tr("Crypto", "كريبتو");

  const payoutOptions: Array<{ value: PayoutFrequency; label: string }> = [
    { value: "monthly", label: tr("Monthly Payout", "عائد شهري") },
    { value: "quarterly", label: tr("Quarterly Payout", "عائد ربع سنوي") },
    { value: "semiannual", label: tr("Semi-Annual Payout", "عائد نصف سنوي") },
    { value: "maturity", label: tr("Cumulative (At Maturity)", "تراكمي عند الاستحقاق") },
  ];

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
  const loadGoldPriceHint = async (
    subtype: GoldSubtype,
    forceRefresh = false,
  ): Promise<{ gramPrice: number | null; egyptMarket: typeof goldFx extends null ? never : NonNullable<typeof goldFx>["egyptMarket"] }> => {
    if (subtype === "gold_fund") {
      setLiveHintPrice(null);
      setPriceFetchError(null);
      return { gramPrice: null, egyptMarket: undefined };
    }

    setProbingPrice(true);
    setPriceFetchError(null);
    try {
      const hasFreshEgyptData =
        !forceRefresh &&
        isValidGoldFxSnapshot(goldFx) &&
        Boolean(goldFx.egyptMarket?.products && Object.keys(goldFx.egyptMarket.products).length > 0);

      const snap = hasFreshEgyptData
        ? goldFx!
        : await fetchLiveGoldAndFx(forceRefresh);

      if (!isValidGoldFxSnapshot(snap)) {
        throw new Error("Live gold price unavailable right now.");
      }

      // Persist validated snapshot into store so holding immediately renders live prices
      setGoldFxSnapshot(snap);

      const prem = 1 + (profile.goldLocalPremiumPct || 0) / 100;
      const p =
        subtype === "gold_24k"
          ? snap.gold24kEgp * prem
          : subtype === "gold_21k"
            ? snap.gold21kEgp * prem
            : snap.gold18kEgp * prem;

      const rounded = Number(p.toFixed(2));
      setLiveHintPrice(rounded);
      return { gramPrice: rounded, egyptMarket: snap.egyptMarket };
    } catch (err) {
      setLiveHintPrice(null);
      setPriceFetchError(
        err instanceof Error
          ? err.message
          : "Could not load live gold price. Tap retry or check connection.",
      );
      return { gramPrice: null, egyptMarket: undefined };
    } finally {
      setProbingPrice(false);
    }
  };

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

  const handleVerifyDirectTicker = async () => {
    const rawInput = (searchQuery || symbol).trim();
    if (!rawInput) return;

    const marketParam =
      assetClass === "egx_stock"
        ? "egx"
        : assetClass === "crypto"
          ? "crypto"
          : "global";

    // If user typed Arabic text, a company name with spaces, or has search hits ready,
    // resolve via bilingual fuzzy search first (e.g. "طلعت مصفطي" -> TMGH.CA, "GOUR" -> EGS540S1C014.CA).
    const looksLikeNonTicker =
      /[\u0600-\u06FF]/.test(rawInput) || /\s/.test(rawInput);

    if (looksLikeNonTicker || searchResults.length > 0) {
      setProbingPrice(true);
      setSearchError(null);
      try {
        const hits =
          searchResults.length > 0
            ? searchResults
            : await searchMarketSymbols(rawInput, marketParam);
        if (hits.length > 0) {
          await selectSearchHit(hits[0]);
          return;
        }
        if (looksLikeNonTicker) {
          setSearchError(
            `No match found for "${rawInput}". Try another spelling or the EGX ticker code (e.g. TMGH, AMES, GOUR).`,
          );
          return;
        }
      } catch {
        if (looksLikeNonTicker) {
          setSearchError("Search temporarily unavailable. Please try again.");
          return;
        }
      } finally {
        setProbingPrice(false);
      }
    }

    let sym = (symbol || searchQuery).trim().toUpperCase();
    if (!sym) return;
    if (assetClass === "egx_stock" && !sym.endsWith(".CA")) {
      sym = `${sym}.CA`;
    } else if (assetClass === "crypto" && !sym.includes("-")) {
      sym = `${sym}-USD`;
    }
    setProbingPrice(true);
    setSearchError(null);
    setPriceFetchError(null);
    try {
      const chart = await fetchSymbolChart(sym, "1y");
      setQuoteCache(chart);
      setSymbol(chart.symbol);
      setName(chart.name || chart.symbol);
      setCurrency(chart.currency || (sym.endsWith(".CA") ? "EGP" : "USD"));
      setLiveHintPrice(chart.price);
      addToast({
        type: "success",
        message: `Verified ${chart.symbol} — Live price ${formatCurrency(chart.price, chart.currency)}`,
      });
    } catch (err) {
      setSearchError(
        err instanceof Error
          ? err.message
          : `Could not verify ticker "${sym}". Check the symbol format.`,
      );
    } finally {
      setProbingPrice(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (assetClass === "fixed_income") {
      const pNum = parseFloat(principal);
      const yNum = parseFloat(annualYieldPct);
      const mNum = parseInt(termMonths, 10);
      if (!institution.trim() || !name.trim()) {
        addToast({
          type: "error",
          message: "Enter certificate name and bank/institution.",
        });
        return;
      }
      if (!Number.isFinite(pNum) || pNum <= 0) {
        addToast({ type: "error", message: "Enter a valid principal amount." });
        return;
      }
      if (!Number.isFinite(yNum) || yNum <= 0 || yNum > 100) {
        addToast({
          type: "error",
          message: "Enter a valid annual yield percentage.",
        });
        return;
      }
      if (!Number.isFinite(mNum) || mNum < 1) {
        addToast({
          type: "error",
          message: "Enter a valid duration in months.",
        });
        return;
      }

      const cdCode = `CD_${institution
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 6)}_${mNum}M`;

      addHolding({
        assetClass: "fixed_income",
        symbol: cdCode,
        name: name.trim(),
        currency,
        quantity: 1,
        avgCost: pNum,
        date: cdStartDate,
        fixedIncome: {
          institution: institution.trim(),
          principal: pNum,
          annualYieldPct: yNum,
          payoutFrequency,
          startDate: cdStartDate,
          termMonths: mNum,
        },
        notes,
      });
      addToast({
        type: "success",
        message: `Added ${name.trim()} to your investment portfolio.`,
      });
      onClose();
      return;
    }

    // Market assets & Gold
    let cleanSymbol = symbol.trim().toUpperCase();
    if (!cleanSymbol && assetClass !== "gold") {
      addToast({
        type: "error",
        message: "Search and select a stock/asset first.",
      });
      return;
    }
    if (assetClass === "gold" && !cleanSymbol) {
      cleanSymbol = goldMetrics.defaultSymbol;
    }
    if (assetClass === "egx_stock" && !cleanSymbol.endsWith(".CA")) {
      cleanSymbol = `${cleanSymbol}.CA`;
    }
    if (assetClass === "crypto" && !cleanSymbol.includes("-")) {
      cleanSymbol = `${cleanSymbol}-USD`;
    }
    const cleanName =
      name.trim() ||
      (assetClass === "gold" ? goldMetrics.defaultDisplayName : cleanSymbol);

    if (mode === "watchlist") {
      const targetNum = parseFloat(targetBuyPrice);
      addToWatchlist({
        assetClass,
        symbol: cleanSymbol,
        name: cleanName,
        currency,
        goldSubtype: assetClass === "gold" ? goldSubtype : undefined,
        goldProductId:
          assetClass === "gold" ? (goldMetrics.productId ?? undefined) : undefined,
        targetBuyPrice:
          Number.isFinite(targetNum) && targetNum > 0 ? targetNum : undefined,
        notes: notes.trim() || undefined,
      });
      addToast({
        type: "success",
        message: `Added ${cleanName} to your Watchlist.`,
      });
      onClose();
      return;
    }

    // Owned Holding — Quantity check
    const qtyNum =
      assetClass === "gold" && !goldPreset.isFund
        ? goldMetrics.totalGrams
        : parseFloat(quantity);

    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      addToast({
        type: "error",
        message: isPieceBasedGold
          ? "Enter how many coins or bars you own."
          : assetClass === "gold" && !goldPreset.isFund
            ? "Enter the gold weight in grams."
            : "Enter a valid quantity owned.",
      });
      return;
    }

    // Resolve purchase price automatically from live market price unless user explicitly typed a custom buy price
    const rawCustomPrice = parseFloat(avgCost);
    let resolvedAvgCostPerUnit =
      Number.isFinite(rawCustomPrice) && rawCustomPrice > 0
        ? isPieceBasedGold
          ? Number((rawCustomPrice / goldMetrics.gramsPerUnit).toFixed(4))
          : rawCustomPrice
        : 0;

    setSubmitting(true);
    try {
      if (resolvedAvgCostPerUnit <= 0) {
        // For Egypt coins/bars, prefer exact buyPrice/grams (includes making charge)
        let livePriceToUse =
          assetClass === "gold" && !goldPreset.isFund
            ? goldMetrics.effectiveBuyCostPerGram ?? liveHintPrice
            : liveHintPrice;

        if (!livePriceToUse || livePriceToUse <= 0) {
          if (assetClass === "gold" && goldSubtype !== "gold_fund") {
            const loaded = await loadGoldPriceHint(goldSubtype, false);
            const recomputed = computeGoldHoldingMetrics({
              formId: goldFormId,
              pieceCount: parseFloat(pieceCount) || 1,
              barWeightGrams,
              customGrams: parseFloat(quantity) || 0,
              liveGramPriceEgp: loaded.gramPrice,
              egyptMarket: loaded.egyptMarket ?? null,
            });
            livePriceToUse =
              recomputed.effectiveBuyCostPerGram ?? loaded.gramPrice;
          } else if (
            assetClass === "egx_stock" ||
            assetClass === "global_stock" ||
            assetClass === "crypto" ||
            (assetClass === "gold" &&
              goldSubtype === "gold_fund" &&
              !cleanSymbol.startsWith("GOLD_") &&
              cleanSymbol !== "AZ_GOLD")
          ) {
            try {
              const chart = await fetchSymbolChart(cleanSymbol, "1y");
              setQuoteCache(chart);
              livePriceToUse = chart.price;
              setLiveHintPrice(chart.price);
            } catch {
              livePriceToUse = null;
            }
          }
        }

        if (livePriceToUse && livePriceToUse > 0) {
          resolvedAvgCostPerUnit = Number(livePriceToUse.toFixed(4));
        } else {
          // Only fallback to manualPrice (for local gold fund NAV) or ask user if completely offline
          const navNum = parseFloat(manualPrice);
          if (Number.isFinite(navNum) && navNum > 0) {
            resolvedAvgCostPerUnit = navNum;
          } else {
            setShowCustomPrice(true);
            addToast({
              type: "error",
              message:
                "Could not fetch live price right now. Check connection and retry, or enter a custom price.",
            });
            return;
          }
        }
      }

      const manualNum = parseFloat(manualPrice);
      const exitNum = parseFloat(targetExitPrice);

      // Build helpful piece description note for coins/bars
      const autoNote = isPieceBasedGold
        ? `${parseFloat(pieceCount) || 1} × ${goldMetrics.gramsPerUnit}g = ${qtyNum}g`
        : "";
      const finalNotes = [autoNote, notes.trim()].filter(Boolean).join(" · ") || undefined;

      addHolding({
        assetClass,
        symbol: cleanSymbol,
        name: cleanName,
        currency,
        quantity: qtyNum,
        avgCost: resolvedAvgCostPerUnit,
        date,
        goldSubtype: assetClass === "gold" ? goldSubtype : undefined,
        goldProductId:
          assetClass === "gold" ? (goldMetrics.productId ?? undefined) : undefined,
        manualPrice:
          Number.isFinite(manualNum) && manualNum > 0 ? manualNum : undefined,
        targetExitPrice:
          Number.isFinite(exitNum) && exitNum > 0 ? exitNum : undefined,
        notes: finalNotes,
      });

      addToast({
        type: "success",
        message: `Added ${cleanName} (${formatCurrency(resolvedAvgCostPerUnit * qtyNum, currency)}) to your portfolio.`,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const classIcons: Record<InvestmentAssetClass, React.ReactNode> = {
    egx_stock: <TrendingUp size={15} />,
    global_stock: <Globe size={15} />,
    gold: <Coins size={15} />,
    fixed_income: <Landmark size={15} />,
    crypto: <Bitcoin size={15} />,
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
        {/* Mode Switch: Owned vs Watchlist */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setMode("holding")}
            className={cn(
              "min-h-[42px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all",
              mode === "holding"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-white/60 hover:text-white",
            )}
          >
            <TrendingUp size={14} />
            {tr("I Own This (Portfolio)", "أمتلك هذا الأصل (محفظتي)")}
          </button>
          <button
            type="button"
            disabled={assetClass === "fixed_income"}
            onClick={() => setMode("watchlist")}
            className={cn(
              "min-h-[42px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-35",
              mode === "watchlist"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-white/60 hover:text-white",
            )}
          >
            <Eye size={14} />
            {tr("Watchlist (Interested)", "قائمة المراقبة (مهتم)")}
          </button>
        </div>

        {/* Asset Class Selector */}
        <div>
          <p className="text-xs font-medium text-white/60 mb-2">{tr("Asset Type", "نوع الأصل")}</p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {(
              Object.keys(ASSET_CLASS_META) as InvestmentAssetClass[]
            ).map((cls) => {
              const disabled = mode === "watchlist" && cls === "fixed_income";
              const active = assetClass === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectAssetClass(cls)}
                  className={cn(
                    "min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all disabled:opacity-30",
                    active
                      ? "bg-blue-500/15 border-blue-500/40 text-white font-semibold"
                      : "bg-white/[0.03] border-white/[0.08] text-white/60 hover:text-white hover:bg-white/[0.06]",
                  )}
                >
                  <span
                    style={{
                      color: active ? ASSET_CLASS_META[cls].color : undefined,
                    }}
                  >
                    {classIcons[cls]}
                  </span>
                  <span className="truncate">
                    {assetShortLabel(cls)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Symbol Search (STRICTLY on-demand for user's typed stock) */}
        {isSearchAsset && (
          <div className="space-y-2.5 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
            <label className="block text-xs font-medium text-white/70">
              {assetClass === "egx_stock"
                ? tr(
                    "Search Egyptian Stock (Arabic, English, or EGX / Thndr code)",
                    "ابحث عن سهم في البورصة المصرية (بالعربي أو الإنجليزي أو كود ثاندر)",
                  )
                : assetClass === "crypto"
                  ? tr(
                      "Search Cryptocurrency (Arabic or English: BTC, ETH...)",
                      "ابحث عن عملة رقمية (بيتكوين، BTC، إيثيريوم...)",
                    )
                  : tr(
                      "Search Global Stock or ETF (Arabic or English: AAPL, NVDA, VOO...)",
                      "ابحث عن سهم عالمي أو صندوق ETF (أبل، AAPL، تسلا، VOO...)",
                    )}
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute start-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleVerifyDirectTicker();
                    }
                  }}
                  placeholder={
                    assetClass === "egx_stock"
                      ? tr(
                          "e.g. TMGH, FWRY, AMES, GOUR, COMI...",
                          "مثال: طلعت مصطفى، فوري، AMES، GOUR، COMI...",
                        )
                      : assetClass === "crypto"
                        ? tr("e.g. BTC, ETH, SOL...", "مثال: بيتكوين، BTC، ETH...")
                        : tr("e.g. AAPL, MSFT, NVDA, VOO...", "مثال: أبل، تسلا، AAPL، VOO...")
                  }
                  className="input-base ps-9 min-h-[44px] text-sm"
                />
                {searching && (
                  <Loader2
                    size={15}
                    className="animate-spin text-blue-400 absolute end-3 top-1/2 -translate-y-1/2"
                  />
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={() => void handleVerifyDirectTicker()}
                disabled={probingPrice || !(symbol || searchQuery).trim()}
                className="min-h-[44px] whitespace-nowrap border border-white/[0.1]"
              >
                {probingPrice ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  tr("Verify", "تحقق")
                )}
              </Button>
            </div>

            {/* Live Search Dropdown Results */}
            {searchResults.length > 0 && (
              <div className="max-h-56 overflow-y-auto divide-y divide-white/[0.06] rounded-xl bg-[#0B101B] border border-white/[0.1]">
                {searchResults.map((hit) => (
                  <button
                    key={hit.symbol}
                    type="button"
                    onClick={() => void selectSearchHit(hit)}
                    className="w-full min-h-[52px] px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.06] transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-white font-mono">
                          {hit.egxCode || hit.symbol}
                        </span>
                        {hit.egxCode && hit.egxCode !== hit.symbol && (
                          <span className="text-[10px] text-white/35 font-mono truncate">
                            {hit.symbol}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-white/75 truncate">
                        {hit.nameAr ? `${hit.nameAr} · ${hit.name}` : hit.name}
                      </p>
                    </div>
                    <span className="text-[11px] text-white/45 whitespace-nowrap">
                      {hit.exchange} · {hit.currency}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {searchError && (
              <p className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
                <AlertCircle size={13} className="flex-shrink-0" />
                <span>{searchError}</span>
              </p>
            )}

            {/* Selected Asset Confirmation Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <Input
                label="Ticker Symbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                placeholder={
                  assetClass === "egx_stock"
                    ? "COMI.CA"
                    : assetClass === "crypto"
                      ? "BTC-USD"
                      : "AAPL"
                }
                required
              />
              <Input
                label="Display Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Company / Asset name"
                required
              />
              <Select
                label="Currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                options={[
                  { value: "EGP", label: "EGP" },
                  { value: "USD", label: "USD" },
                  { value: "EUR", label: "EUR" },
                  { value: "GBP", label: "GBP" },
                  { value: "SAR", label: "SAR" },
                  { value: "AED", label: "AED" },
                ]}
              />
            </div>

            {/* Live Market Price Auto-Banner */}
            {probingPrice ? (
              <div className="flex items-center gap-2 text-xs text-blue-300 pt-1">
                <Loader2 size={13} className="animate-spin" />
                <span>Fetching live market price...</span>
              </div>
            ) : liveHintPrice !== null ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <Check size={14} />
                  Live price auto-applied (no need to type price)
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {formatCurrency(liveHintPrice, currency)}
                  {stockLiveTotal !== null && (
                    <span className="text-white/75 font-normal">
                      {" "}
                      · Total {formatCurrency(stockLiveTotal, currency)}
                    </span>
                  )}
                </span>
              </div>
            ) : priceFetchError ? (
              <p className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
                <AlertCircle size={13} className="flex-shrink-0" />
                <span>{priceFetchError}</span>
              </p>
            ) : null}
          </div>
        )}

        {/* EGYPTIAN GOLD COINS, 24K BULLION BARS, GRAMS & GOLD FUNDS */}
        {assetClass === "gold" && (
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
                      onClick={() => applyGoldFormSelection(preset.id)}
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
                          setBarWeightGrams(w.grams);
                          const preview = computeGoldHoldingMetrics({
                            formId: "bullion_24k",
                            pieceCount: currentPieceNum || 1,
                            barWeightGrams: w.grams,
                            customGrams: 0,
                            liveGramPriceEgp: liveHintPrice,
                          });
                          setSymbol(preview.defaultSymbol);
                          if (!customGoldNameEdited) {
                            setName(preview.defaultDisplayName);
                          }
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
                      setPieceCount(String(Math.max(1, (parseFloat(pieceCount) || 1) - 1)))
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
                    onChange={(e) => setPieceCount(e.target.value)}
                    className="input-base w-20 text-center font-mono font-bold min-h-[40px]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPieceCount(String((parseFloat(pieceCount) || 0) + 1))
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
              goldMetrics.egyptProduct || goldFx?.egyptMarket ? (
                <EgyptGoldBreakdownCard
                  product={goldMetrics.egyptProduct}
                  egyptMarket={goldFx?.egyptMarket}
                  goldSubtype={goldSubtype}
                  quantity={
                    isPieceBasedGold
                      ? currentPieceNum > 0
                        ? currentPieceNum
                        : 1
                      : parseFloat(quantity) || 0
                  }
                  isRefreshing={probingPrice}
                  onRefresh={() => void loadGoldPriceHint(goldSubtype, true)}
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
                      onClick={() => void loadGoldPriceHint(goldSubtype, true)}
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
                    onChange={(e) => {
                      setCustomGoldNameEdited(true);
                      setName(e.target.value);
                    }}
                    placeholder="e.g. AZ-Gold Fund or SPDR Gold (GLD)"
                    required
                  />
                  <Input
                    label="Fund Code or ETF Ticker"
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value.toUpperCase())}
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
                    onChange={(e) => setManualPrice(e.target.value)}
                    placeholder="Leave blank for listed ETFs (e.g. GLD) or enter AZ-Gold NAV"
                  />
                )}
              </div>
            ) : (
              <Input
                label="Label / Name (optional to customize)"
                value={name}
                onChange={(e) => {
                  setCustomGoldNameEdited(true);
                  setName(e.target.value);
                }}
                placeholder="e.g. جنيه ذهب عيار 21"
                required
              />
            )}
          </div>
        )}

        {/* Fixed Income / Bank CDs */}
        {assetClass === "fixed_income" ? (
          <div className="space-y-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={tr("Certificate / Fund Name", "اسم الشهادة أو الصندوق")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tr("e.g. Platinum 1-Year CD 23.5%", "مثال: الشهادة البلاتينية 23.5%")}
                required
              />
              <Input
                label={tr("Bank / Institution", "البنك / الجهة")}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder={tr("e.g. NBE, Banque Misr, CIB", "مثال: الأهلي، بنك مصر، CIB")}
                required
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Input
                label={tr("Principal Amount", "أصل المبلغ")}
                type="number"
                step="any"
                min="1"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                placeholder="100000"
                required
              />
              <Input
                label={tr("Annual Yield %", "العائد السنوي %")}
                type="number"
                step="0.01"
                min="0.1"
                max="100"
                value={annualYieldPct}
                onChange={(e) => setAnnualYieldPct(e.target.value)}
                placeholder="23.5"
                required
              />
              <Input
                label={tr("Term (Months)", "المدة (أشهر)")}
                type="number"
                min="1"
                max="120"
                value={termMonths}
                onChange={(e) => setTermMonths(e.target.value)}
                required
              />
              <Select
                label={tr("Currency", "العملة")}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                options={[
                  { value: "EGP", label: "EGP" },
                  { value: "USD", label: "USD" },
                  { value: "EUR", label: "EUR" },
                ]}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label={tr("Interest Payout Frequency", "دورية صرف العائد")}
                value={payoutFrequency}
                onChange={(e) =>
                  setPayoutFrequency(e.target.value as PayoutFrequency)
                }
                options={payoutOptions}
              />
              <Input
                label={tr("Start / Issue Date", "تاريخ الإصدار")}
                type="date"
                value={cdStartDate}
                onChange={(e) => setCdStartDate(e.target.value)}
                required
              />
            </div>
          </div>
        ) : mode === "holding" ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!isPieceBasedGold && (
                <Input
                  label={
                    assetClass === "gold"
                      ? goldPreset.isFund
                        ? tr("Units / Shares Owned", "عدد الوثائق")
                        : tr("Weight in Grams", "الوزن بالجرام")
                      : tr("Quantity / Shares", "عدد الأسهم / الكمية")
                  }
                  type="number"
                  step="any"
                  min="0.000001"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder={assetClass === "gold" ? "10" : "100"}
                  required
                />
              )}
              <Input
                label={tr("Purchase Date", "تاريخ الشراء")}
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="rounded-xl bg-white/[0.02] border border-white/[0.07] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowCustomPrice((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs text-white/65 hover:text-white transition-colors"
              >
                <span>
                  {avgCost
                    ? tr(`Custom buy price set: ${avgCost} ${currency}`, `سعر شراء مخصص: ${avgCost} ${currency}`)
                    : tr(
                        "Optional: Bought earlier at a different price? (Defaults to live price)",
                        "اختياري: اشتريت بسعر سابق مختلف؟ (الافتراضي السعر المباشر)",
                      )}
                </span>
                {showCustomPrice ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {showCustomPrice && (
                <div className="px-3.5 pb-3.5 pt-1 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-white/[0.06]">
                  <Input
                    label={
                      isPieceBasedGold
                        ? tr(`Buy Price / Piece (${currency})`, `سعر شراء القطعة (${currency})`)
                        : assetClass === "gold" && !goldPreset.isFund
                          ? tr(`Buy Price / Gram (${currency})`, `سعر شراء الجرام (${currency})`)
                          : tr(`Avg Buy Price (${currency})`, `متوسط سعر الشراء (${currency})`)
                    }
                    type="number"
                    step="any"
                    min="0.000001"
                    value={avgCost}
                    onChange={(e) => setAvgCost(e.target.value)}
                    placeholder={
                      isPieceBasedGold && goldMetrics.liveUnitPriceEgp !== null
                        ? `${tr("Auto", "تلقائي")}: ${goldMetrics.liveUnitPriceEgp}`
                        : liveHintPrice !== null
                          ? `${tr("Auto", "تلقائي")}: ${liveHintPrice}`
                          : tr("Leave blank for live price", "اتركه فارغاً للسعر المباشر")
                    }
                  />
                  <Input
                    label={tr(`Personal Target Sell (${currency})`, `سعر البيع المستهدف (${currency})`)}
                    type="number"
                    step="any"
                    value={targetExitPrice}
                    onChange={(e) => setTargetExitPrice(e.target.value)}
                    placeholder={tr("Optional take-profit", "اختياري")}
                  />
                  <Input
                    label={tr("Notes (optional)", "ملاحظات (اختياري)")}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={tr("Thesis or broker", "الوسيط أو الملاحظة")}
                  />
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={tr(`Target Buy Price (${currency}, optional)`, `سعر الشراء المستهدف (${currency}، اختياري)`)}
              type="number"
              step="any"
              value={targetBuyPrice}
              onChange={(e) => setTargetBuyPrice(e.target.value)}
              placeholder={tr("Alert when price reaches this level", "تنبيه عند وصول السعر لهذا المستوى")}
            />
            <Input
              label={tr("Why are you watching this? (optional)", "سبب المراقبة (اختياري)")}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tr("e.g. Waiting for pullback to support", "مثال: بانتظار تصحيح السعر")}
            />
          </div>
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
