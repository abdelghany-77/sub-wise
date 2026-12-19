import type { FormEvent } from "react";
import { Shield, Lock, Fingerprint } from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { cn } from "../../../lib/utils";
import type { AppSettings } from "../../../store/useStore";
import { useT } from "../../../lib/i18n";
import { SectionHeader, Switch } from "./settingsShared";

interface SecuritySettingsSectionProps {
  privacyMode: boolean;
  togglePrivacyMode: () => void;
  settings: AppSettings;
  updateSettings: (updates: Partial<AppSettings>) => void;
  privacyLabelId: string;
  autoLockLabelId: string;
  biometricLabelId: string;
  pinInput: string;
  setPinInput: (val: string) => void;
  pinConfirm: string;
  setPinConfirm: (val: string) => void;
  pinError: string;
  setPinError: (val: string) => void;
  onSavePin: (e: FormEvent) => void;
  onRemovePin: () => void;
  biometricSupported: boolean;
  enrollingBio: boolean;
  onToggleBiometric: () => void;
}

export function SecuritySettingsSection({
  privacyMode,
  togglePrivacyMode,
  settings,
  updateSettings,
  privacyLabelId,
  autoLockLabelId,
  biometricLabelId,
  pinInput,
  setPinInput,
  pinConfirm,
  setPinConfirm,
  pinError,
  setPinError,
  onSavePin,
  onRemovePin,
  biometricSupported,
  enrollingBio,
  onToggleBiometric,
}: SecuritySettingsSectionProps) {
  const { tr } = useT();

  return (
    <Card padding="sm" className="space-y-3">
      <SectionHeader
        icon={Shield}
        tint="violet"
        title={tr("Privacy & Security Lock", "الخصوصية وقفل التطبيق")}
        description={tr(
          "Hide balances and protect the app with a 4-digit PIN & Biometrics",
          "إخفاء الأرصدة وحماية التطبيق برمز PIN وبصمة الجهاز",
        )}
      />
      <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
        <div className="min-w-0">
          <p
            id={privacyLabelId}
            className="text-sm font-medium text-white"
          >
            {tr("Blur sensitive amounts", "إخفاء الأرقام المالية")}
          </p>
          <p className="text-xs text-white/40 leading-snug">
            {privacyMode
              ? tr("Amounts are hidden.", "الأرقام مخفية حالياً.")
              : tr("Amounts are visible.", "الأرقام ظاهرة حالياً.")}{" "}
            {tr(
              "You can also toggle it from the eye icon in the header.",
              "يمكنك التبديل أيضاً من أيقونة العين في الشريط العلوي.",
            )}
          </p>
        </div>
        <Switch
          checked={privacyMode}
          onChange={togglePrivacyMode}
          labelledBy={privacyLabelId}
        />
      </div>

      {/* 4-Digit PIN Setup */}
      <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Lock size={14} className="text-violet-400 flex-shrink-0" />
            <span className="text-xs font-semibold text-white">
              {tr("4-Digit App PIN", "رمز قفل من 4 أرقام")}
            </span>
          </div>
          {settings.pinHash && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
              {tr("Active", "مفعّل")}
            </span>
          )}
        </div>

        <form onSubmit={onSavePin} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder={
                settings.pinHash
                  ? tr("New PIN", "رمز جديد")
                  : tr("4-digit PIN", "4 أرقام")
              }
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4));
                setPinError("");
              }}
              className="input-base text-xs py-2 font-mono tracking-widest text-center"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder={tr("Confirm PIN", "تأكيد الرمز")}
              value={pinConfirm}
              onChange={(e) => {
                setPinConfirm(e.target.value.replace(/\D/g, "").slice(0, 4));
                setPinError("");
              }}
              className="input-base text-xs py-2 font-mono tracking-widest text-center"
            />
          </div>
          {pinError && (
            <p className="text-[11px] text-rose-400">{pinError}</p>
          )}
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" className="flex-1">
              {settings.pinHash
                ? tr("Update PIN", "تحديث الرمز")
                : tr("Enable PIN Lock", "تفعيل قفل الرمز")}
            </Button>
            {settings.pinHash && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onRemovePin}
                className="text-rose-300 hover:bg-rose-500/10"
              >
                {tr("Remove", "إزالة")}
              </Button>
            )}
          </div>
        </form>

        {settings.pinHash && (
          <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between gap-3">
              <span id={autoLockLabelId} className="text-xs text-white/60">
                {tr("Auto-lock when leaving app", "قفل تلقائي عند مغادرة التطبيق")}
              </span>
              <Switch
                checked={settings.autoLockOnResume ?? false}
                onChange={() =>
                  updateSettings({
                    autoLockOnResume: !(settings.autoLockOnResume ?? false),
                  })
                }
                labelledBy={autoLockLabelId}
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
              <div className="min-w-0">
                <span
                  id={biometricLabelId}
                  className="text-xs font-medium text-white/80 flex items-center gap-1.5"
                >
                  <Fingerprint size={13} className="text-blue-400" />
                  {tr(
                    "Biometric Unlock (Fingerprint / FaceID)",
                    "الفتح بالبصمة (Fingerprint / FaceID)",
                  )}
                </span>
                <p className="text-[11px] text-white/40 mt-0.5">
                  {biometricSupported
                    ? settings.biometricCredentialId
                      ? tr(
                          "Enabled — tap the fingerprint icon on the lock screen",
                          "مفعّل — اضغط على أيقونة البصمة في شاشة القفل",
                        )
                      : tr(
                          "Use your device fingerprint or face alongside your PIN",
                          "استخدم بصمة جهازك أو الوجه بجانب رمز الـ PIN",
                        )
                    : tr(
                        "Device biometric sensor unavailable in this browser",
                        "مستشعر البصمة غير متاح في هذا المتصفح",
                      )}
                </p>
              </div>
              {biometricSupported ? (
                <Button
                  type="button"
                  size="sm"
                  variant={settings.biometricCredentialId ? "ghost" : "primary"}
                  disabled={enrollingBio}
                  onClick={onToggleBiometric}
                  className={cn(
                    "flex-shrink-0 text-xs",
                    settings.biometricCredentialId && "text-rose-300 hover:bg-rose-500/10",
                  )}
                >
                  {enrollingBio
                    ? tr("Verifying...", "جارٍ التحقق...")
                    : settings.biometricCredentialId
                      ? tr("Disable", "إيقاف")
                      : tr("Enable", "تفعيل")}
                </Button>
              ) : (
                <span className="text-[10px] font-medium text-white/35 flex-shrink-0">
                  {tr("PIN only", "PIN فقط")}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
