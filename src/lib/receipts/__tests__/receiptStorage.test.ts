import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  __resetSplitStorageForTests,
  rawKvDelMany,
  rawKvGet,
  rawKvKeysByPrefix,
} from "../../storage/splitStorage";
import { initDeviceKeyring } from "../../crypto/keyring";
import {
  deleteEncryptedReceipt,
  loadEncryptedReceiptBytes,
  receiptKey,
  saveEncryptedReceipt,
} from "../receiptStorage";

describe("encrypted receipt storage", () => {
  beforeEach(async () => {
    const keys = await rawKvKeysByPrefix("");
    if (keys.length > 0) await rawKvDelMany(keys);
    __resetSplitStorageForTests();
    await initDeviceKeyring();
  });

  it("encrypts receipt bytes in IDB, roundtrips cleanly, and deletes by txId", async () => {
    const sampleBytes = new TextEncoder().encode("FAKE_JPEG_RECEIPT_SECRET_4200");
    await saveEncryptedReceipt("tx-99", sampleBytes);

    const rawRecord = await rawKvGet<Record<string, unknown>>(receiptKey("tx-99"));
    expect(rawRecord?.__encBytes).toBe(1);
    expect(JSON.stringify(rawRecord)).not.toContain("FAKE_JPEG_RECEIPT_SECRET");
    expect(JSON.stringify(rawRecord)).not.toContain("4200");

    const loaded = await loadEncryptedReceiptBytes("tx-99");
    expect(loaded).not.toBeNull();
    expect(new TextDecoder().decode(loaded!.bytes)).toBe("FAKE_JPEG_RECEIPT_SECRET_4200");

    await deleteEncryptedReceipt("tx-99");
    expect(await loadEncryptedReceiptBytes("tx-99")).toBeNull();
    expect(await rawKvGet(receiptKey("tx-99"))).toBeUndefined();
  });
});
