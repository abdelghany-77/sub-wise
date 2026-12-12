import { useEffect, useState } from "react";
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
} from "lucide-react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useToastStore } from "../../store/useToastStore";
import {
  fetchLiveGoldAndFx,
  fetchSymbolChart,
  searchMarketSymbols,
} from "../../lib/marketClient";
import { cn, formatCurrency, todayISO } from "../../lib/utils";
import {
  ASSET_CLASS_META,
  type GoldSubtype,
  type InvestmentAssetClass,
  type MarketSearchResult,
  type PayoutFrequency,
} from "../../types/investments";

interface AddInvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "holding" | "watchlist";
}

const GOLD_SUBTYPE_OPTIONS: Array<{
  value: GoldSubtype;
  label: string;
  defaultSymbol: string;
  defaultName: string;
  unitLabel: string;
}> = [
  {
    value: "gold_24k",
    label: "Gold 24K Bullion (Grams)",
    defaultSymbol: "GOLD_24K",
    defaultName: "Gold 24K Bullion",
    unitLabel: "Grams",
  },
  {
    value: "gold_21k",
    label: "Gold 21K Bullion / Coins (Grams)",
    defaultSymbol: "GOLD_21K",
    defaultName: "Gold 21K",
    unitLabel: "Grams",
  },
  {
    value: "gold_18k",
    label: "Gold 18K (Grams)",
    defaultSymbol: "GOLD_18K",
    defaultName: "Gold 18K",
    unitLabel: "Grams",
  },
  {
    value: "gold_fund",
    label: "Gold Fund (e.g. AZ-Gold / Belton / GLD)",
    defaultSymbol: "AZ_GOLD",
    defaultName: "AZ-Gold Fund",
    unitLabel: "Units / Shares",
  },
];

const PAYOUT_OPTIONS: Array<{ value: PayoutFrequency; label: string }> = [
  { value: "monthly", label: "Monthly Payout" },
  { value: "quarterly", label: "Quarterly Payout" },
  { value: "semiannual", label: "Semi-Annual Payout" },
  { value: "maturity", label: "Cumulative (At Maturity)" },
];

export function AddInvestmentModal({
  isOpen,
  onClose,
  defaultMode = "holding",
}: AddInvestmentModalProps) {
  const { addHolding, addToWatchlist, goldFx, profile } = useInvestmentsStore();
  const addToast = useToastStore((s) => s.addToast);

  const [mode, setMode] = useState<"holding" | "watchlist">(defaultMode);
  const [assetClass, setAssetClass] =
    useState<InvestmentAssetClass>("egx_stock");

  // Search state (ONLY shows results matching what user explicitly types)
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<MarketSearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [probingPrice, setProbingPrice] = useState(false);

  // Selected asset fields
  const [symbol, setSymbol] = useState("");
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("EGP");
  const [liveHintPrice, setLiveHintPrice] = useState<number | null>(null);

  // Position / Watchlist fields
  const [quantity, setQuantity] = useState("");
  const [avgCost, setAvgCost] = useState("");
  const [manualPrice, setManualPrice] = useState("");
  const [targetBuyPrice, setTargetBuyPrice] = useState("");
  const [targetExitPrice, setTargetExitPrice] = useState("");
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState("");

  // Gold fields
  const [goldSubtype, setGoldSubtype] = useState<GoldSubtype>("gold_21k");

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
    setSymbol("");
    setName("");
    setCurrency("EGP");
    setLiveHintPrice(null);
    setQuantity("");
    setAvgCost("");
    setManualPrice("");
    setTargetBuyPrice("");
    setTargetExitPrice("");
    setDate(todayISO());
    setNotes("");
    setGoldSubtype("gold_21k");
    setInstitution("");
    setPrincipal("");
    setAnnualYieldPct("");
    setPayoutFrequency("monthly");
    setTermMonths("12");
    setCdStartDate(todayISO());
  }, [isOpen, defaultMode]);

  // Adjust defaults when asset class changes
  const handleSelectAssetClass = (next: InvestmentAssetClass) => {
    setAssetClass(next);
    setSearchQuery("");
    setSearchResults([]);
    setSearchError(null);
    setLiveHintPrice(null);
    setManualPrice("");

    if (next === "fixed_income") {
      setMode("holding");
      setCurrency("EGP");
      setSymbol("");
      setName("");
    } else if (next === "gold") {
      const opt = GOLD_SUBTYPE_OPTIONS.find((g) => g.value === goldSubtype)!;
      setSymbol(opt.defaultSymbol);
      setName(opt.defaultName);
      setCurrency("EGP");
      void loadGoldPriceHint(goldSubtype);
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

  const loadGoldPriceHint = async (subtype: GoldSubtype) => {
    setProbingPrice(true);
    try {
      const snap = goldFx ?? (await fetchLiveGoldAndFx(false));
      const prem = 1 + (profile.goldLocalPremiumPct || 0) / 100;
      const p =
        subtype === "gold_24k"
          ? snap.gold24kEgp * prem
          : subtype === "gold_21k"
            ? snap.gold21kEgp * prem
            : subtype === "gold_18k"
              ? snap.gold18kEgp * prem
              : null;
      if (p) {
        const rounded = Number(p.toFixed(2));
        setLiveHintPrice(rounded);
        if (!avgCost) setAvgCost(String(rounded));
      } else {
        setLiveHintPrice(null);
      }
    } catch {
      setLiveHintPrice(null);
    } finally {
      setProbingPrice(false);
    }
  };

  // Debounced live symbol search (strictly on user input)
  useEffect(() => {
    if (
      !isOpen ||
      assetClass === "fixed_income" ||
      assetClass === "gold"
    ) {
      return;
    }
    const q = searchQuery.trim();
    if (q.length < 2) {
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
                ? `No match for "${q}". You can also enter the exact EGX ticker (e.g. COMI.CA) below and verify.`
                : `No match for "${q}". You can enter the exact symbol directly below.`,
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSearchError(
            err instanceof Error ? err.message : "Live search temporarily unavailable.",
          );
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 360);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, assetClass, isOpen]);

  const selectSearchHit = async (hit: MarketSearchResult) => {
    setSymbol(hit.symbol);
    setName(hit.name);
    setCurrency(hit.currency || (hit.symbol.endsWith(".CA") ? "EGP" : "USD"));
    setSearchResults([]);
    setSearchQuery(hit.symbol);
    setSearchError(null);

    setProbingPrice(true);
    try {
      const chart = await fetchSymbolChart(hit.symbol, "1mo");
      setLiveHintPrice(chart.price);
      setCurrency(chart.currency || hit.currency);
      if (mode === "holding" && !avgCost) {
        setAvgCost(String(Number(chart.price.toFixed(2))));
      }
      if (mode === "watchlist" && !targetBuyPrice) {
        setTargetBuyPrice(String(Number((chart.price * 0.95).toFixed(2))));
      }
    } catch {
      setLiveHintPrice(null);
    } finally {
      setProbingPrice(false);
    }
  };

  const handleVerifyDirectTicker = async () => {
    let sym = (symbol || searchQuery).trim().toUpperCase();
    if (!sym) return;
    if (assetClass === "egx_stock" && !sym.endsWith(".CA")) {
      sym = `${sym}.CA`;
    } else if (assetClass === "crypto" && !sym.includes("-")) {
      sym = `${sym}-USD`;
    }
    setProbingPrice(true);
    setSearchError(null);
    try {
      const chart = await fetchSymbolChart(sym, "1mo");
      setSymbol(chart.symbol);
      setName(chart.name || chart.symbol);
      setCurrency(chart.currency || (sym.endsWith(".CA") ? "EGP" : "USD"));
      setLiveHintPrice(chart.price);
      if (mode === "holding" && !avgCost) {
        setAvgCost(String(Number(chart.price.toFixed(2))));
      }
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (assetClass === "fixed_income") {
      const pNum = parseFloat(principal);
      const yNum = parseFloat(annualYieldPct);
      const mNum = parseInt(termMonths, 10);
      if (!institution.trim() || !name.trim()) {
        addToast({ type: "error", message: "Enter certificate name and bank/institution." });
        return;
      }
      if (!Number.isFinite(pNum) || pNum <= 0) {
        addToast({ type: "error", message: "Enter a valid principal amount." });
        return;
      }
      if (!Number.isFinite(yNum) || yNum <= 0 || yNum > 100) {
        addToast({ type: "error", message: "Enter a valid annual yield percentage." });
        return;
      }
      if (!Number.isFinite(mNum) || mNum < 1) {
        addToast({ type: "error", message: "Enter a valid duration in months." });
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
        message: "Search and select a ticker symbol (or enter it directly) first.",
      });
      return;
    }
    if (assetClass === "egx_stock" && !cleanSymbol.endsWith(".CA")) {
      cleanSymbol = `${cleanSymbol}.CA`;
    }
    if (assetClass === "crypto" && !cleanSymbol.includes("-")) {
      cleanSymbol = `${cleanSymbol}-USD`;
    }
    const cleanName = name.trim() || cleanSymbol;

    if (mode === "watchlist") {
      const targetNum = parseFloat(targetBuyPrice);
      addToWatchlist({
        assetClass,
        symbol: cleanSymbol,
        name: cleanName,
        currency,
        goldSubtype: assetClass === "gold" ? goldSubtype : undefined,
        targetBuyPrice:
          Number.isFinite(targetNum) && targetNum > 0 ? targetNum : undefined,
        notes: notes.trim() || undefined,
      });
      addToast({
        type: "success",
        message: `Added ${cleanName} (${cleanSymbol}) to your Watchlist.`,
      });
      onClose();
      return;
    }

    // Owned Holding
    const qtyNum = parseFloat(quantity);
    const costNum = parseFloat(avgCost);
    const manualNum = parseFloat(manualPrice);
    const exitNum = parseFloat(targetExitPrice);

    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      addToast({ type: "error", message: "Enter a valid quantity owned." });
      return;
    }
    if (!Number.isFinite(costNum) || costNum <= 0) {
      addToast({ type: "error", message: "Enter your average purchase price per unit." });
      return;
    }

    addHolding({
      assetClass,
      symbol: cleanSymbol,
      name: cleanName,
      currency,
      quantity: qtyNum,
      avgCost: costNum,
      date,
      goldSubtype: assetClass === "gold" ? goldSubtype : undefined,
      manualPrice:
        Number.isFinite(manualNum) && manualNum > 0 ? manualNum : undefined,
      targetExitPrice:
        Number.isFinite(exitNum) && exitNum > 0 ? exitNum : undefined,
      notes,
    });
    addToast({
      type: "success",
      message: `Added ${cleanName} (${cleanSymbol}) to your portfolio & fetching live analysis.`,
    });
    onClose();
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

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "holding" ? "Add Investment to Portfolio" : "Add Asset to Watchlist"}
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
            I Own This (Portfolio)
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
            Watchlist (Interested)
          </button>
        </div>

        {/* Asset Class Selector */}
        <div>
          <p className="text-xs font-medium text-white/60 mb-2">Asset Type</p>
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
                  <span style={{ color: active ? ASSET_CLASS_META[cls].color : undefined }}>
                    {classIcons[cls]}
                  </span>
                  <span className="truncate">{ASSET_CLASS_META[cls].shortLabel}</span>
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
                ? "Search Egyptian Stock (EGX symbol or company name)"
                : assetClass === "crypto"
                  ? "Search Cryptocurrency (e.g. BTC, ETH, SOL)"
                  : "Search Global Stock or ETF (e.g. AAPL, NVDA, VOO)"}
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    assetClass === "egx_stock"
                      ? "Type e.g. COMI, TMGH, FWRY, Commercial International..."
                      : assetClass === "crypto"
                        ? "Type e.g. BTC, ETH, SOL..."
                        : "Type e.g. AAPL, MSFT, VOO..."
                  }
                  className="input-base pl-9 min-h-[44px] text-sm"
                />
                {searching && (
                  <Loader2
                    size={15}
                    className="animate-spin text-blue-400 absolute right-3 top-1/2 -translate-y-1/2"
                  />
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={handleVerifyDirectTicker}
                disabled={probingPrice || !(symbol || searchQuery).trim()}
                className="min-h-[44px] whitespace-nowrap border border-white/[0.1]"
              >
                {probingPrice ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  "Verify"
                )}
              </Button>
            </div>

            {/* Live Search Dropdown Results */}
            {searchResults.length > 0 && (
              <div className="max-h-48 overflow-y-auto divide-y divide-white/[0.06] rounded-xl bg-[#0B101B] border border-white/[0.1]">
                {searchResults.map((hit) => (
                  <button
                    key={hit.symbol}
                    type="button"
                    onClick={() => void selectSearchHit(hit)}
                    className="w-full min-h-[46px] px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.06] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white font-mono">
                        {hit.symbol}
                      </p>
                      <p className="text-[11px] text-white/55 truncate">
                        {hit.name}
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
                  { value: "SAR", label: "SAR" },
                ]}
              />
            </div>

            {liveHintPrice !== null && (
              <div className="flex items-center justify-between text-xs pt-1 text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <Check size={14} />
                  Live market price detected
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {formatCurrency(liveHintPrice, currency)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Gold & Gold Funds Fields */}
        {assetClass === "gold" && (
          <div className="space-y-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
            <Select
              label="Gold Type / Fund"
              value={goldSubtype}
              onChange={(e) => {
                const sub = e.target.value as GoldSubtype;
                setGoldSubtype(sub);
                const opt = GOLD_SUBTYPE_OPTIONS.find((g) => g.value === sub)!;
                setSymbol(opt.defaultSymbol);
                setName(opt.defaultName);
                setCurrency("EGP");
                void loadGoldPriceHint(sub);
              }}
              options={GOLD_SUBTYPE_OPTIONS.map((g) => ({
                value: g.value,
                label: g.label,
              }))}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Input
                label="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Gold 21K Bullion or AZ-Gold Fund"
                required
              />
              <Input
                label={
                  goldSubtype === "gold_fund"
                    ? "Fund Code or ETF Ticker (e.g. AZ_GOLD or GLD)"
                    : "Asset Code"
                }
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                required
              />
            </div>
            {liveHintPrice !== null && (
              <div className="flex items-center justify-between text-xs text-amber-300">
                <span>Live calculated Egypt spot price / gram</span>
                <span className="font-mono font-bold tabular-nums">
                  {formatCurrency(liveHintPrice, "EGP")}
                </span>
              </div>
            )}
            {goldSubtype === "gold_fund" && mode === "holding" && (
              <Input
                label="Current Unit NAV / Price (Optional for local Egyptian funds)"
                type="number"
                step="any"
                value={manualPrice}
                onChange={(e) => setManualPrice(e.target.value)}
                placeholder="Leave blank for listed ETFs (e.g. GLD) or enter AZ-Gold unit NAV"
              />
            )}
          </div>
        )}

        {/* Fixed Income / Bank CDs */}
        {assetClass === "fixed_income" ? (
          <div className="space-y-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Certificate / Fund Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Platinum 1-Year CD 23.5%"
                required
              />
              <Input
                label="Bank / Institution"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="e.g. NBE, Banque Misr, CIB, AZ-Savings"
                required
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Input
                label="Principal Amount"
                type="number"
                step="any"
                min="1"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                placeholder="100000"
                required
              />
              <Input
                label="Annual Yield %"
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
                label="Term (Months)"
                type="number"
                min="1"
                max="120"
                value={termMonths}
                onChange={(e) => setTermMonths(e.target.value)}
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
                ]}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Interest Payout Frequency"
                value={payoutFrequency}
                onChange={(e) =>
                  setPayoutFrequency(e.target.value as PayoutFrequency)
                }
                options={PAYOUT_OPTIONS}
              />
              <Input
                label="Start / Issue Date"
                type="date"
                value={cdStartDate}
                onChange={(e) => setCdStartDate(e.target.value)}
                required
              />
            </div>
          </div>
        ) : mode === "holding" ? (
          /* Owned Position Entry Fields */
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label={
                assetClass === "gold"
                  ? goldSubtype === "gold_fund"
                    ? "Units Owned"
                    : "Weight (Grams)"
                  : "Quantity / Shares"
              }
              type="number"
              step="any"
              min="0.000001"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={assetClass === "gold" ? "10" : "100"}
              required
            />
            <Input
              label={`Avg Buy Price (${currency})`}
              type="number"
              step="any"
              min="0.000001"
              value={avgCost}
              onChange={(e) => setAvgCost(e.target.value)}
              placeholder="0.00"
              required
            />
            <Input
              label="Purchase Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <Input
              label={`Personal Target Sell Price (${currency}, optional)`}
              type="number"
              step="any"
              value={targetExitPrice}
              onChange={(e) => setTargetExitPrice(e.target.value)}
              placeholder="Optional take-profit price"
              className="sm:col-span-2"
            />
            <Input
              label="Notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Thesis or broker"
            />
          </div>
        ) : (
          /* Watchlist Entry Fields */
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={`Target Buy Price (${currency}, optional)`}
              type="number"
              step="any"
              value={targetBuyPrice}
              onChange={(e) => setTargetBuyPrice(e.target.value)}
              placeholder="Alert when price reaches this level"
            />
            <Input
              label="Why are you watching this? (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Waiting for pullback to support"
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
            Cancel
          </Button>
          <Button type="submit" className="min-h-[44px]">
            {mode === "holding" ? "Add to My Portfolio" : "Add to Watchlist"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
