import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  __resetSplitStorageForTests,
  createSplitPersistStorage,
  flushAllStorage,
  rawKvDelMany,
  rawKvGet,
  rawKvKeysByPrefix,
  rawKvSet,
} from "../../storage/splitStorage";
import { encryptedCodec, isEncryptedEnvelope } from "../encryptedCodec";
import {
  getKey,
  initDeviceKeyring,
  inspectKeyring,
  lockKeyring,
  removePin,
  setPin,
  unlockWithPin,
} from "../keyring";

const lsMap = new Map<string, string>();
if (typeof globalThis.localStorage === "undefined") {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => lsMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        lsMap.set(k, v);
      },
      removeItem: (k: string) => {
        lsMap.delete(k);
      },
      clear: () => {
        lsMap.clear();
      },
      key: (i: number) => Array.from(lsMap.keys())[i] ?? null,
      get length() {
        return lsMap.size;
      },
    },
  });
}

describe("At-rest WebCrypto encryption & keyring", () => {
  beforeEach(async () => {
    const existingKeys = await rawKvKeysByPrefix("");
    if (existingKeys.length > 0) {
      await rawKvDelMany(existingKeys);
    }
    __resetSplitStorageForTests();
    localStorage.clear();
  });

  it("encrypts and decrypts structured payloads via encryptedCodec", async () => {
    await initDeviceKeyring();
    const sample = { balance: 98765.43, note: "Secret Salary", nested: [1, 2, 3] };
    const encoded = await encryptedCodec.encode(sample);
    expect(isEncryptedEnvelope(encoded)).toBe(true);
    expect(JSON.stringify(encoded)).not.toContain("98765");
    expect(JSON.stringify(encoded)).not.toContain("Secret Salary");

    const decoded = await encryptedCodec.decode(encoded);
    expect(decoded).toEqual(sample);
  });

  it("passes through legacy plaintext IDB values cleanly", async () => {
    const legacy = { accounts: [{ id: "a1", balance: 1200 }] };
    expect(await encryptedCodec.decode(legacy)).toEqual(legacy);
  });

  it("writes ciphertext to raw IDB so financial numbers are never plaintext", async () => {
    const storage = createSplitPersistStorage({ codec: encryptedCodec, debounceMs: 5 });
    storage.setItem("walleteer-test-store", {
      version: 5,
      state: {
        accounts: [{ id: "acc-1", name: "CIB", balance: 98765.43 }],
        transactions: [{ id: "tx-1", amount: 4321, note: "Hidden rent" }],
      },
    });
    await flushAllStorage();

    const rawAccounts = await rawKvGet("walleteer-test-store::accounts");
    const rawTxs = await rawKvGet("walleteer-test-store::transactions");

    expect(isEncryptedEnvelope(rawAccounts)).toBe(true);
    expect(isEncryptedEnvelope(rawTxs)).toBe(true);
    expect(JSON.stringify(rawAccounts)).not.toContain("98765");
    expect(JSON.stringify(rawTxs)).not.toContain("4321");
    expect(JSON.stringify(rawTxs)).not.toContain("Hidden rent");
  });

  it("supports setPin, rejects wrong PIN when locked, and unlocks with right PIN", async () => {
    await initDeviceKeyring();
    const secret = await encryptedCodec.encode({ cash: 55555 });
    await setPin("2580");

    let info = await inspectKeyring();
    expect(info.mode).toBe("pin");
    expect(info.unlocked).toBe(true);

    lockKeyring();
    info = await inspectKeyring();
    expect(info.unlocked).toBe(false);

    await expect(getKey()).rejects.toThrow(/locked/i);
    expect(await unlockWithPin("0000")).toBe(false);
    await expect(getKey()).rejects.toThrow(/locked/i);

    expect(await unlockWithPin("2580")).toBe(true);
    expect(await encryptedCodec.decode(secret)).toEqual({ cash: 55555 });
  });

  it("keeps data readable after removePin returns keyring to device mode", async () => {
    await initDeviceKeyring();
    const secret = await encryptedCodec.encode({ vault: 77777 });
    await setPin("1357");
    await removePin();

    const info = await inspectKeyring();
    expect(info.mode).toBe("device");
    expect(await encryptedCodec.decode(secret)).toEqual({ vault: 77777 });

    // Confirm raw keyring does not carry old pin wrap fields
    const raw = await rawKvGet<Record<string, unknown>>("walleteer-keyring");
    expect(raw?.mode).toBe("device");
    expect(raw?.wrappedDekB64).toBeUndefined();
  });

  it("migrates legacy localStorage JSON into encrypted IDB entries", async () => {
    localStorage.setItem(
      "walleteer-wealth-data",
      JSON.stringify({
        version: 5,
        state: { accounts: [{ id: "leg-1", name: "Old Cash", balance: 12345 }] },
      }),
    );
    const storage = createSplitPersistStorage({ codec: encryptedCodec, debounceMs: 5 });
    const loaded = await storage.getItem("walleteer-wealth-data");
    expect(loaded?.state).toEqual({
      accounts: [{ id: "leg-1", name: "Old Cash", balance: 12345 }],
    });

    const rawIdb = await rawKvGet("walleteer-wealth-data::accounts");
    expect(isEncryptedEnvelope(rawIdb)).toBe(true);
    expect(JSON.stringify(rawIdb)).not.toContain("12345");

    // Ensure keyring entry itself is stored
    const kr = await rawKvGet("walleteer-keyring");
    expect(kr).toBeDefined();
    await rawKvSet("sanity", 1);
    expect(await rawKvGet("sanity")).toBe(1);
  });
});
