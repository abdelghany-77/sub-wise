import { verifyBiometric } from "../biometricAuth";
import { rawKvDel, rawKvGet, rawKvSet, registerResetCallback } from "../storage/splitStorage";

const KEYRING_KEY = "walleteer-keyring";
const BIO_KEK_KEY = "walleteer-bio-kek";
const PBKDF2_ITERATIONS = 310_000;
const DEK_BYTES = 32;
const IV_BYTES = 12;
const SALT_BYTES = 16;

interface BioWrapRecord {
  credentialId: string;
  wrappedDekIvB64: string;
  wrappedDekB64: string;
}

type KeyringRecord =
  | {
      version: 1;
      mode: "device";
      deviceDekB64: string;
    }
  | {
      version: 1;
      mode: "pin";
      saltB64: string;
      iterations: number;
      wrappedDekIvB64: string;
      wrappedDekB64: string;
      bio?: BioWrapRecord;
    };

let activeKey: CryptoKey | null = null;
let activeRawDek: Uint8Array | null = null;
let activeMode: "uninitialized" | "device" | "pin" = "uninitialized";
let initPromise: Promise<void> | null = null;

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("WebCrypto SubtleCrypto is unavailable in this environment.");
  }
  return subtle;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const arr = new Uint8Array(new ArrayBuffer(length));
  globalThis.crypto.getRandomValues(arr);
  return arr;
}

function toArrayBuffer(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  // jsdom tests pass jsdom-realm Uint8Arrays to Node's SubtleCrypto, which rejects cross-realm ArrayBuffers.
  const NodeBuffer = (
    globalThis as { Buffer?: { from: (src: Uint8Array) => Uint8Array<ArrayBuffer> } }
  ).Buffer;
  if (NodeBuffer) {
    return NodeBuffer.from(bytes);
  }
  const out = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  out.set(bytes);
  return out;
}

export { toArrayBuffer as toCryptoBytes };

async function importAesKey(raw: Uint8Array): Promise<CryptoKey> {
  return getSubtle().importKey("raw", toArrayBuffer(raw), { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

async function derivePinKek(pin: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await getSubtle().importKey(
    "raw",
    toArrayBuffer(enc.encode(pin)),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return getSubtle().deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function wrapDek(dek: Uint8Array, kek: CryptoKey): Promise<{ ivB64: string; ctB64: string }> {
  const iv = toArrayBuffer(randomBytes(IV_BYTES));
  const ct = await getSubtle().encrypt({ name: "AES-GCM", iv }, kek, toArrayBuffer(dek));
  return {
    ivB64: bytesToBase64(iv),
    ctB64: bytesToBase64(new Uint8Array(ct)),
  };
}

async function unwrapDek(ivB64: string, ctB64: string, kek: CryptoKey): Promise<Uint8Array> {
  const iv = toArrayBuffer(base64ToBytes(ivB64));
  const ct = toArrayBuffer(base64ToBytes(ctB64));
  const pt = await getSubtle().decrypt({ name: "AES-GCM", iv }, kek, ct);
  return new Uint8Array(pt);
}

async function setActiveDek(rawDek: Uint8Array, mode: "device" | "pin"): Promise<void> {
  const copy = new Uint8Array(rawDek.byteLength);
  copy.set(rawDek);
  activeKey = await importAesKey(copy);
  activeRawDek = copy;
  activeMode = mode;
}

export function __resetKeyringForTests(): void {
  if (activeRawDek) activeRawDek.fill(0);
  activeKey = null;
  activeRawDek = null;
  activeMode = "uninitialized";
  initPromise = null;
}

registerResetCallback(__resetKeyringForTests);

export async function inspectKeyring(): Promise<{
  mode: "uninitialized" | "device" | "pin";
  unlocked: boolean;
  biometricCredentialId: string | null;
}> {
  const record = await rawKvGet<KeyringRecord>(KEYRING_KEY);
  if (!record) {
    return { mode: "uninitialized", unlocked: false, biometricCredentialId: null };
  }
  if (record.mode === "pin") {
    return {
      mode: "pin",
      unlocked: activeKey !== null && activeMode === "pin",
      biometricCredentialId: record.bio?.credentialId ?? null,
    };
  }
  return {
    mode: "device",
    unlocked: activeKey !== null,
    biometricCredentialId: null,
  };
}

export async function initDeviceKeyring(): Promise<void> {
  if (activeKey) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const existing = await rawKvGet<KeyringRecord>(KEYRING_KEY);
    if (!existing) {
      const dek = randomBytes(DEK_BYTES);
      const record: KeyringRecord = {
        version: 1,
        mode: "device",
        deviceDekB64: bytesToBase64(dek),
      };
      await rawKvSet(KEYRING_KEY, record);
      await setActiveDek(dek, "device");
      dek.fill(0);
      return;
    }

    if (existing.mode === "device") {
      const dek = base64ToBytes(existing.deviceDekB64);
      await setActiveDek(dek, "device");
      dek.fill(0);
      return;
    }

    activeMode = "pin";
  })().finally(() => {
    initPromise = null;
  });

  return initPromise;
}

export async function getKey(): Promise<CryptoKey> {
  if (activeKey) return activeKey;
  await initDeviceKeyring();
  if (activeKey) return activeKey;
  throw new Error("Keyring is locked");
}

export async function unlockWithPin(pin: string): Promise<boolean> {
  const record = await rawKvGet<KeyringRecord>(KEYRING_KEY);
  if (!record) return false;
  if (record.mode === "device") {
    const dek = base64ToBytes(record.deviceDekB64);
    await setActiveDek(dek, "device");
    dek.fill(0);
    return true;
  }

  try {
    const salt = base64ToBytes(record.saltB64);
    const kek = await derivePinKek(pin, salt, record.iterations || PBKDF2_ITERATIONS);
    const dek = await unwrapDek(record.wrappedDekIvB64, record.wrappedDekB64, kek);
    await setActiveDek(dek, "pin");
    dek.fill(0);
    return true;
  } catch {
    return false;
  }
}

export async function unlockWithBiometric(): Promise<boolean> {
  const record = await rawKvGet<KeyringRecord>(KEYRING_KEY);
  if (!record || record.mode !== "pin" || !record.bio) return false;

  const verified = await verifyBiometric(record.bio.credentialId);
  if (!verified) return false;

  const bioKekB64 = await rawKvGet<string>(BIO_KEK_KEY);
  if (!bioKekB64) return false;

  try {
    const bioKekBytes = base64ToBytes(bioKekB64);
    const bioKek = await importAesKey(bioKekBytes);
    bioKekBytes.fill(0);
    const dek = await unwrapDek(record.bio.wrappedDekIvB64, record.bio.wrappedDekB64, bioKek);
    await setActiveDek(dek, "pin");
    dek.fill(0);
    return true;
  } catch {
    return false;
  }
}

export function lockKeyring(): void {
  if (activeMode === "pin") {
    if (activeRawDek) activeRawDek.fill(0);
    activeKey = null;
    activeRawDek = null;
  }
}

export async function setPin(pin: string): Promise<void> {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error("PIN must be exactly 4 digits");
  }

  if (!activeRawDek) {
    await initDeviceKeyring();
  }
  if (!activeRawDek) {
    throw new Error("Keyring must be unlocked before setting PIN");
  }

  const existing = await rawKvGet<KeyringRecord>(KEYRING_KEY);
  const salt = randomBytes(SALT_BYTES);
  const kek = await derivePinKek(pin, salt, PBKDF2_ITERATIONS);
  const wrapped = await wrapDek(activeRawDek, kek);

  const nextRecord: KeyringRecord = {
    version: 1,
    mode: "pin",
    saltB64: bytesToBase64(salt),
    iterations: PBKDF2_ITERATIONS,
    wrappedDekIvB64: wrapped.ivB64,
    wrappedDekB64: wrapped.ctB64,
    ...(existing?.mode === "pin" && existing.bio ? { bio: existing.bio } : {}),
  };

  await rawKvSet(KEYRING_KEY, nextRecord);
  activeMode = "pin";
}

export async function removePin(): Promise<void> {
  if (!activeRawDek) {
    throw new Error("Keyring must be unlocked before removing PIN");
  }

  const record: KeyringRecord = {
    version: 1,
    mode: "device",
    deviceDekB64: bytesToBase64(activeRawDek),
  };

  await rawKvSet(KEYRING_KEY, record);
  await rawKvDel(BIO_KEK_KEY);
  activeMode = "device";
}

export async function enableBiometricKey(credentialId: string): Promise<void> {
  const record = await rawKvGet<KeyringRecord>(KEYRING_KEY);
  if (!record || record.mode !== "pin" || !activeRawDek) {
    throw new Error("Unlock keyring with PIN before enabling biometric unlock");
  }

  const bioKekBytes = randomBytes(DEK_BYTES);
  const bioKek = await importAesKey(bioKekBytes);
  const wrapped = await wrapDek(activeRawDek, bioKek);

  await rawKvSet(BIO_KEK_KEY, bytesToBase64(bioKekBytes));
  bioKekBytes.fill(0);

  await rawKvSet(KEYRING_KEY, {
    ...record,
    bio: {
      credentialId,
      wrappedDekIvB64: wrapped.ivB64,
      wrappedDekB64: wrapped.ctB64,
    },
  });
}

export async function disableBiometricKey(): Promise<void> {
  await rawKvDel(BIO_KEK_KEY);
  const record = await rawKvGet<KeyringRecord>(KEYRING_KEY);
  if (record && record.mode === "pin" && record.bio) {
    const rest = { ...record };
    delete rest.bio;
    await rawKvSet(KEYRING_KEY, rest);
  }
}

export async function encryptBytesWithActiveKey(
  plainBytes: Uint8Array,
): Promise<{ __encBytes: 1; iv: string; ct: string }> {
  const key = await getKey();
  const iv = toArrayBuffer(randomBytes(IV_BYTES));
  const ct = await getSubtle().encrypt({ name: "AES-GCM", iv }, key, toArrayBuffer(plainBytes));
  return {
    __encBytes: 1,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ct)),
  };
}

export async function decryptBytesWithActiveKey(envelope: {
  iv: string;
  ct: string;
}): Promise<Uint8Array<ArrayBuffer>> {
  const key = await getKey();
  const iv = toArrayBuffer(base64ToBytes(envelope.iv));
  const ct = toArrayBuffer(base64ToBytes(envelope.ct));
  const pt = await getSubtle().decrypt({ name: "AES-GCM", iv }, key, ct);
  return new Uint8Array(pt);
}
