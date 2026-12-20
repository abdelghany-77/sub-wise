import { Capacitor } from "@capacitor/core";
import { decryptBytesWithActiveKey, encryptBytesWithActiveKey } from "../crypto/keyring";
import { rawKvDel, rawKvGet, rawKvSet } from "../storage/splitStorage";

export const RECEIPT_KEY_PREFIX = "receipt::";

export function receiptKey(txId: string): string {
  return `${RECEIPT_KEY_PREFIX}${txId}`;
}

interface EncryptedReceiptRecord {
  __encBytes: 1;
  mime: string;
  iv: string;
  ct: string;
}

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mime: string } {
  const [header, b64] = dataUrl.split(",");
  const mimeMatch = header?.match(/data:([^;]+)/);
  const mime = mimeMatch?.[1] || "image/jpeg";
  const bin = atob(b64 || "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return { bytes, mime };
}

export async function compressImageToBytes(
  source: Blob | Uint8Array | string,
  maxDim = 1280,
  quality = 0.7,
): Promise<{ bytes: Uint8Array; mime: string }> {
  if (source instanceof Uint8Array) {
    return { bytes: source, mime: "image/jpeg" };
  }

  let objectUrl: string | null = null;
  try {
    const canUseCanvas =
      typeof document !== "undefined" &&
      typeof Image !== "undefined" &&
      typeof URL !== "undefined" &&
      typeof URL.createObjectURL === "function";

    if (!canUseCanvas) {
      if (typeof source === "string") return dataUrlToBytes(source);
      return {
        bytes: new Uint8Array(await source.arrayBuffer()),
        mime: source.type || "image/jpeg",
      };
    }

    const srcUrl = typeof source === "string" ? source : (objectUrl = URL.createObjectURL(source));

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image decode failed"));
      el.src = srcUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (typeof source === "string") return dataUrlToBytes(source);
      return {
        bytes: new Uint8Array(await source.arrayBuffer()),
        mime: source.type || "image/jpeg",
      };
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality),
    );
    if (!blob) {
      if (typeof source === "string") return dataUrlToBytes(source);
      return {
        bytes: new Uint8Array(await source.arrayBuffer()),
        mime: source.type || "image/jpeg",
      };
    }

    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      mime: "image/jpeg",
    };
  } catch {
    if (typeof source === "string") return dataUrlToBytes(source);
    return { bytes: new Uint8Array(await source.arrayBuffer()), mime: source.type || "image/jpeg" };
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export async function saveEncryptedReceipt(
  txId: string,
  source: Blob | Uint8Array | string,
): Promise<void> {
  const { bytes, mime } = await compressImageToBytes(source);
  const enc = await encryptBytesWithActiveKey(bytes);
  const record: EncryptedReceiptRecord = {
    ...enc,
    mime,
  };
  await rawKvSet(receiptKey(txId), record);
}

export async function loadEncryptedReceiptBytes(
  txId: string,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; mime: string } | null> {
  const record = await rawKvGet<EncryptedReceiptRecord>(receiptKey(txId));
  if (!record || record.__encBytes !== 1) return null;
  const bytes = await decryptBytesWithActiveKey(record);
  return { bytes, mime: record.mime || "image/jpeg" };
}

export async function loadEncryptedReceiptUrl(txId: string): Promise<string | null> {
  const loaded = await loadEncryptedReceiptBytes(txId);
  if (!loaded) return null;
  const blob = new Blob([loaded.bytes], { type: loaded.mime });
  return URL.createObjectURL(blob);
}

export async function deleteEncryptedReceipt(txId: string): Promise<void> {
  await rawKvDel(receiptKey(txId));
}

export async function captureReceiptFromCamera(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const { Camera, CameraResultType, CameraSource } = await import("@capacitor/camera");
    const photo = await Camera.getPhoto({
      quality: 80,
      width: 1280,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Prompt,
    });
    return photo.dataUrl ?? null;
  } catch {
    return null;
  }
}
