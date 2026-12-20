import type { StorageCodec } from "../storage/splitStorage";
import { base64ToBytes, bytesToBase64, getKey, toCryptoBytes } from "./keyring";

export interface EncryptedEnvelope {
  __enc: 1;
  iv: string;
  ct: string;
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return v.__enc === 1 && typeof v.iv === "string" && typeof v.ct === "string";
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export const encryptedCodec: StorageCodec = {
  encode: async (value: unknown): Promise<EncryptedEnvelope> => {
    const key = await getKey();
    const iv = toCryptoBytes(new Uint8Array(new ArrayBuffer(12)));
    globalThis.crypto.getRandomValues(iv);
    const json = JSON.stringify(value === undefined ? null : value);
    const plaintext = toCryptoBytes(textEncoder.encode(json));
    const ctBuf = await globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
    return {
      __enc: 1,
      iv: bytesToBase64(iv),
      ct: bytesToBase64(new Uint8Array(ctBuf)),
    };
  },

  decode: async (stored: unknown): Promise<unknown> => {
    if (!isEncryptedEnvelope(stored)) {
      // Transparent plaintext passthrough for pre-Phase-4 records
      return stored;
    }
    const key = await getKey();
    const iv = toCryptoBytes(base64ToBytes(stored.iv));
    const ct = toCryptoBytes(base64ToBytes(stored.ct));
    const ptBuf = await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    return JSON.parse(textDecoder.decode(ptBuf));
  },
};
