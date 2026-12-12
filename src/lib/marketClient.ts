import type {
  GoldFxSnapshot,
  MarketQuoteCache,
  MarketSearchResult,
} from "../types/investments";

async function apiGet<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  const payload = (await res.json().catch(() => ({}))) as T & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload?.error || `Request failed (${res.status})`);
  }
  return payload;
}

export async function searchMarketSymbols(
  query: string,
  market: "egx" | "global" | "crypto" | "all" = "all",
): Promise<MarketSearchResult[]> {
  const q = query.trim();
  if (!q) return [];
  const data = await apiGet<{ results: MarketSearchResult[] }>(
    `/api/market/search?q=${encodeURIComponent(q)}&market=${encodeURIComponent(market)}`,
  );
  return data.results ?? [];
}

export async function fetchSymbolChart(
  symbol: string,
  range: "1mo" | "3mo" | "6mo" | "1y" = "1y",
  forceRefresh = false,
): Promise<MarketQuoteCache> {
  const params = new URLSearchParams({
    symbol: symbol.trim().toUpperCase(),
    range,
  });
  if (forceRefresh) params.set("refresh", "1");
  return apiGet<MarketQuoteCache>(`/api/market/chart?${params.toString()}`);
}

export async function fetchLiveGoldAndFx(
  forceRefresh = false,
): Promise<GoldFxSnapshot> {
  const qs = forceRefresh ? "?refresh=1" : "";
  return apiGet<GoldFxSnapshot>(`/api/market/gold-fx${qs}`);
}
