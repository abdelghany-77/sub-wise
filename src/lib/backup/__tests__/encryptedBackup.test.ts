import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  createEncryptedBackup,
  decryptAndValidateBackup,
  isEncryptedBackupFile,
} from "../encryptedBackup";

const SAMPLE_BACKUP = {
  exportedAt: "2026-12-20T00:00:00.000Z",
  version: "5.0",
  accounts: [
    {
      id: "acc-1",
      name: "CIB Main",
      type: "bank",
      balance: 84250.75,
      currency: "EGP",
      color: "#3b82f6",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
  transactions: [
    {
      id: "tx-1",
      type: "expense",
      amount: 1999.5,
      category: "Utilities",
      note: "Secret Fiber Bill",
      date: "2026-12-10",
      accountId: "acc-1",
      createdAt: "2026-12-10T10:00:00.000Z",
    },
  ],
};

describe("encryptedBackup (.wbak)", () => {
  it("encrypts and decrypts a valid backup roundtrip without leaking plaintext", async () => {
    const wbak = await createEncryptedBackup(SAMPLE_BACKUP, "StrongPass#123");
    expect(isEncryptedBackupFile(wbak)).toBe(true);
    expect(wbak).not.toContain("84250");
    expect(wbak).not.toContain("1999.5");
    expect(wbak).not.toContain("Secret Fiber Bill");

    const res = await decryptAndValidateBackup(wbak, "StrongPass#123");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.payload.accounts[0].balance).toBe(84250.75);
      expect(res.payload.transactions[0].note).toBe("Secret Fiber Bill");
    }
  });

  it("rejects passwords shorter than 6 characters", async () => {
    await expect(createEncryptedBackup(SAMPLE_BACKUP, "12345")).rejects.toThrow(/at least 6/i);
  });

  it("rejects wrong passwords cleanly", async () => {
    const wbak = await createEncryptedBackup(SAMPLE_BACKUP, "CorrectHorse");
    const res = await decryptAndValidateBackup(wbak, "WrongPassword");
    expect(res.ok).toBe(false);
  });

  it("rejects tampered ciphertext via AES-GCM auth tag", async () => {
    const wbak = await createEncryptedBackup(SAMPLE_BACKUP, "TamperTest99");
    const parsed = JSON.parse(wbak) as { ct: string };
    const chars = parsed.ct.split("");
    chars[5] = chars[5] === "A" ? "B" : "A";
    parsed.ct = chars.join("");

    const res = await decryptAndValidateBackup(JSON.stringify(parsed), "TamperTest99");
    expect(res.ok).toBe(false);
  });

  it("rejects encrypted payloads with invalid backup schema", async () => {
    const wbak = await createEncryptedBackup({ invalid: true }, "ValidPass123");
    const res = await decryptAndValidateBackup(wbak, "ValidPass123");
    expect(res.ok).toBe(false);
  });
});
