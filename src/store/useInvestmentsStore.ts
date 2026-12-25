import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createSplitPersistStorage } from "../lib/storage/splitStorage";
import { encryptedCodec } from "../lib/crypto/encryptedCodec";
import { generateId, todayISO } from "../lib/utils";
import {
  RISK_PROFILE_PRESETS,
  type InvestmentHolding,
  type InvestmentTradeLot,
  type WatchlistItem,
} from "../types/investments";
import { createMarketActions } from "./investments/marketActions";
import { mergeInvestmentsState, migrateInvestmentsState } from "./investments/migrations";
import {
  DEFAULT_PROFILE,
  type InvestmentsSnapshot,
  type InvestmentsState,
} from "./investments/types";

export type { InvestmentsSnapshot, InvestmentsState };

export const useInvestmentsStore = create<InvestmentsState>()(
  persist(
    (set, get, store) => ({
      profile: DEFAULT_PROFILE,
      // Starts strictly EMPTY — user adds ONLY the stocks & assets they own or watch
      holdings: [],
      watchlist: [],
      quotes: {},
      goldFx: null,
      egx30Candles: [],
      isRefreshing: false,
      lastRefreshAt: null,
      symbolErrors: {},

      updateProfile: (patch) =>
        set((state) => ({
          profile: { ...state.profile, ...patch },
        })),

      applyRiskProfilePreset: (risk) =>
        set((state) => {
          const preset = RISK_PROFILE_PRESETS[risk];
          return {
            profile: {
              ...state.profile,
              riskProfile: risk,
              maxSingleAssetPct: preset.maxSingleAssetPct,
              targetAllocation: { ...preset.targetAllocation },
            },
          };
        }),

      addHolding: (input) => {
        const id = generateId();
        const date = input.date || todayISO();
        const isFixed = input.assetClass === "fixed_income";
        const initialLot: InvestmentTradeLot = {
          id: generateId(),
          type: "buy",
          quantity: isFixed ? 1 : input.quantity,
          price: isFixed ? (input.fixedIncome?.principal ?? input.avgCost) : input.avgCost,
          date,
          note: "Initial position",
        };
        const holding: InvestmentHolding = {
          id,
          assetClass: input.assetClass,
          symbol: input.symbol.trim().toUpperCase(),
          name: input.name.trim(),
          currency: input.currency.trim().toUpperCase() || "EGP",
          quantity: isFixed ? 1 : input.quantity,
          avgCost: isFixed ? (input.fixedIncome?.principal ?? input.avgCost) : input.avgCost,
          manualPrice: input.manualPrice,
          goldSubtype: input.goldSubtype,
          goldProductId: input.goldProductId,
          fixedIncome: input.fixedIncome,
          lots: [initialLot],
          realizedPnl: 0,
          dividendsReceived: 0,
          targetExitPrice: input.targetExitPrice,
          notes: input.notes?.trim() || undefined,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          holdings: [holding, ...state.holdings],
          profile: { ...state.profile, onboardingCompleted: true },
        }));

        // Immediately fetch live quote & candles for this newly added symbol
        if (
          input.assetClass === "egx_stock" ||
          input.assetClass === "global_stock" ||
          input.assetClass === "crypto"
        ) {
          void get().refreshSingleSymbol(holding.symbol);
        } else if (input.assetClass === "gold") {
          if (
            holding.goldSubtype === "gold_fund" &&
            !holding.symbol.startsWith("GOLD_") &&
            holding.symbol !== "AZ_GOLD"
          ) {
            void get().refreshSingleSymbol(holding.symbol);
          }
          void get().refreshAllMarketData(false);
        }
        return id;
      },

      updateHolding: (id, patch) =>
        set((state) => ({
          holdings: state.holdings.map((h) => (h.id === id ? { ...h, ...patch } : h)),
        })),

      deleteHolding: (id) =>
        set((state) => ({
          holdings: state.holdings.filter((h) => h.id !== id),
        })),

      recordTrade: (holdingId, trade) =>
        set((state) => ({
          holdings: state.holdings.map((h) => {
            if (h.id !== holdingId) return h;
            const fee = trade.fee ?? 0;

            if (trade.type === "buy") {
              const totalOldCost = h.quantity * h.avgCost;
              const addedCost = trade.quantity * trade.price + fee;
              const newQty = h.quantity + trade.quantity;
              const newAvg = newQty > 0 ? (totalOldCost + addedCost) / newQty : h.avgCost;
              const lot: InvestmentTradeLot = {
                id: generateId(),
                type: "buy",
                quantity: trade.quantity,
                price: trade.price,
                fee: fee || undefined,
                date: trade.date,
                note: trade.note,
              };
              const existingLots = Array.isArray(h.lots) ? h.lots : [];
              return {
                ...h,
                quantity: Number(newQty.toFixed(6)),
                avgCost: Number(newAvg.toFixed(4)),
                lots: [lot, ...existingLots],
              };
            }

            if (trade.type === "sell") {
              const sellQty = Math.min(h.quantity, trade.quantity);
              const pnl = (trade.price - h.avgCost) * sellQty - fee;
              const newQty = Math.max(0, h.quantity - sellQty);
              const lot: InvestmentTradeLot = {
                id: generateId(),
                type: "sell",
                quantity: sellQty,
                price: trade.price,
                fee: fee || undefined,
                date: trade.date,
                note: trade.note,
                realizedPnl: Number(pnl.toFixed(2)),
              };
              const existingLots = Array.isArray(h.lots) ? h.lots : [];
              return {
                ...h,
                quantity: Number(newQty.toFixed(6)),
                realizedPnl: Number((h.realizedPnl + pnl).toFixed(2)),
                lots: [lot, ...existingLots],
              };
            }

            // Dividend / Coupon payout
            const amount = trade.price * Math.max(1, trade.quantity);
            const lot: InvestmentTradeLot = {
              id: generateId(),
              type: "dividend",
              quantity: trade.quantity,
              price: trade.price,
              date: trade.date,
              note: trade.note,
            };
            const existingLots = Array.isArray(h.lots) ? h.lots : [];
            return {
              ...h,
              dividendsReceived: Number((h.dividendsReceived + amount).toFixed(2)),
              lots: [lot, ...existingLots],
            };
          }),
        })),

      deleteTradeLot: (holdingId, lotId) =>
        set((state) => ({
          holdings: state.holdings.map((h) => {
            if (h.id !== holdingId) return h;
            const remaining = (Array.isArray(h.lots) ? h.lots : []).filter((l) => l.id !== lotId);
            // Replay remaining lots chronologically (oldest -> newest) for exact weighted avg cost & realized P/L
            const chronological = [...remaining].sort((a, b) => a.date.localeCompare(b.date));
            if (h.assetClass === "fixed_income") {
              const divs = chronological
                .filter((l) => l.type === "dividend")
                .reduce((sum, l) => sum + l.price * Math.max(1, l.quantity), 0);
              return {
                ...h,
                dividendsReceived: Number(divs.toFixed(2)),
                lots: remaining,
              };
            }

            let qty = 0;
            let avgCost = 0;
            let realizedPnl = 0;
            let dividendsReceived = 0;

            const recomputedById = new Map<string, InvestmentTradeLot>();
            for (const lot of chronological) {
              const fee = lot.fee ?? 0;
              if (lot.type === "buy") {
                const totalOld = qty * avgCost;
                const added = lot.quantity * lot.price + fee;
                const nextQty = qty + lot.quantity;
                avgCost = nextQty > 0 ? (totalOld + added) / nextQty : avgCost;
                qty = nextQty;
                recomputedById.set(lot.id, lot);
              } else if (lot.type === "sell") {
                const sellQty = Math.min(qty, Math.max(0, lot.quantity));
                const pnl = (lot.price - avgCost) * sellQty - fee;
                qty = Math.max(0, qty - sellQty);
                realizedPnl += pnl;
                recomputedById.set(lot.id, { ...lot, realizedPnl: Number(pnl.toFixed(2)) });
              } else {
                dividendsReceived += lot.price * Math.max(1, lot.quantity);
                recomputedById.set(lot.id, lot);
              }
            }

            return {
              ...h,
              quantity: Number(qty.toFixed(6)),
              avgCost: Number(avgCost.toFixed(4)),
              realizedPnl: Number(realizedPnl.toFixed(2)),
              dividendsReceived: Number(dividendsReceived.toFixed(2)),
              lots: remaining.map((l) => recomputedById.get(l.id) ?? l),
            };
          }),
        })),

      addToWatchlist: (input) => {
        const id = generateId();
        const sym = input.symbol.trim().toUpperCase();
        // Prevent duplicates in watchlist
        const existing = get().watchlist.find((w) => w.symbol === sym);
        if (existing) {
          get().updateWatchlistItem(existing.id, {
            targetBuyPrice: input.targetBuyPrice ?? existing.targetBuyPrice,
            notes: input.notes ?? existing.notes,
          });
          return existing.id;
        }
        const item: WatchlistItem = {
          ...input,
          id,
          symbol: sym,
          name: input.name.trim(),
          currency: input.currency.trim().toUpperCase() || "EGP",
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          watchlist: [item, ...state.watchlist],
          profile: { ...state.profile, onboardingCompleted: true },
        }));

        if (
          item.assetClass === "egx_stock" ||
          item.assetClass === "global_stock" ||
          item.assetClass === "crypto"
        ) {
          void get().refreshSingleSymbol(item.symbol);
        } else if (item.assetClass === "gold") {
          void get().refreshAllMarketData(false);
        }
        return id;
      },

      updateWatchlistItem: (id, patch) =>
        set((state) => ({
          watchlist: state.watchlist.map((w) => (w.id === id ? { ...w, ...patch } : w)),
        })),

      removeFromWatchlist: (id) =>
        set((state) => ({
          watchlist: state.watchlist.filter((w) => w.id !== id),
        })),

      convertWatchlistToHolding: (watchlistId, quantity, buyPrice, date) => {
        const item = get().watchlist.find((w) => w.id === watchlistId);
        if (!item) return null;
        const holdingId = get().addHolding({
          assetClass: item.assetClass,
          symbol: item.symbol,
          name: item.name,
          currency: item.currency,
          quantity,
          avgCost: buyPrice,
          date: date || todayISO(),
          goldSubtype: item.goldSubtype,
          goldProductId: item.goldProductId,
          notes: item.notes,
        });
        get().removeFromWatchlist(watchlistId);
        return holdingId;
      },

      ...createMarketActions(set, get, store),

      exportSnapshot: () => {
        const { profile, holdings, watchlist } = get();
        return { profile, holdings, watchlist };
      },

      importSnapshot: (snap) =>
        set((state) => ({
          profile: snap.profile ? { ...DEFAULT_PROFILE, ...snap.profile } : state.profile,
          holdings: Array.isArray(snap.holdings) ? snap.holdings : state.holdings,
          watchlist: Array.isArray(snap.watchlist) ? snap.watchlist : state.watchlist,
        })),

      resetPortfolio: () =>
        set({
          profile: DEFAULT_PROFILE,
          holdings: [],
          watchlist: [],
          quotes: {},
          symbolErrors: {},
          lastRefreshAt: null,
        }),
    }),
    {
      name: "walleteer-investments-portfolio",
      version: 3,
      storage: createSplitPersistStorage({ codec: encryptedCodec }),
      skipHydration: true,
      partialize: (state) => ({
        profile: state.profile,
        holdings: state.holdings,
        watchlist: state.watchlist,
        quotes: state.quotes,
        goldFx: state.goldFx,
        lastRefreshAt: state.lastRefreshAt,
      }),
      migrate: migrateInvestmentsState,
      merge: mergeInvestmentsState,
    },
  ),
);
