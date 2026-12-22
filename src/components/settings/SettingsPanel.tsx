import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Globe,
  Shield,
  Download,
  Upload,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  Sliders,
  Database,
  CalendarDays,
  Bell,
  Lock,
  Tags,
  Plus,
  Copy,
  X,
  Fingerprint,
} from "lucide-react";
import { NotificationService } from "../../lib/NotificationService";
import { enrollBiometric, isBiometricAvailable } from "../../lib/biometricAuth";
import { useStore } from "../../store/useStore";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useToastStore } from "../../store/useToastStore";
import { Card } from "../ui/Card";
import { Select } from "../ui/FormFields";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import {
  getAccountBalanceCurrency,
  getFinancialCycle,
  hashPin,
  parseLocalDate,
  shareOrDownloadFile,
  todayISO,
  cn,
} from "../../lib/utils";
import {
  validateBackupPayload,
  type ImportPayload,
} from "../../lib/importValidation";
import { PRESET_COLORS } from "../../types";
import { useT } from "../../lib/i18n";

type TabId = "general" | "data";

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: "general", label: "Preferences", icon: Sliders },
  { id: "data", label: "Backup & Data", icon: Database },
];

const DATE_FORMATS = [
  { value: "MMM D, YYYY", label: "MMM D, YYYY (Oct 5, 2026)" },
  { value: "MM/DD/YYYY", label: "MM/DD/YYYY (US)" },
  { value: "DD/MM/YYYY", label: "DD/MM/YYYY (UK/EU)" },
  { value: "YYYY-MM-DD", label: "YYYY-MM-DD (ISO)" },
];

const WEEK_START_OPTIONS = [
  { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday" },
];

const MONTH_START_DAYS = Array.from({ length: 31 }, (_, i) => {
  const day = i + 1;
  const suffix =
    day === 1 || day === 21 || day === 31
      ? "st"
      : day === 2 || day === 22
        ? "nd"
        : day === 3 || day === 23
          ? "rd"
          : "th";
  let label = `${day}${suffix}`;
  if (day === 1) label += " (Calendar Month)";
  if (day >= 25 && day <= 28) label += " (Payday)";
  return { value: String(day), label };
});

function formatShortDate(dateStr: string): string {
  return parseLocalDate(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function describeBackupAge(iso: string | null): string {
  if (!iso) return "Never";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "Unknown";
  const days = Math.floor((Date.now() - time) / 864e5);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

function SectionHeader({
  icon: Icon,
  title,
  danger = false,
}: {
  icon: LucideIcon;
  title: string;
  danger?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={cn(
          "w-8 h-8 rounded-xl border flex items-center justify-center flex-shrink-0",
          danger
            ? "bg-down/10 border-down/25 text-down"
            : "bg-accent/10 border-accent/25 text-accent",
        )}
      >
        <Icon size={16} aria-hidden="true" />
      </div>
      <h3
        className={cn(
          "text-sm font-semibold truncate",
          danger ? "text-down" : "text-ink",
        )}
      >
        {title}
      </h3>
    </div>
  );
}

function Switch({
  checked,
  onChange,
  labelledBy,
}: {
  checked: boolean;
  onChange: () => void;
  labelledBy: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      onClick={onChange}
      className={cn(
        "relative w-11 h-6 rounded-full flex-shrink-0 transition-colors duration-200",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card",
        checked ? "bg-accent" : "bg-border",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 w-5 h-5 rounded-full transition-transform duration-200",
          checked ? "translate-x-5 bg-on-accent" : "bg-ink",
        )}
      />
    </button>
  );
}

function ActionTile({
  icon: Icon,
  title,
  description,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 p-3.5 rounded-xl text-start bg-bg border border-border hover:border-accent/50 transition-colors min-h-[60px] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <div className="w-9 h-9 rounded-xl bg-accent/10 border border-accent/25 text-accent flex items-center justify-center flex-shrink-0">
        <Icon size={17} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink truncate">{title}</p>
        <p className="text-xs text-muted truncate">{description}</p>
      </div>
    </button>
  );
}

export function SettingsPanel({ initialTab = "general" }: { initialTab?: TabId } = {}) {
  const {
    privacyMode,
    togglePrivacyMode,
    settings,
    updateSettings,
    monthlyBudgetTarget,
    accounts,
    transactions,
    budgets,
    savingsGoals,
    recurring,
    ious,
    installments,
    customCategories,
    addCustomCategory,
    deleteCustomCategory,
    exchangeRates,
    importData,
    clearAll,
    lastBackupDate,
    isBackupNeeded,
    recordBackup,
  } = useStore();
  const exportInvestmentsSnapshot = useInvestmentsStore((s) => s.exportSnapshot);
  const importInvestmentsSnapshot = useInvestmentsStore((s) => s.importSnapshot);
  const addToast = useToastStore((s) => s.addToast);
  const { tr, lang } = useT();

  const privacyLabelId = useId();
  const autoLockLabelId = useId();
  const dashboardWealthLabelId = useId();
  const biometricLabelId = useId();
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [permStatus, setPermStatus] = useState<"granted" | "denied" | "prompt">("prompt");
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [enrollingBio, setEnrollingBio] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // PIN management state
  const [pinInput, setPinInput] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinError, setPinError] = useState("");

  // Custom Category state
  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<"expense" | "income">("expense");
  const [newCatColor, setNewCatColor] = useState(PRESET_COLORS[0]);

  useEffect(() => {
    NotificationService.checkPermissions().then(setPermStatus);
    isBiometricAvailable().then(setBiometricSupported);
  }, []);

  const monthStartsOnDay = settings.monthStartsOnDay ?? 1;
  const currentCycle = useMemo(
    () => getFinancialCycle(new Date(), monthStartsOnDay),
    [monthStartsOnDay],
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<ImportPayload | null>(
    null,
  );
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const backupNeeded = isBackupNeeded();

  const buildBackupJson = () => {
    const now = new Date().toISOString();
    return JSON.stringify(
      {
        exportedAt: now,
        version: "4.0",
        accounts,
        transactions,
        budgets,
        savingsGoals,
        recurring,
        ious,
        installments,
        customCategories,
        exchangeRates,
        settings,
        monthlyBudgetTarget,
        investmentsPortfolio: exportInvestmentsSnapshot(),
        lastBackupDate: now,
      },
      null,
      2,
    );
  };

  const handleExport = async () => {
    const json = buildBackupJson();
    const filename = `walleteer-backup-${todayISO()}.json`;
    const result = await shareOrDownloadFile(json, filename, "application/json");
    recordBackup();
    addToast({
      type: "success",
      message:
        result === "shared"
          ? tr("Backup saved or shared.", "تم حفظ أو مشاركة النسخة الاحتياطية.")
          : tr("Backup downloaded.", "تم تنزيل النسخة الاحتياطية."),
    });
  };

  const handleCopyBackup = async () => {
    try {
      await navigator.clipboard.writeText(buildBackupJson());
      recordBackup();
      addToast({
        type: "success",
        message: tr("Backup JSON copied.", "تم نسخ النسخة الاحتياطية."),
      });
    } catch {
      addToast({
        type: "warning",
        message: tr("Couldn't access clipboard.", "تعذّر الوصول إلى الحافظة."),
      });
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError(tr("Enter 4 digits.", "أدخل 4 أرقام."));
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinError(tr("PINs do not match.", "الرمزان غير متطابقين."));
      return;
    }
    const hashed = await hashPin(pinInput);
    updateSettings({ pinHash: hashed });
    setPinInput("");
    setPinConfirm("");
    setPinError("");
    addToast({ type: "success", message: tr("PIN saved.", "تم حفظ الرمز.") });
  };

  const handleRemovePin = () => {
    updateSettings({
      pinHash: null,
      autoLockOnResume: false,
      biometricCredentialId: null,
    });
    addToast({ type: "info", message: tr("PIN removed.", "تمت إزالة الرمز.") });
  };

  const handleToggleBiometric = async () => {
    if (settings.biometricCredentialId) {
      updateSettings({ biometricCredentialId: null });
      addToast({ type: "info", message: tr("Biometric unlock disabled.", "تم إيقاف البصمة.") });
      return;
    }
    setEnrollingBio(true);
    try {
      const credId = await enrollBiometric();
      if (credId) {
        updateSettings({ biometricCredentialId: credId });
        addToast({
          type: "success",
          message: tr("Biometric unlock enabled.", "تم تفعيل الفتح بالبصمة."),
        });
      } else {
        addToast({
          type: "warning",
          message: tr("Biometric enrollment unavailable.", "البصمة غير متاحة على هذا الجهاز."),
        });
      }
    } finally {
      setEnrollingBio(false);
    }
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    addCustomCategory({
      name: trimmed,
      type: newCatType,
      color: newCatColor,
    });
    setNewCatName("");
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const result = validateBackupPayload(parsed);
      if (!result.ok) {
        addToast({
          type: "error",
          message: `Import rejected: ${result.error}`,
        });
        return;
      }
      setPendingImport(result.payload);
    } catch {
      addToast({
        type: "error",
        message: tr("Invalid Walleteer backup file.", "ملف النسخة الاحتياطية غير صالح."),
      });
    } finally {
      input.value = "";
    }
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    importData(pendingImport);
    if (pendingImport.investmentsPortfolio) {
      importInvestmentsSnapshot(pendingImport.investmentsPortfolio);
    }
    addToast({
      type: "success",
      message: tr(
        `Restored ${pendingImport.accounts.length} accounts & ${pendingImport.transactions.length} transactions.`,
        `تمت استعادة ${pendingImport.accounts.length} حساب و ${pendingImport.transactions.length} معاملة.`,
      ),
    });
    setPendingImport(null);
  };

  const handleClearAll = () => {
    clearAll();
    addToast({ type: "info", message: tr("All local data cleared.", "تم مسح جميع البيانات المحلية.") });
  };

  const dataStats = [
    { label: tr("Accounts", "الحسابات"), value: accounts.length },
    { label: tr("Transactions", "المعاملات"), value: transactions.length },
    { label: tr("Bills", "الفواتير"), value: recurring.length + installments.length },
    { label: tr("Budgets", "الميزانيات"), value: budgets.length },
  ];

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Clean Segmented Tabs */}
      <div
        role="tablist"
        aria-label={tr("Settings sections", "أقسام الإعدادات")}
        className="grid grid-cols-2 sm:inline-grid sm:grid-cols-[auto_auto] gap-1 segmented-bar w-full sm:w-auto"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const selected = activeTab === id;
          const localizedLabel =
            id === "general"
              ? tr("Preferences", "التفضيلات")
              : tr("Backup & Data", "النسخ الاحتياطي");
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`settings-tab-${id}`}
              aria-selected={selected}
              aria-controls={`settings-panel-${id}`}
              onClick={() => setActiveTab(id)}
              className={cn(
                "segmented-tab sm:px-4",
                selected ? "segmented-tab-active" : "segmented-tab-idle",
              )}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{localizedLabel || label}</span>
              {id === "data" && backupNeeded && (
                <span
                  className={cn(
                    "w-2 h-2 rounded-full",
                    selected ? "bg-on-accent" : "bg-down",
                  )}
                  title={tr("Backup recommended", "يُنصح بأخذ نسخة احتياطية")}
                />
              )}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`settings-panel-${activeTab}`}
        aria-labelledby={`settings-tab-${activeTab}`}
      >
        {activeTab === "general" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-fade-in">
            {/* Group 1: Display & Language */}
            <Card className="space-y-4">
              <SectionHeader
                icon={Globe}
                title={tr("Display & Language", "اللغة والعرض")}
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted">
                  {tr("Language", "اللغة")}
                </label>
                <div className="grid grid-cols-2 gap-1 segmented-bar w-full">
                  <button
                    type="button"
                    onClick={() => updateSettings({ language: "en" })}
                    className={cn(
                      "segmented-tab",
                      lang === "en" ? "segmented-tab-active" : "segmented-tab-idle",
                    )}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ language: "ar" })}
                    className={cn(
                      "segmented-tab",
                      lang === "ar" ? "segmented-tab-active" : "segmented-tab-idle",
                    )}
                  >
                    العربية
                  </button>
                </div>
              </div>

              <Select
                label={tr("Date Format", "تنسيق التاريخ")}
                value={settings.dateFormat}
                onChange={(e) =>
                  updateSettings({
                    dateFormat: e.target.value as
                      "MMM D, YYYY" | "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD",
                  })
                }
                options={DATE_FORMATS}
              />

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-border">
                <span className="text-xs text-muted">
                  {tr("Base currency", "العملة الأساسية")}
                </span>
                <span className="text-xs font-bold text-accent">EGP</span>
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-border">
                <p
                  id={dashboardWealthLabelId}
                  className="text-sm font-medium text-ink"
                >
                  {tr(
                    "Include investments in Total Wealth",
                    "تضمين الاستثمارات في إجمالي الثروة",
                  )}
                </p>
                <Switch
                  checked={settings.showInvestmentsOnDashboard !== false}
                  onChange={() =>
                    updateSettings({
                      showInvestmentsOnDashboard: !(
                        settings.showInvestmentsOnDashboard !== false
                      ),
                    })
                  }
                  labelledBy={dashboardWealthLabelId}
                />
              </div>
            </Card>

            {/* Group 2: Privacy & Security */}
            <Card className="space-y-4">
              <SectionHeader
                icon={Shield}
                title={tr("Privacy & Lock", "الخصوصية والقفل")}
              />

              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p id={privacyLabelId} className="text-sm font-medium text-ink">
                    {tr("Hide balances", "إخفاء الأرصدة")}
                  </p>
                  <p className="text-xs text-muted">
                    {privacyMode
                      ? tr("Amounts blurred", "الأرقام مخفية")
                      : tr("Amounts visible", "الأرقام ظاهرة")}
                  </p>
                </div>
                <Switch
                  checked={privacyMode}
                  onChange={togglePrivacyMode}
                  labelledBy={privacyLabelId}
                />
              </div>

              {/* 4-Digit PIN */}
              <div className="pt-3 border-t border-border space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-ink flex items-center gap-1.5">
                    <Lock size={14} className="text-accent" />
                    {tr("4-Digit PIN", "رمز القفل (4 أرقام)")}
                  </span>
                  {settings.pinHash && (
                    <span className="text-xs font-semibold text-up">
                      {tr("Active", "مفعّل")}
                    </span>
                  )}
                </div>

                <form onSubmit={handleSavePin} className="space-y-2">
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
                  {pinError && <p className="text-xs text-down">{pinError}</p>}
                  <div className="flex items-center gap-2">
                    <Button type="submit" size="sm" className="flex-1">
                      {settings.pinHash
                        ? tr("Update PIN", "تحديث الرمز")
                        : tr("Enable PIN", "تفعيل الرمز")}
                    </Button>
                    {settings.pinHash && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={handleRemovePin}
                        className="text-down hover:border-down/40"
                      >
                        {tr("Remove", "إزالة")}
                      </Button>
                    )}
                  </div>
                </form>

                {settings.pinHash && (
                  <div className="space-y-3 pt-3 border-t border-border">
                    <div className="flex items-center justify-between gap-3">
                      <span id={autoLockLabelId} className="text-xs text-ink">
                        {tr("Auto-lock on leave", "قفل تلقائي عند الخروج")}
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

                    <div className="flex items-center justify-between gap-3">
                      <span
                        id={biometricLabelId}
                        className="text-xs text-ink flex items-center gap-1.5"
                      >
                        <Fingerprint size={14} className="text-accent" />
                        {tr("Biometric Unlock", "الفتح بالبصمة")}
                      </span>
                      {biometricSupported ? (
                        <Button
                          type="button"
                          size="sm"
                          variant={settings.biometricCredentialId ? "ghost" : "secondary"}
                          disabled={enrollingBio}
                          onClick={handleToggleBiometric}
                        >
                          {enrollingBio
                            ? tr("Verifying...", "جارٍ التحقق...")
                            : settings.biometricCredentialId
                              ? tr("Disable", "إيقاف")
                              : tr("Enable", "تفعيل")}
                        </Button>
                      ) : (
                        <span className="text-xs text-muted">
                          {tr("PIN only", "PIN فقط")}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {/* Group 3: Cycle & Notifications */}
            <Card className="space-y-4">
              <SectionHeader
                icon={CalendarDays}
                title={tr("Payday Cycle", "الشهر المالي")}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label={tr("Month starts on", "بداية الشهر")}
                  value={String(monthStartsOnDay)}
                  onChange={(e) =>
                    updateSettings({
                      monthStartsOnDay: parseInt(e.target.value, 10) || 1,
                    })
                  }
                  options={MONTH_START_DAYS}
                />
                <Select
                  label={tr("Week starts on", "بداية الأسبوع")}
                  value={settings.weekStartsOn}
                  onChange={(e) =>
                    updateSettings({
                      weekStartsOn: e.target.value as
                        "sunday" | "monday" | "saturday",
                    })
                  }
                  options={WEEK_START_OPTIONS}
                />
              </div>
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-border text-xs">
                <span className="text-muted">
                  {currentCycle.cycleLabel} ·{" "}
                  {tr(
                    `Day ${currentCycle.currentDayInCycle}/${currentCycle.totalDays}`,
                    `يوم ${currentCycle.currentDayInCycle}/${currentCycle.totalDays}`,
                  )}
                </span>
                <span className="text-up font-semibold tabular-nums">
                  {formatShortDate(currentCycle.nextPaydayDate)}
                </span>
              </div>
            </Card>

            {/* Group 4: Reminders */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <SectionHeader
                  icon={Bell}
                  title={tr("Bill Reminders", "تذكيرات الفواتير")}
                />
                <span
                  className={cn(
                    "text-xs font-semibold",
                    permStatus === "granted"
                      ? "text-up"
                      : permStatus === "denied"
                        ? "text-down"
                        : "text-muted",
                  )}
                >
                  {permStatus === "granted"
                    ? tr("Allowed", "مفعّلة")
                    : permStatus === "denied"
                      ? tr("Blocked", "محظورة")
                      : tr("Needs permission", "تحتاج إذن")}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <p id="notif-toggle-label" className="text-sm font-medium text-ink">
                  {tr("Notify 1 day before due", "تنبيه قبل الموعد بيوم")}
                </p>
                <Switch
                  checked={settings.notificationsEnabled ?? true}
                  onChange={async () => {
                    const nextVal = !(settings.notificationsEnabled ?? true);
                    if (nextVal) {
                      const granted = await NotificationService.requestPermissions();
                      setPermStatus(granted ? "granted" : "denied");
                    }
                    updateSettings({ notificationsEnabled: nextVal });
                    const currencyByAccount: Record<string, string> = {};
                    for (const acc of accounts) {
                      currencyByAccount[acc.id] = getAccountBalanceCurrency(acc);
                    }
                    await NotificationService.syncAllBillReminders(
                      recurring,
                      nextVal,
                      currencyByAccount,
                    );
                    addToast({
                      type: nextVal ? "success" : "info",
                      message: nextVal
                        ? tr("Bill reminders enabled.", "تم تفعيل التذكيرات.")
                        : tr("Bill reminders disabled.", "تم إيقاف التذكيرات."),
                    });
                  }}
                  labelledBy="notif-toggle-label"
                />
              </div>

              <div className="pt-3 border-t border-border">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  icon={<Bell size={14} />}
                  onClick={async () => {
                    const success = await NotificationService.sendTestNotification();
                    if (success) {
                      setPermStatus("granted");
                      addToast({
                        type: "success",
                        message: tr("Test notification sent.", "تم إرسال إشعار تجريبي."),
                      });
                    } else {
                      addToast({
                        type: "warning",
                        message: tr("Notifications blocked in settings.", "الإشعارات محظورة في إعدادات النظام."),
                      });
                    }
                  }}
                >
                  {tr("Send Test Alert", "اختبار تنبيه")}
                </Button>
              </div>
            </Card>

            {/* Group 5: Custom Categories */}
            <Card className="space-y-3.5 lg:col-span-2">
              <SectionHeader
                icon={Tags}
                title={tr("Custom Categories", "التصنيفات المخصصة")}
              />
              <form
                onSubmit={handleAddCategory}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <input
                  type="text"
                  placeholder={tr("Category name...", "اسم التصنيف...")}
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="input-base text-xs py-2.5 flex-1"
                />
                <select
                  value={newCatType}
                  onChange={(e) =>
                    setNewCatType(e.target.value as "expense" | "income")
                  }
                  className="input-base text-xs py-2.5 sm:w-32 [&>option]:bg-card [&>option]:text-ink"
                  aria-label="Category type"
                >
                  <option value="expense">{tr("Expense", "مصروف")}</option>
                  <option value="income">{tr("Income", "دخل")}</option>
                </select>
                <div className="flex items-center gap-2 justify-between sm:justify-start">
                  <div className="flex items-center gap-1.5">
                    {PRESET_COLORS.slice(0, 6).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewCatColor(c)}
                        aria-label={`Color ${c}`}
                        className={cn(
                          "w-6 h-6 rounded-full transition-transform",
                          newCatColor === c
                            ? "ring-2 ring-ink ring-offset-2 ring-offset-card scale-105"
                            : "opacity-60 hover:opacity-100",
                        )}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    icon={<Plus size={14} />}
                    disabled={!newCatName.trim()}
                  >
                    {tr("Add", "إضافة")}
                  </Button>
                </div>
              </form>

              {customCategories.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {customCategories.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1.5 ps-2.5 pe-1.5 py-1 rounded-full text-xs bg-bg border border-border text-ink"
                    >
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: c.color }}
                      />
                      <span>{c.name}</span>
                      <button
                        type="button"
                        onClick={() => deleteCustomCategory(c.id)}
                        aria-label={`Delete category ${c.name}`}
                        className="p-0.5 rounded-full text-muted hover:text-down transition-colors"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {activeTab === "data" && (
          <div className="space-y-4 animate-fade-in">
            <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    "w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0",
                    backupNeeded
                      ? "bg-down/10 border-down/25 text-down"
                      : "bg-up/10 border-up/25 text-up",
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
                      {tr("Backup Status", "حالة النسخ الاحتياطي")}
                    </h3>
                    <span
                      className={cn(
                        "text-xs font-semibold",
                        backupNeeded ? "text-down" : "text-up",
                      )}
                    >
                      {backupNeeded
                        ? tr("Recommended", "مطلوب")
                        : tr("Up to date", "محدّث")}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-0.5">
                    {tr("Last backup:", "آخر نسخة:")}{" "}
                    <span className="text-ink font-medium">
                      {describeBackupAge(lastBackupDate)}
                    </span>
                  </p>
                </div>
              </div>

              <dl className="flex items-center gap-5 text-xs sm:flex-shrink-0">
                {dataStats.map((s) => (
                  <div key={s.label}>
                    <dd className="font-bold text-ink text-sm tabular-nums leading-none">
                      {s.value}
                    </dd>
                    <dt className="text-muted mt-1">{s.label}</dt>
                  </div>
                ))}
              </dl>
            </Card>

            <Card className="space-y-3.5">
              <SectionHeader
                icon={Database}
                title={tr("Backup & Restore", "النسخ الاحتياطي والاستعادة")}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelected}
                className="hidden"
                aria-label="Import backup file"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <ActionTile
                  icon={Download}
                  title={tr("Export / Share", "تصدير / مشاركة")}
                  description={tr("Save JSON file", "حفظ ملف JSON")}
                  onClick={handleExport}
                />
                <ActionTile
                  icon={Copy}
                  title={tr("Copy JSON", "نسخ البيانات")}
                  description={tr("Copy to clipboard", "نسخ إلى الحافظة")}
                  onClick={handleCopyBackup}
                />
                <ActionTile
                  icon={Upload}
                  title={tr("Import backup", "استعادة نسخة")}
                  description={tr("Load JSON file", "استيراد ملف JSON")}
                  onClick={() => fileInputRef.current?.click()}
                />
              </div>
            </Card>

            <Card className="border-down/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SectionHeader
                icon={Trash2}
                danger
                title={tr("Erase All Local Data", "مسح جميع البيانات المحلية")}
              />
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 size={14} aria-hidden="true" />}
                onClick={() => setShowClearConfirm(true)}
                className="sm:flex-shrink-0"
              >
                {tr("Clear All Data", "مسح كل البيانات")}
              </Button>
            </Card>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        onConfirm={confirmImport}
        title={tr("Replace current data?", "استبدال البيانات الحالية؟")}
        message={
          pendingImport
            ? tr(
                `This backup contains ${pendingImport.accounts.length} accounts and ${pendingImport.transactions.length} transactions. Importing will overwrite local data.`,
                `تحتوي النسخة على ${pendingImport.accounts.length} حساب و ${pendingImport.transactions.length} معاملة وسيتم استبدال البيانات الحالية.`,
              )
            : ""
        }
        confirmLabel={tr("Import & Replace", "استيراد واستبدال")}
        variant="primary"
      />

      <ConfirmDialog
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={handleClearAll}
        title={tr("Delete all data?", "حذف جميع البيانات؟")}
        message={tr(
          "This permanently wipes all local data on this device.",
          "سيتم مسح جميع البيانات المحفوظة على هذا الجهاز نهائياً.",
        )}
        confirmLabel={tr("Yes, Delete Everything", "نعم، امسح الكل")}
      />
    </div>
  );
}
