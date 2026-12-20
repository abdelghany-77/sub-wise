import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, ImagePlus, Trash2, X } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { useStore } from "../../store/useStore";
import { useToastStore } from "../../store/useToastStore";
import {
  captureReceiptFromCamera,
  deleteEncryptedReceipt,
  loadEncryptedReceiptUrl,
  saveEncryptedReceipt,
} from "../../lib/receipts/receiptStorage";
import { useT } from "../../lib/i18n";
import type { Transaction } from "../../types";

interface TransactionReceiptSectionProps {
  tx: Transaction;
}

export function TransactionReceiptSection({ tx }: TransactionReceiptSectionProps) {
  const addToast = useToastStore((s) => s.addToast);
  const { tr } = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const setHasReceipt = (val: boolean) => {
    useStore.setState((s) => ({
      transactions: s.transactions.map((item) =>
        item.id === tx.id ? { ...item, hasReceipt: val || undefined } : item,
      ),
    }));
  };

  useEffect(() => {
    let active = true;
    let currentUrl: string | null = null;
    if (!tx.hasReceipt) {
      setUrl(null);
      return;
    }
    loadEncryptedReceiptUrl(tx.id)
      .then((u) => {
        if (!active) {
          if (u) URL.revokeObjectURL(u);
          return;
        }
        currentUrl = u;
        setUrl(u);
      })
      .catch(() => {
        if (active) setUrl(null);
      });
    return () => {
      active = false;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [tx.id, tx.hasReceipt]);

  const handleSaveSource = async (source: Blob | string) => {
    setBusy(true);
    try {
      await saveEncryptedReceipt(tx.id, source);
      setHasReceipt(true);
      const nextUrl = await loadEncryptedReceiptUrl(tx.id);
      setUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      addToast({
        type: "success",
        message: tr("Encrypted receipt attached.", "تم إرفاق صورة الإيصال مشفّرة."),
      });
    } catch {
      addToast({
        type: "error",
        message: tr("Could not save receipt image.", "تعذر حفظ صورة الإيصال."),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await handleSaveSource(file);
  };

  const handleCameraClick = async () => {
    const dataUrl = await captureReceiptFromCamera();
    if (dataUrl) {
      await handleSaveSource(dataUrl);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteEncryptedReceipt(tx.id);
      setHasReceipt(false);
      setUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setZoomOpen(false);
      addToast({
        type: "info",
        message: tr("Receipt removed.", "تم حذف الإيصال."),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl bg-ink/[0.04] border border-border p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink">
          {tr("Receipt Photo (Encrypted)", "صورة الإيصال (مشفّرة)")}
        </span>
        <div className="flex items-center gap-1.5">
          {Capacitor.isNativePlatform() && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCameraClick()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent/15 hover:bg-accent/25 text-accent text-[11px] font-semibold disabled:opacity-50"
            >
              <Camera size={12} />
              <span>{tr("Camera", "كاميرا")}</span>
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-bg border border-border hover:border-accent/50 text-ink text-[11px] font-semibold disabled:opacity-50"
          >
            <ImagePlus size={12} />
            <span>{url ? tr("Replace", "تغيير") : tr("Attach", "إرفاق")}</span>
          </button>
          {url && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDelete()}
              aria-label={tr("Delete receipt", "حذف الإيصال")}
              className="p-1.5 rounded-lg text-down hover:bg-down/10 disabled:opacity-50"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
        aria-label={tr("Upload receipt image", "رفع صورة الإيصال")}
      />

      {url ? (
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          className="w-full overflow-hidden rounded-xl border border-border bg-bg"
        >
          <img
            src={url}
            alt={tr("Encrypted transaction receipt", "إيصال المعاملة المشفّر")}
            className="w-full max-h-40 object-cover"
          />
        </button>
      ) : (
        <p className="text-[11px] text-muted">
          {tr(
            "Stored locally with AES-256 encryption and deleted automatically with this transaction.",
            "تُحفظ محلياً بتشفير AES-256 وتُحذف تلقائياً عند حذف المعاملة.",
          )}
        </p>
      )}

      {zoomOpen && url && (
        <div
          className="fixed inset-0 z-[260] bg-bg/95 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label={tr("Close preview", "إغلاق المعاينة")}
            className="absolute top-4 end-4 w-10 h-10 rounded-full bg-card border border-border text-ink flex items-center justify-center"
          >
            <X size={18} />
          </button>
          <img
            src={url}
            alt={tr("Receipt preview", "معاينة الإيصال")}
            className="max-w-full max-h-[85dvh] rounded-xl border border-border object-contain"
          />
        </div>
      )}
    </div>
  );
}
