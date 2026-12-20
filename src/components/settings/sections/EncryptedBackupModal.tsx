import { useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { Modal } from "../../ui/Modal";
import { Button } from "../../ui/Button";
import { useT } from "../../../lib/i18n";

export type EncryptedModalMode = "export" | "import" | "autobackup";

interface EncryptedBackupModalProps {
  mode: EncryptedModalMode | null;
  busy?: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (password: string) => void | Promise<void>;
}

export function EncryptedBackupModal({
  mode,
  busy = false,
  error = "",
  onClose,
  onSubmit,
}: EncryptedBackupModalProps) {
  const { t, tr } = useT();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState("");

  if (!mode) return null;

  const needsConfirm = mode === "export" || mode === "autobackup";

  const title =
    mode === "export"
      ? tr("Encrypt Backup (.wbak)", "تشفير النسخة الاحتياطية (.wbak)")
      : mode === "autobackup"
        ? tr("Auto-Backup Password", "كلمة مرور النسخ التلقائي")
        : tr("Unlock Encrypted Backup", "فك تشفير النسخة الاحتياطية");

  const handleClose = () => {
    setPassword("");
    setConfirm("");
    setLocalError("");
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError("");
    if (password.length < (needsConfirm ? 6 : 1)) {
      setLocalError(
        needsConfirm
          ? tr("Password must be at least 6 characters.", "كلمة المرور 6 أحرف على الأقل.")
          : tr("Enter the backup password.", "أدخل كلمة مرور النسخة الاحتياطية."),
      );
      return;
    }
    if (needsConfirm && password !== confirm) {
      setLocalError(tr("Passwords do not match.", "كلمتا المرور غير متطابقتين."));
      return;
    }
    await onSubmit(password);
    setPassword("");
    setConfirm("");
  };

  const shownError = localError || error;

  return (
    <Modal isOpen={Boolean(mode)} onClose={handleClose} title={title} size="sm">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="flex items-start gap-2.5 text-xs text-muted">
          <Lock size={15} className="text-accent flex-shrink-0 mt-0.5" />
          <p>
            {mode === "import"
              ? tr(
                  "Enter the password used when this encrypted .wbak file was created.",
                  "أدخل كلمة المرور التي استُخدمت عند إنشاء ملف .wbak المشفّر.",
                )
              : tr(
                  "Your backup is encrypted locally with AES-256-GCM. Save this password safely — it cannot be recovered.",
                  "تُشفَّر النسخة محلياً بخوارزمية AES-256-GCM. احتفظ بكلمة المرور في مكان آمن لأنه لا يمكن استرجاعها.",
                )}
          </p>
        </div>

        <div className="space-y-2.5">
          <input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setLocalError("");
            }}
            placeholder={tr("Backup password (min 6 chars)", "كلمة المرور (6 أحرف على الأقل)")}
            className="input-base text-sm"
            autoFocus
            disabled={busy}
          />
          {needsConfirm && (
            <input
              type="password"
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value);
                setLocalError("");
              }}
              placeholder={tr("Confirm password", "تأكيد كلمة المرور")}
              className="input-base text-sm"
              disabled={busy}
            />
          )}
        </div>

        {shownError && <p className="text-xs text-down">{shownError}</p>}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="ghost" size="sm" onClick={handleClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" size="sm" disabled={busy}>
            {busy
              ? tr("Working...", "جارٍ التنفيذ...")
              : mode === "import"
                ? tr("Decrypt & Preview", "فك التشفير ومعاينة")
                : tr("Save & Encrypt", "حفظ وتشفير")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
