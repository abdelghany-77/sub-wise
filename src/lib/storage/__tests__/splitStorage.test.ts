import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createStore, get } from "idb-keyval";
import {
  __resetSplitStorageForTests,
  createSplitPersistStorage,
  flushAllStorage,
  type StorageCodec,
} from "../splitStorage";

interface SampleState {
  accounts: Array<{ id: string; balance: number }>;
  transactions: Array<{ id: string; amount: number }>;
  settings: { theme: string };
}

function createMemoryLocalStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size;
    },
  } as Storage;
}

describe("createSplitPersistStorage", () => {
  beforeEach(() => {
    __resetSplitStorageForTests();
    if (typeof globalThis.localStorage === "undefined") {
      Object.defineProperty(globalThis, "localStorage", {
        value: createMemoryLocalStorage(),
        configurable: true,
      });
    } else {
      globalThis.localStorage.clear();
    }
  });

  it("roundtrips state across separate storage instances via IndexedDB", async () => {
    const storeName = `test-roundtrip-${Date.now()}`;
    const writer = createSplitPersistStorage<SampleState>({ debounceMs: 500 });
    const value = {
      version: 4,
      state: {
        accounts: [{ id: "a1", balance: 1500 }],
        transactions: [{ id: "t1", amount: 250 }],
        settings: { theme: "dark" },
      },
    };

    writer.setItem(storeName, value);
    await flushAllStorage();

    // Fresh storage instance reads from IndexedDB
    const reader = createSplitPersistStorage<SampleState>({ debounceMs: 500 });
    const loaded = await reader.getItem(storeName);
    expect(loaded).toEqual(value);
  });

  it("writes only changed top-level fields on subsequent flushes", async () => {
    const storeName = `test-partial-${Date.now()}`;
    const encodeSpy = vi.fn(async (v: unknown) => v);
    const codec: StorageCodec = {
      encode: encodeSpy,
      decode: async (v: unknown) => v,
    };

    const storage = createSplitPersistStorage<SampleState>({
      codec,
      debounceMs: 500,
    });

    const accounts = [{ id: "a1", balance: 100 }];
    const settings = { theme: "dark" };
    const tx1 = [{ id: "t1", amount: 10 }];

    storage.setItem(storeName, {
      version: 4,
      state: { accounts, transactions: tx1, settings },
    });
    await flushAllStorage();
    expect(encodeSpy).toHaveBeenCalledTimes(3);

    encodeSpy.mockClear();
    const tx2 = [...tx1, { id: "t2", amount: 20 }];
    storage.setItem(storeName, {
      version: 4,
      state: { accounts, transactions: tx2, settings },
    });
    await flushAllStorage();

    // Only `transactions` reference changed -> 1 encode call!
    expect(encodeSpy).toHaveBeenCalledTimes(1);
    expect(encodeSpy).toHaveBeenCalledWith(tx2);
  });

  it("coalesces 10 rapid setItem calls into a single flush", async () => {
    const storeName = `test-debounce-${Date.now()}`;
    const encodeSpy = vi.fn(async (v: unknown) => v);
    const storage = createSplitPersistStorage<SampleState>({
      codec: { encode: encodeSpy, decode: async (v) => v },
      debounceMs: 120,
    });

    const accounts = [{ id: "a1", balance: 100 }];
    const settings = { theme: "dark" };

    for (let i = 1; i <= 10; i++) {
      storage.setItem(storeName, {
        version: 4,
        state: {
          accounts,
          settings,
          transactions: [{ id: `t${i}`, amount: i }],
        },
      });
    }

    // Nothing written synchronously yet
    expect(encodeSpy).toHaveBeenCalledTimes(0);

    await flushAllStorage();
    // Single coalesced flush writes the 3 fields once
    expect(encodeSpy).toHaveBeenCalledTimes(3);
  });

  it("migrates legacy JSON from localStorage into split IDB keys while keeping legacy intact", async () => {
    const storeName = `test-legacy-${Date.now()}`;
    const legacy = {
      version: 4,
      state: {
        accounts: [{ id: "a1", balance: 999 }],
        transactions: [],
        settings: { theme: "dark" },
      },
    };
    const serialized = JSON.stringify(legacy);
    globalThis.localStorage.setItem(storeName, serialized);

    const storage = createSplitPersistStorage<SampleState>({ debounceMs: 500 });
    const loaded = await storage.getItem(storeName);
    expect(loaded).toEqual(legacy);

    // Split keys exist in IndexedDB
    const rawStore = createStore("walleteer-db", "kv");
    const meta = await get(`${storeName}::meta`, rawStore);
    const acc = await get(`${storeName}::accounts`, rawStore);
    expect(meta).toEqual({
      version: 4,
      keys: ["accounts", "transactions", "settings"],
    });
    expect(acc).toEqual(legacy.state.accounts);

    // Legacy copy kept intact in Phase 1
    expect(globalThis.localStorage.getItem(storeName)).toBe(serialized);
  });
});
