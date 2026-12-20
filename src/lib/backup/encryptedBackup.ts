import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import {
  base64ToBytes,
  bytesToBase64,
  decryptBytesWithActiveKey,
  encryptBytesWithActiveKey,
  toCryptoBytes,
} from "../crypto/keyring";
import { rawKvDel, rawKvGet, rawKvSet } from "../storage/splitStorage";
import { validateBackupPayload, type ImportPayload } from "../importValidation";
import type { AutoBackupSettings } from "../../store/types";

const BACKUP_FORMAT = "walleteer-encrypted-backup";
const BACKUP_VERSION = 1;
const PBKDF2_ITERATIONS = 310_000;
const AUTO_BACKUP_PASS_KEY = "walleteer-autobackup-pass";
const AUTO_BACKUP_DIR = "Walleteer";

export interface EncryptedBackupEnvelope {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  kdf: {
    alg: "PBKDF2-SHA256";
    iterations: number;
    salt: string;
  };
  cipher: {
    alg: "AES-GCM-256";
    iv: string;
  };
  ct: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("WebCrypto is unavailable in this environment.");
  }
  return subtle;
}

function randomCryptoBytes(length: number): Uint8Array<ArrayBuffer> {
  const arr = toCryptoBytes(new Uint8Array(new ArrayBuffer(length)));
  globalThis.crypto.getRandomValues(arr);
  return arr;
}

async function deriveBackupKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const baseKey = await getSubtle().importKey(
    "raw",
    toCryptoBytes(enc.encode(password)),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return getSubtle().deriveKey(
    {
      name: "PBKDF2",
      salt: toCryptoBytes(salt),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function isEncryptedBackupFile(text: string): boolean {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    return (
      typeof parsed === "object" &&
      parsed !== null &&
      parsed.format === BACKUP_FORMAT &&
      typeof parsed.ct === "string" &&
      typeof parsed.kdf === "object" &&
      typeof parsed.cipher === "object"
    );
  } catch {
    return false;
  }
}

export async function createEncryptedBackup(payload: object, password: string): Promise<string> {
  if (typeof password !== "string" || password.length < 6) {
    throw new Error("Backup password must be at least 6 characters.");
  }

  const salt = randomCryptoBytes(16);
  const iv = randomCryptoBytes(12);
  const key = await deriveBackupKey(password, salt, PBKDF2_ITERATIONS);
  const plaintext = toCryptoBytes(enc.encode(JSON.stringify(payload)));
  const ctBuf = await getSubtle().encrypt({ name: "AES-GCM", iv }, key, plaintext);

  const envelope: EncryptedBackupEnvelope = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    kdf: {
      alg: "PBKDF2-SHA256",
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToBase64(salt),
    },
    cipher: {
      alg: "AES-GCM-256",
      iv: bytesToBase64(iv),
    },
    ct: bytesToBase64(new Uint8Array(ctBuf)),
  };

  return JSON.stringify(envelope, null, 2);
}

export async function decryptAndValidateBackup(
  fileText: string,
  password: string,
): Promise<{ ok: true; payload: ImportPayload } | { ok: false; error: string }> {
  let raw: unknown;
  try {
    raw = JSON.parse(fileText);
  } catch {
    return { ok: false, error: "File is not valid JSON." };
  }

  if (!isEncryptedBackupFile(fileText)) {
    return validateBackupPayload(raw);
  }

  const env = raw as EncryptedBackupEnvelope;
  try {
    const salt = base64ToBytes(env.kdf.salt);
    const iv = toCryptoBytes(base64ToBytes(env.cipher.iv));
    const ct = toCryptoBytes(base64ToBytes(env.ct));
    const iterations =
      typeof env.kdf.iterations === "number" && env.kdf.iterations > 0
        ? env.kdf.iterations
        : PBKDF2_ITERATIONS;

    const key = await deriveBackupKey(password, salt, iterations);
    const ptBuf = await getSubtle().decrypt({ name: "AES-GCM", iv }, key, ct);
    const parsedInner: unknown = JSON.parse(dec.decode(ptBuf));
    return validateBackupPayload(parsedInner);
  } catch {
    return {
      ok: false,
      error: "Incorrect password or corrupted backup file.",
    };
  }
}

export async function saveAutoBackupPassphrase(password: string): Promise<void> {
  if (password.length < 6) {
    throw new Error("Backup password must be at least 6 characters.");
  }
  const encrypted = await encryptBytesWithActiveKey(enc.encode(password));
  await rawKvSet(AUTO_BACKUP_PASS_KEY, encrypted);
}

export async function clearAutoBackupPassphrase(): Promise<void> {
  await rawKvDel(AUTO_BACKUP_PASS_KEY);
}

export async function hasAutoBackupPassphrase(): Promise<boolean> {
  const val = await rawKvGet<{ __encBytes?: number }>(AUTO_BACKUP_PASS_KEY);
  return Boolean(val && val.__encBytes === 1);
}

function formatBackupStamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

export async function runNativeAutoBackupIfDue(
  buildPayload: () => object,
  pref: AutoBackupSettings | undefined,
  onRecorded: (iso: string) => void,
): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || !pref?.enabled) return false;

  const now = Date.now();
  const intervalMs = pref.frequency === "daily" ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  if (pref.lastRunAt) {
    const last = new Date(pref.lastRunAt).getTime();
    if (Number.isFinite(last) && now - last < intervalMs) {
      return false;
    }
  }

  const wrapped = await rawKvGet<{ __encBytes: 1; iv: string; ct: string }>(AUTO_BACKUP_PASS_KEY);
  if (!wrapped || wrapped.__encBytes !== 1) return false;

  try {
    const passBytes = await decryptBytesWithActiveKey(wrapped);
    const password = dec.decode(passBytes);
    const encryptedText = await createEncryptedBackup(buildPayload(), password);
    const filename = `walleteer-${formatBackupStamp(new Date(now))}.wbak`;
    const filePath = `${AUTO_BACKUP_DIR}/${filename}`;

    await Filesystem.writeFile({
      path: filePath,
      data: encryptedText,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });

    // Prune older auto-backup files beyond keepLast
    const keepLast = Math.max(1, pref.keepLast || 5);
    const listing = await Filesystem.readdir({
      path: AUTO_BACKUP_DIR,
      directory: Directory.Documents,
    });
    const backupFiles = listing.files
      .map((f) => (typeof f === "string" ? f : f.name))
      .filter((name) => name.startsWith("walleteer-") && name.endsWith(".wbak"))
      .sort()
      .reverse();

    const toRemove = backupFiles.slice(keepLast);
    for (const oldName of toRemove) {
      await Filesystem.deleteFile({
        path: `${AUTO_BACKUP_DIR}/${oldName}`,
        directory: Directory.Documents,
      }).catch(() => {});
    }

    onRecorded(new Date(now).toISOString());
    return true;
  } catch (err) {
    console.warn("[AutoBackup] Native backup failed:", err);
    return false;
  }
}
