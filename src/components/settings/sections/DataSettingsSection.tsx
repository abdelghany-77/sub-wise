import type { ChangeEvent, RefObject } from "react";
import {
  Download,
  Upload,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  Database,
  Copy,
} from "lucide-react";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { cn } from "../../../lib/utils";
import { useT } from "../../../lib/i18n";
import {
  ActionTile,
  SectionHeader,
  TINTS,
  describeBackupAge,
} from "./settingsShared";

interface DataSettingsSectionProps {
  backupNeeded: boolean;
  lastBackupDate: string | null;
  dataStats: { label: string; value: number }[];
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFileSelected: (e: ChangeEvent<HTMLInputElement>) => void;
  onExport: () => void;
  onCopyBackup: () => void;
  onShowClearConfirm: () => void;
}

export function DataSettingsSection({
  backupNeeded,
  lastBackupDate,
  dataStats,
  fileInputRef,
  onFileSelected,
  onExport,
  onCopyBackup,
  onShowClearConfirm,
}: DataSettingsSectionProps) {
  const { tr } = useT();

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
              <h3 className="text-sm font-semibold text-white">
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
            <p className="text-xs text-white/40">
              {tr("Last backup:", "آخر نسخة:")}{" "}
              <span
                className="font-mono text-white/70"
                title={
                  lastBackupDate
                    ? new Date(lastBackupDate).toLocaleString()
                    : undefined
                }
              >
                {describeBackupAge(lastBackupDate)}
              </span>
            </p>
          </div>
        </div>

        <dl className="flex items-center gap-4 text-xs sm:flex-shrink-0">
          {dataStats.map((s) => (
            <div key={s.label} className="text-start sm:text-end">
              <dd className="font-mono font-bold text-white text-sm leading-none">
                {s.value}
              </dd>
              <dt className="text-[10px] text-white/40 mt-1">
                {s.label}
              </dt>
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
            "Backups are JSON files stored on your device",
            "ملفات JSON محفوظة محلياً على جهازك",
          )}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={onFileSelected}
          className="hidden"
          aria-label="Import backup file"
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <ActionTile
            icon={Download}
            tint="blue"
            title={tr("Export / Share", "تصدير / مشاركة")}
            description={tr("Save or share JSON backup", "حفظ أو مشاركة النسخة الاحتياطية")}
            onClick={onExport}
          />
          <ActionTile
            icon={Copy}
            tint="violet"
            title={tr("Copy JSON", "نسخ البيانات")}
            description={tr("Copy backup to clipboard", "نسخ النسخة إلى الحافظة")}
            onClick={onCopyBackup}
          />
          <ActionTile
            icon={Upload}
            tint="sky"
            title={tr("Import backup", "استعادة نسخة")}
            description={tr("Restore from a JSON file", "استيراد ملف نسخة احتياطية")}
            onClick={() => fileInputRef.current?.click()}
          />
        </div>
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
