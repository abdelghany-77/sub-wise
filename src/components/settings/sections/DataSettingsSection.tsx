import type { ChangeEvent, RefObject } from "react";
import {
  Download,
  Upload,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  Database,
  Copy,
  Lock,
  Clock,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { cn } from "../../../lib/utils";
import { useT } from "../../../lib/i18n";
import type { AutoBackupSettings } from "../../../store/types";
import { ActionTile, SectionHeader, Switch, TINTS, describeBackupAge } from "./settingsShared";

interface DataSettingsSectionProps {
  backupNeeded: boolean;
  lastBackupDate: string | null;
  dataStats: { label: string; value: number }[];
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFileSelected: (e: ChangeEvent<HTMLInputElement>) => void;
  onExportEncrypted: () => void;
  onExportPlainJson: () => void;
  onCopyBackup: () => void;
  autoBackup?: AutoBackupSettings;
  onToggleAutoBackup: (enabled: boolean) => void;
  onUpdateAutoBackup: (patch: Partial<AutoBackupSettings>) => void;
  onShowClearConfirm: () => void;
}

export function DataSettingsSection({
  backupNeeded,
  lastBackupDate,
  dataStats,
  fileInputRef,
  onFileSelected,
  onExportEncrypted,
  onExportPlainJson,
  onCopyBackup,
  autoBackup,
  onToggleAutoBackup,
  onUpdateAutoBackup,
  onShowClearConfirm,
}: DataSettingsSectionProps) {
  const { tr } = useT();
  const isNative = Capacitor.isNativePlatform();
  const ab: AutoBackupSettings = autoBackup ?? {
    enabled: false,
    frequency: "weekly",
    keepLast: 5,
    lastRunAt: null,
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <Card
        padding="sm"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0",
              backupNeeded ? TINTS.amber : TINTS.emerald,
            )}
          >
            {backupNeeded ? (
              <ShieldAlert size={17} aria-hidden="true" />
            ) : (
              <ShieldCheck size={17} aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-ink">
                {tr("Backup health", "حالة النسخ الاحتياطي")}
              </h3>
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                  backupNeeded
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                    : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
                )}
              >
                {backupNeeded
                  ? tr("Backup recommended", "يُنصح بأخذ نسخة")
                  : tr("Up to date", "محدّث")}
              </span>
            </div>
            <p className="text-xs text-muted">
              {tr("Last backup:", "آخر نسخة:")}{" "}
              <span
                className="font-mono text-muted"
                title={lastBackupDate ? new Date(lastBackupDate).toLocaleString() : undefined}
              >
                {describeBackupAge(lastBackupDate)}
              </span>
            </p>
          </div>
        </div>

        <dl className="flex items-center gap-4 text-xs sm:flex-shrink-0">
          {dataStats.map((s) => (
            <div key={s.label} className="text-start sm:text-end">
              <dd className="font-mono font-bold text-ink text-sm leading-none">{s.value}</dd>
              <dt className="text-[10px] text-muted mt-1">{s.label}</dt>
            </div>
          ))}
        </dl>
      </Card>

      <Card padding="sm" className="space-y-3">
        <SectionHeader
          icon={Database}
          tint="blue"
          title={tr("Backup & Restore", "النسخ الاحتياطي والاستعادة")}
          description={tr(
            "Recommended: AES-256 encrypted .wbak files you can save or share to Drive",
            "الموصى به: ملفات .wbak مشفّرة بـ AES-256 يمكن حفظها أو مشاركتها على Drive",
          )}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept=".wbak,.json,application/json"
          onChange={onFileSelected}
          className="hidden"
          aria-label="Import backup file"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <ActionTile
            icon={Lock}
            tint="emerald"
            title={tr("Export Encrypted (.wbak)", "تصدير مشفّر (.wbak)")}
            description={tr("Password-protected AES-256", "محمي بكلمة مرور AES-256")}
            onClick={onExportEncrypted}
          />
          <ActionTile
            icon={Upload}
            tint="sky"
            title={tr("Import backup", "استعادة نسخة")}
            description={tr("Restore .wbak or legacy .json", "استيراد ملف .wbak أو .json")}
            onClick={() => fileInputRef.current?.click()}
          />
          <ActionTile
            icon={Download}
            tint="blue"
            title={tr("Plain JSON (Unencrypted)", "JSON عادي (غير مشفّر)")}
            description={tr("Readable backup file", "ملف نسخة غير مشفّر")}
            onClick={onExportPlainJson}
          />
          <ActionTile
            icon={Copy}
            tint="violet"
            title={tr("Copy JSON", "نسخ البيانات")}
            description={tr("Copy plain backup to clipboard", "نسخ البيانات إلى الحافظة")}
            onClick={onCopyBackup}
          />
        </div>
      </Card>

      <Card padding="sm" className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <SectionHeader
            icon={Clock}
            tint="violet"
            title={tr("Automatic Encrypted Backup", "النسخ الاحتياطي التلقائي المشفّر")}
            description={
              isNative
                ? tr(
                    "Saves encrypted .wbak snapshots to Documents/Walleteer/ on resume",
                    "يحفظ نسخاً مشفّرة تلقائياً داخل Documents/Walleteer/",
                  )
                : tr(
                    "Automatic folder backups run in the Android app. On web, export .wbak and share to Google Drive.",
                    "يعمل النسخ التلقائي داخل تطبيق أندرويد. على الويب صدّر .wbak وشاركه على Google Drive.",
                  )
            }
          />
          <Switch
            checked={ab.enabled}
            onChange={() => onToggleAutoBackup(!ab.enabled)}
            labelledBy="auto-backup-switch"
          />
        </div>

        {ab.enabled && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-muted block">
                {tr("Frequency", "التكرار")}
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-ink/[0.04] border border-border">
                {(["daily", "weekly"] as const).map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => onUpdateAutoBackup({ frequency: freq })}
                    className={cn(
                      "py-1.5 rounded-lg text-xs font-semibold transition-colors",
                      ab.frequency === freq
                        ? "bg-accent text-on-accent"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    {freq === "daily" ? tr("Daily", "يومياً") : tr("Weekly", "أسبوعياً")}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-muted block">
                {tr("Keep last backups", "الاحتفاظ بآخر نسخ")}
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-ink/[0.04] border border-border">
                {[3, 5, 10].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onUpdateAutoBackup({ keepLast: count })}
                    className={cn(
                      "py-1.5 rounded-lg text-xs font-semibold ltr-nums transition-colors",
                      ab.keepLast === count
                        ? "bg-accent text-on-accent"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </Card>

      <Card
        padding="sm"
        className="border-rose-500/25 bg-rose-500/[0.04] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <SectionHeader
          icon={Trash2}
          tint="rose"
          title={tr("Danger zone", "منطقة الخطر")}
          titleClassName="text-rose-400"
          description={tr(
            "Permanently erase all accounts, transactions and settings on this device",
            "مسح جميع الحسابات والمعاملات والإعدادات نهائياً من هذا الجهاز",
          )}
        />
        <Button
          variant="danger"
          size="sm"
          icon={<Trash2 size={14} aria-hidden="true" />}
          onClick={onShowClearConfirm}
          className="sm:flex-shrink-0"
        >
          {tr("Clear All Data", "مسح كل البيانات")}
        </Button>
      </Card>
    </div>
  );
}
