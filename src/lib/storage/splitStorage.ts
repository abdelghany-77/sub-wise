import {
  createStore,
  del,
  delMany,
  get,
  getMany,
  keys as idbKeys,
  set,
  setMany,
  type UseStore,
} from "idb-keyval";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import type { PersistStorage, StorageValue } from "zustand/middleware";
import { safeStorage } from "../safeStorage";

export interface StorageCodec {
  encode(value: unknown): Promise<unknown>;
  decode(stored: unknown): Promise<unknown>;
}

export const identityCodec: StorageCodec = {
  encode: async (value: unknown) => value,
  decode: async (stored: unknown) => stored,
};

interface MetaRecord {
  version: number;
  keys: string[];
}

// In-memory fallback used when indexedDB is unavailable (e.g. Node unit tests without fake-indexeddb)
const memoryKv = new Map<string, unknown>();
let idbStore: UseStore | null = null;
let idbChecked = false;

function getIdbStore(): UseStore | null {
  if (typeof indexedDB === "undefined") {
    return null;
  }
  if (!idbChecked || !idbStore) {
    idbChecked = true;
    idbStore = createStore("walleteer-db", "kv");
  }
  return idbStore;
}

async function kvGet<T>(key: string): Promise<T | undefined> {
  const store = getIdbStore();
  if (!store) return memoryKv.get(key) as T | undefined;
  return get<T>(key, store);
}

async function kvGetMany<T>(keys: string[]): Promise<Array<T | undefined>> {
  if (keys.length === 0) return [];
  const store = getIdbStore();
  if (!store) return keys.map((k) => memoryKv.get(k) as T | undefined);
  return getMany<T>(keys, store);
}

async function kvSetMany(entries: Array<[string, unknown]>): Promise<void> {
  if (entries.length === 0) return;
  const store = getIdbStore();
  if (!store) {
    for (const [k, v] of entries) {
      memoryKv.set(k, v);
    }
    return;
  }
  await setMany(entries, store);
}

async function kvDelMany(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const store = getIdbStore();
  if (!store) {
    for (const k of keys) memoryKv.delete(k);
    return;
  }
  await delMany(keys, store);
}

export async function rawKvGet<T>(key: string): Promise<T | undefined> {
  return kvGet<T>(key);
}

export async function rawKvSet(key: string, value: unknown): Promise<void> {
  const store = getIdbStore();
  if (!store) {
    memoryKv.set(key, value);
    return;
  }
  await set(key, value, store);
}

export async function rawKvDel(key: string): Promise<void> {
  const store = getIdbStore();
  if (!store) {
    memoryKv.delete(key);
    return;
  }
  await del(key, store);
}

export async function rawKvKeysByPrefix(prefix: string): Promise<string[]> {
  const store = getIdbStore();
  if (!store) {
    return Array.from(memoryKv.keys()).filter((k) => k.startsWith(prefix));
  }
  const all = await idbKeys(store);
  return all.filter((k): k is string => typeof k === "string" && k.startsWith(prefix));
}

export async function rawKvDelMany(keys: string[]): Promise<void> {
  return kvDelMany(keys);
}

interface StoreHandle {
  flush: () => Promise<void>;
  forceRewrite: () => Promise<void>;
}

const activeHandles = new Set<StoreHandle>();
let lifecycleRegistered = false;
const permanentResetCallbacks: Array<() => void> = [];
let resetCallbacks: Array<() => void> = [];

export function registerResetCallback(cb: () => void): void {
  permanentResetCallbacks.push(cb);
}

export async function flushAllStorage(): Promise<void> {
  const flushes = Array.from(activeHandles, (h) => h.flush());
  await Promise.all(flushes);
}

export async function forceRewriteAllStores(): Promise<void> {
  const tasks = Array.from(activeHandles, (h) => h.forceRewrite());
  await Promise.all(tasks);
}

function registerLifecycleFlush() {
  if (lifecycleRegistered || typeof window === "undefined") return;
  lifecycleRegistered = true;

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        void flushAllStorage();
      }
    });
  }

  window.addEventListener("pagehide", () => {
    void flushAllStorage();
  });

  if (Capacitor.isNativePlatform()) {
    CapApp.addListener("pause", () => {
      void flushAllStorage();
    }).catch(() => {});
  }
}

export function __resetSplitStorageForTests(): void {
  for (const cb of resetCallbacks) cb();
  for (const cb of permanentResetCallbacks) cb();
  resetCallbacks = [];
  memoryKv.clear();
  idbStore = null;
  idbChecked = false;
}

function metaKey(name: string): string {
  return `${name}::meta`;
}

function fieldKey(name: string, field: string): string {
  return `${name}::${field}`;
}

export interface SplitStorageOptions {
  codec?: StorageCodec;
  debounceMs?: number;
}

export function createSplitPersistStorage<S>(opts: SplitStorageOptions = {}): PersistStorage<S> {
  const codec = opts.codec ?? identityCodec;
  const debounceMs = opts.debounceMs ?? 400;

  registerLifecycleFlush();

  interface Slot {
    lastWrittenRefs: Map<string, unknown>;
    lastVersion: number | null;
    lastKeys: string[];
    pendingValue: StorageValue<S> | null;
    lastKnownValue: StorageValue<S> | null;
    timer: ReturnType<typeof setTimeout> | null;
    inFlight: Promise<void> | null;
  }

  const slots = new Map<string, Slot>();

  function getSlot(name: string): Slot {
    let slot = slots.get(name);
    if (!slot) {
      slot = {
        lastWrittenRefs: new Map(),
        lastVersion: null,
        lastKeys: [],
        pendingValue: null,
        lastKnownValue: null,
        timer: null,
        inFlight: null,
      };
      slots.set(name, slot);
    }
    return slot;
  }

  async function flushStore(name: string): Promise<void> {
    const slot = getSlot(name);
    if (slot.timer) {
      clearTimeout(slot.timer);
      slot.timer = null;
    }

    // Chain onto any in-flight flush so writes remain ordered
    if (slot.inFlight) {
      await slot.inFlight;
    }

    const value = slot.pendingValue;
    if (!value) return;
    slot.pendingValue = null;

    const doFlush = async () => {
      const stateObj = (value.state ?? {}) as Record<string, unknown>;
      const version = value.version ?? 0;

      const nextKeys: string[] = [];
      const entries: Array<[string, unknown]> = [];
      const nextRefs = new Map<string, unknown>();

      for (const key of Object.keys(stateObj)) {
        const val = stateObj[key];
        if (typeof val === "function") continue;
        nextKeys.push(key);
        nextRefs.set(key, val);
        const hadKey = slot.lastWrittenRefs.has(key);
        const prevRef = slot.lastWrittenRefs.get(key);
        if (!hadKey || !Object.is(prevRef, val)) {
          const encoded = await codec.encode(val);
          entries.push([fieldKey(name, key), encoded]);
        }
      }

      const prevKeySet = new Set(slot.lastKeys);
      const nextKeySet = new Set(nextKeys);
      const removedKeys: string[] = [];
      for (const oldKey of prevKeySet) {
        if (!nextKeySet.has(oldKey)) {
          removedKeys.push(fieldKey(name, oldKey));
        }
      }

      const keysChanged =
        slot.lastVersion === null ||
        slot.lastVersion !== version ||
        slot.lastKeys.length !== nextKeys.length ||
        slot.lastKeys.some((k, idx) => k !== nextKeys[idx]);

      if (keysChanged || entries.length > 0 || removedKeys.length > 0) {
        if (keysChanged) {
          const meta: MetaRecord = { version, keys: nextKeys };
          entries.push([metaKey(name), meta]);
        }
        if (entries.length > 0) {
          await kvSetMany(entries);
        }
        if (removedKeys.length > 0) {
          await kvDelMany(removedKeys);
        }
        slot.lastWrittenRefs = nextRefs;
        slot.lastVersion = version;
        slot.lastKeys = nextKeys;
      }
    };

    const p = doFlush();
    slot.inFlight = p;
    try {
      await p;
    } finally {
      if (slot.inFlight === p) {
        slot.inFlight = null;
      }
    }
  }

  const handle: StoreHandle = {
    flush: async () => {
      const names = Array.from(slots.keys());
      await Promise.all(names.map((n) => flushStore(n)));
    },
    forceRewrite: async () => {
      const names = Array.from(slots.keys());
      await Promise.all(
        names.map(async (n) => {
          const slot = getSlot(n);
          if (!slot.pendingValue && slot.lastKnownValue) {
            slot.pendingValue = slot.lastKnownValue;
          }
          slot.lastWrittenRefs.clear();
          slot.lastVersion = null;
          await flushStore(n);
        }),
      );
    },
  };
  activeHandles.add(handle);
  resetCallbacks.push(() => {
    for (const slot of slots.values()) {
      if (slot.timer) clearTimeout(slot.timer);
      slot.pendingValue = null;
      slot.lastKnownValue = null;
      slot.lastWrittenRefs.clear();
      slot.lastVersion = null;
      slot.lastKeys = [];
    }
  });

  return {
    getItem: async (name: string): Promise<StorageValue<S> | null> => {
      const slot = getSlot(name);
      if (slot.pendingValue) {
        return slot.pendingValue;
      }

      try {
        const meta = await kvGet<MetaRecord>(metaKey(name));
        if (meta && Array.isArray(meta.keys)) {
          const fullKeys = meta.keys.map((k) => fieldKey(name, k));
          const rawValues = await kvGetMany<unknown>(fullKeys);
          const state: Record<string, unknown> = {};
          const refs = new Map<string, unknown>();

          for (let i = 0; i < meta.keys.length; i++) {
            const k = meta.keys[i];
            const decoded = await codec.decode(rawValues[i]);
            state[k] = decoded;
            refs.set(k, decoded);
          }

          slot.lastWrittenRefs = refs;
          slot.lastVersion = meta.version ?? 0;
          slot.lastKeys = [...meta.keys];

          const loaded: StorageValue<S> = {
            state: state as S,
            version: meta.version ?? 0,
          };
          slot.lastKnownValue = loaded;
          return loaded;
        }
      } catch (err) {
        console.warn("[SplitStorage] IDB read failed, trying legacy fallback:", err);
      }

      // Legacy migration from safeStorage (Preferences / localStorage JSON).
      // Keep the legacy copy intact in Phase 1; Phase 4 deletes plaintext after encryption is active.
      try {
        const legacyRaw = await safeStorage.getItem(name);
        if (!legacyRaw) return null;
        const parsed = JSON.parse(legacyRaw) as StorageValue<S>;
        if (!parsed || typeof parsed !== "object" || !("state" in parsed)) {
          return null;
        }
        slot.pendingValue = parsed;
        await flushStore(name);
        return parsed;
      } catch (err) {
        console.warn("[SplitStorage] Legacy migration failed:", err);
        return null;
      }
    },

    setItem: (name: string, value: StorageValue<S>): void => {
      const slot = getSlot(name);
      slot.pendingValue = value;
      slot.lastKnownValue = value;
      if (slot.timer) {
        clearTimeout(slot.timer);
      }
      slot.timer = setTimeout(() => {
        slot.timer = null;
        void flushStore(name);
      }, debounceMs);
    },

    removeItem: async (name: string): Promise<void> => {
      const slot = getSlot(name);
      if (slot.timer) {
        clearTimeout(slot.timer);
        slot.timer = null;
      }
      slot.pendingValue = null;
      slot.lastWrittenRefs.clear();
      slot.lastVersion = null;

      const meta = await kvGet<MetaRecord>(metaKey(name)).catch(() => undefined);
      const keysToDelete = [metaKey(name)];
      const known = new Set<string>(slot.lastKeys);
      if (meta && Array.isArray(meta.keys)) {
        for (const k of meta.keys) known.add(k);
      }
      for (const k of known) keysToDelete.push(fieldKey(name, k));
      slot.lastKeys = [];

      await kvDelMany(keysToDelete);
    },
  };
}
