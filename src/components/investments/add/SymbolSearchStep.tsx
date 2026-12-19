import { AlertCircle, Check, Loader2, Search } from "lucide-react";
import { Button } from "../../ui/Button";
import { Input, Select } from "../../ui/FormFields";
import { formatCurrency } from "../../../lib/utils";
import type {
  InvestmentAssetClass,
  MarketSearchResult,
} from "../../../types/investments";
import type { TranslateFn } from "./types";

interface SymbolSearchStepProps {
  assetClass: InvestmentAssetClass;
  searchQuery: string;
  searching: boolean;
  searchResults: MarketSearchResult[];
  searchError: string | null;
  probingPrice: boolean;
  priceFetchError: string | null;
  symbol: string;
  name: string;
  currency: string;
  liveHintPrice: number | null;
  stockLiveTotal: number | null;
  tr: TranslateFn;
  onChangeSearchQuery: (v: string) => void;
  onVerifyDirectTicker: () => void;
  onSelectSearchHit: (hit: MarketSearchResult) => void;
  onChangeSymbol: (v: string) => void;
  onChangeName: (v: string) => void;
  onChangeCurrency: (v: string) => void;
}

export function SymbolSearchStep({
  assetClass,
  searchQuery,
  searching,
  searchResults,
  searchError,
  probingPrice,
  priceFetchError,
  symbol,
  name,
  currency,
  liveHintPrice,
  stockLiveTotal,
  tr,
  onChangeSearchQuery,
  onVerifyDirectTicker,
  onSelectSearchHit,
  onChangeSymbol,
  onChangeName,
  onChangeCurrency,
}: SymbolSearchStepProps) {
  return (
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
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onVerifyDirectTicker();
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
          onClick={onVerifyDirectTicker}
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
              onClick={() => onSelectSearchHit(hit)}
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
          onChange={(e) => onChangeSymbol(e.target.value.toUpperCase())}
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
          onChange={(e) => onChangeName(e.target.value)}
          placeholder="Company / Asset name"
          required
        />
        <Select
          label="Currency"
          value={currency}
          onChange={(e) => onChangeCurrency(e.target.value)}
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
  );
}
