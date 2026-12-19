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
  Sparkles,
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
import { useShallow } from "zustand/react/shallow";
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
  { value: "MMM D, YYYY", label: "MMM D, YYYY — Oct 5, 2026 (Default)" },
  { value: "MM/DD/YYYY", label: "MM/DD/YYYY (US)" },
  { value: "DD/MM/YYYY", label: "DD/MM/YYYY (UK/EU)" },
  { value: "YYYY-MM-DD", label: "YYYY-MM-DD (ISO)" },
];

const WEEK_START_OPTIONS = [
  { value: "saturday", label: "Saturday (Middle East / Egypt)" },
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday (Standard)" },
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
  let label = `${day}${suffix} of every month`;
  if (day === 1) label += " (Standard Calendar Month)";
  if (day >= 25 && day <= 28) label += " (Common Payday)";
  return { value: String(day), label };
});

const TINTS = {
  blue: "bg-blue-500/15 text-blue-400",
  violet: "bg-violet-500/15 text-violet-400",
  amber: "bg-amber-500/15 text-amber-400",
  sky: "bg-sky-500/15 text-sky-400",
  emerald: "bg-emerald-500/15 text-emerald-400",
  rose: "bg-rose-500/15 text-rose-400",
} as const;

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
  return `${days} days ago`;
}

function SectionHeader({
  icon: Icon,
  tint,
  title,
  description,
  titleClassName,
}: {
  icon: LucideIcon;
  tint: keyof typeof TINTS;
  title: string;
  description: string;
  titleClassName?: string;
}) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={cn(
          "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0",
          TINTS[tint],
        )}
      >
        <Icon size={17} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h3 className={cn("text-sm font-semibold text-white", titleClassName)}>
          {title}
        </h3>
        <p className="text-xs text-white/40 leading-snug">{description}</p>
      </div>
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
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827]",
        checked ? "bg-blue-600" : "bg-white/15 hover:bg-white/20",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200",
          checked && "translate-x-5",
        )}
      />
    </button>
  );
}

function ActionTile({
  icon: Icon,
  tint,
  title,
  description,
  onClick,
}: {
  icon: LucideIcon;
  tint: keyof typeof TINTS;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-3 p-3.5 rounded-xl text-left bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] hover:border-white/[0.16] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50"
    >
      <div
        className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105",
          TINTS[tint],
        )}
      >
        <Icon size={18} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">{title}</p>
        <p className="text-xs text-white/40 leading-snug">{description}</p>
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
  } = useStore(
    useShallow((s) => ({
      privacyMode: s.privacyMode,
      togglePrivacyMode: s.togglePrivacyMode,
      settings: s.settings,
      updateSettings: s.updateSettings,
      monthlyBudgetTarget: s.monthlyBudgetTarget,
      accounts: s.accounts,
      transactions: s.transactions,
      budgets: s.budgets,
      savingsGoals: s.savingsGoals,
      recurring: s.recurring,
      ious: s.ious,
      installments: s.installments,
      customCategories: s.customCategories,
      addCustomCategory: s.addCustomCategory,
      deleteCustomCategory: s.deleteCustomCategory,
      exchangeRates: s.exchangeRates,
      importData: s.importData,
      clearAll: s.clearAll,
      lastBackupDate: s.lastBackupDate,
      isBackupNeeded: s.isBackupNeeded,
      recordBackup: s.recordBackup,
    })),
  );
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
          ? "Backup ready — saved or shared successfully."
          : "Backup downloaded.",
    });
  };

  const handleCopyBackup = async () => {
    try {
      await navigator.clipboard.writeText(buildBackupJson());
      recordBackup();
      addToast({
        type: "success",
        message: "Backup JSON copied to clipboard.",
      });
    } catch {
      addToast({
        type: "warning",
        message: "Couldn't access clipboard on this device.",
      });
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError("Enter exactly 4 numeric digits.");
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinError("PINs do not match.");
      return;
    }
    const hashed = await hashPin(pinInput);
    updateSettings({ pinHash: hashed });
    setPinInput("");
    setPinConfirm("");
    setPinError("");
    addToast({ type: "success", message: "4-digit App Lock PIN saved." });
  };

  const handleRemovePin = () => {
    updateSettings({
      pinHash: null,
      autoLockOnResume: false,
      biometricCredentialId: null,
    });
    addToast({ type: "info", message: "App Lock PIN removed." });
  };

  const handleToggleBiometric = async () => {
    if (settings.biometricCredentialId) {
      updateSettings({ biometricCredentialId: null });
      addToast({ type: "info", message: "Biometric unlock disabled." });
      return;
    }
    setEnrollingBio(true);
    try {
      const credId = await enrollBiometric();
      if (credId) {
        updateSettings({ biometricCredentialId: credId });
        addToast({
          type: "success",
          message: "Fingerprint / FaceID unlock enabled alongside your PIN.",
        });
      } else {
        addToast({
          type: "warning",
          message: "Biometric enrollment was cancelled or unavailable on this device.",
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
        message:
          "Import failed. Make sure this is a valid Walleteer JSON backup file.",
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
      message: `Restored ${pendingImport.accounts.length} accounts and ${pendingImport.transactions.length} transactions.`,
    });
    setPendingImport(null);
  };

  const handleClearAll = () => {
    clearAll();
    addToast({ type: "info", message: "All local data has been cleared." });
  };

  const dataStats = [
    { label: tr("Accounts", "الحسابات"), value: accounts.length },
    { label: tr("Transactions", "المعاملات"), value: transactions.length },
    { label: tr("Plans & Bills", "الفواتير والأقساط"), value: recurring.length + installments.length },
    { label: tr("Budgets", "الميزانيات"), value: budgets.length },
  ];

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row gap-4 md:gap-5 md:items-start">
        <div
          role="tablist"
          aria-label="Settings sections"
          aria-orientation="horizontal"
          className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible md:w-44 flex-shrink-0 pb-1 md:pb-0 md:sticky md:top-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const selected = activeTab === id;
            const localizedLabel =
              id === "general"
                ? tr("Preferences", "التفضيلات")
                : tr("Backup & Data", "النسخ الاحتياطي والبيانات");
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
                  "flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap flex-shrink-0 md:flex-shrink md:w-full transition-all",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
                  selected
                    ? "bg-white/10 text-white border border-white/15 shadow-sm"
                    : "text-white/50 border border-transparent hover:text-white/90 hover:bg-white/[0.05]",
                )}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{localizedLabel || label}</span>
                {id === "data" && backupNeeded && (
                  <span
                    className="ms-auto w-2 h-2 rounded-full bg-amber-400"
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
          className="flex-1 min-w-0"
        >
          {activeTab === "general" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-fade-in">
              <Card padding="sm" className="space-y-3">
                <SectionHeader
                  icon={Globe}
                  tint="blue"
                  title={tr("Display & Language", "اللغة وطريقة العرض")}
                  description={tr(
                    "App language, RTL layout, date format, and Dashboard options",
                    "لغة التطبيق (عربي/إنجليزي)، تنسيق التاريخ، وخيارات الرئيسية",
                  )}
                />
                {/* Language Switcher */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-white/60">
                    {tr("App Language", "لغة التطبيق")}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => updateSettings({ language: "en" })}
                      className={cn(
                        "py-2 rounded-lg text-xs font-semibold transition-all",
                        lang === "en"
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-white/55 hover:text-white",
                      )}
                    >
                      English (LTR)
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings({ language: "ar" })}
                      className={cn(
                        "py-2 rounded-lg text-xs font-semibold transition-all",
                        lang === "ar"
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-white/55 hover:text-white",
                      )}
                    >
                      العربية (RTL)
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
                <div className="pt-1 flex items-center justify-between text-xs text-white/45 border-t border-white/[0.06]">
                  <span>{tr("Base reporting currency", "العملة الأساسية للتقارير")}</span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-300 font-mono font-bold border border-blue-500/25">
                    EGP
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-white/[0.06]">
                  <div className="min-w-0">
                    <p
                      id={dashboardWealthLabelId}
                      className="text-xs font-medium text-white"
                    >
                      {tr(
                        "Show Investments in Dashboard Total Wealth",
                        "عرض الاستثمارات ضمن صافي الثروة بالرئيسية",
                      )}
                    </p>
                    <p className="text-[11px] text-white/40 leading-snug">
                      {tr(
                        "Display a combined Cash + Stocks & Gold summary card on Home",
                        "إظهار كارت مجمّع للكاش + الأسهم والذهب في الصفحة الرئيسية",
                      )}
                    </p>
                  </div>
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
                          onClick={handleRemovePin}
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
                            onClick={handleToggleBiometric}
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

              {/* Custom Categories Manager */}
              <Card padding="sm" className="space-y-3 lg:col-span-2">
                <SectionHeader
                  icon={Tags}
                  tint="sky"
                  title={tr("Custom Categories", "التصنيفات المخصصة")}
                  description={tr(
                    "Create your own expense or income categories for transactions, budgets, and reports",
                    "أنشئ تصنيفاتك الخاصة للمصروفات أو الدخل في المعاملات والميزانيات والتقارير",
                  )}
                />
                <form
                  onSubmit={handleAddCategory}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                >
                  <input
                    type="text"
                    placeholder={tr("e.g. Coffee, Pet Care, Bonus...", "مثال: قهوة، مواصلات، مكافأة...")}
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    className="input-base text-xs py-2 flex-1"
                  />
                  <select
                    value={newCatType}
                    onChange={(e) =>
                      setNewCatType(e.target.value as "expense" | "income")
                    }
                    className="input-base text-xs py-2 sm:w-32 [&>option]:bg-[#111827]"
                    aria-label="Category type"
                  >
                    <option value="expense">{tr("Expense", "مصروف")}</option>
                    <option value="income">{tr("Income", "دخل")}</option>
                  </select>
                  <div className="flex items-center gap-1.5 justify-between sm:justify-start">
                    <div className="flex items-center gap-1">
                      {PRESET_COLORS.slice(0, 6).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewCatColor(c)}
                          aria-label={`Color ${c}`}
                          className={cn(
                            "w-6 h-6 rounded-full transition-transform",
                            newCatColor === c
                              ? "ring-2 ring-white scale-110"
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
                        className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full text-xs bg-white/[0.04] border border-white/[0.08] text-white/85"
                      >
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: c.color }}
                        />
                        <span>{c.name}</span>
                        <span className="text-[10px] text-white/35 capitalize">
                          ({c.type})
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteCustomCategory(c.id)}
                          aria-label={`Delete category ${c.name}`}
                          className="p-0.5 rounded-full text-white/40 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </Card>

              <Card padding="sm" className="space-y-3 lg:col-span-2">
                <SectionHeader
                  icon={CalendarDays}
                  tint="amber"
                  title={tr("Financial Month & Calendar", "الشهر المالي والتقويم")}
                  description={tr(
                    "Align budget cycles and Safe-to-Spend with your payday",
                    "اضبط بداية الشهر المالي وحد الصرف اليومي حسب يوم الراتب",
                  )}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label={tr("Financial Month Starts On", "بداية الشهر المالي")}
                    value={String(monthStartsOnDay)}
                    onChange={(e) =>
                      updateSettings({
                        monthStartsOnDay: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    options={MONTH_START_DAYS}
                  />
                  <Select
                    label={tr("Week Starts On", "بداية الأسبوع")}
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="sm:col-span-1 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
                    <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-white/40">
                      <Sparkles
                        size={12}
                        className="text-blue-400"
                        aria-hidden="true"
                      />
                      {tr("Active cycle", "الدورة الحالية")}
                    </span>
                    <span className="block mt-1 font-mono font-bold text-blue-300 text-sm">
                      {currentCycle.cycleLabel}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                    <span className="block text-[10px] uppercase tracking-wider font-semibold text-white/40">
                      {tr("Cycle progress", "تقدّم الدورة")}
                    </span>
                    <span className="block mt-1 font-mono font-bold text-white text-sm">
                      {tr(
                        `Day ${currentCycle.currentDayInCycle} of ${currentCycle.totalDays}`,
                        `اليوم ${currentCycle.currentDayInCycle} من ${currentCycle.totalDays}`,
                      )}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <span className="block text-[10px] uppercase tracking-wider font-semibold text-white/40">
                      {tr("Next payday", "الدورة القادمة")}
                    </span>
                    <span className="block mt-1 font-mono font-bold text-emerald-400 text-sm">
                      {formatShortDate(currentCycle.nextPaydayDate)}
                      <span className="ms-1.5 text-[11px] font-semibold text-emerald-400/70">
                        {currentCycle.daysUntilPayday === 0
                          ? tr("today", "اليوم")
                          : tr(
                              `in ${currentCycle.daysUntilPayday} ${currentCycle.daysUntilPayday === 1 ? "day" : "days"}`,
                              `بعد ${currentCycle.daysUntilPayday} يوم`,
                            )}
                      </span>
                    </span>
                  </div>
                </div>
              </Card>

              {/* Bill Reminders & Push Notifications */}
              <Card padding="sm" className="space-y-3.5 lg:col-span-2">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <SectionHeader
                    icon={Bell}
                    tint="emerald"
                    title={tr("Bill Reminders & Local Notifications", "تذكيرات الفواتير والإشعارات المحلية")}
                    description={tr(
                      "Receive timely alerts 1 day prior to upcoming bill & subscription due dates",
                      "استلم تنبيهاً قبل موعد استحقاق الفواتير والاشتراكات بيوم واحد",
                    )}
                  />
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border",
                      permStatus === "granted"
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        : permStatus === "denied"
                          ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                          : "bg-amber-500/10 text-amber-400 border-amber-500/20",
                    )}
                  >
                    <span
                      className={cn(
                        "w-1.5 h-1.5 rounded-full",
                        permStatus === "granted"
                          ? "bg-emerald-400"
                          : permStatus === "denied"
                            ? "bg-rose-400"
                            : "bg-amber-400",
                      )}
                    />
                    {permStatus === "granted"
                      ? tr("Notifications: Allowed", "الإشعارات: مفعّلة")
                      : permStatus === "denied"
                        ? tr("Notifications: Blocked", "الإشعارات: محظورة")
                        : tr("Notifications: Permission Needed", "الإشعارات: تحتاج إذن")}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <div className="min-w-0">
                    <p id="notif-toggle-label" className="text-sm font-semibold text-white">
                      {tr("1-Day-Prior Bill Due Alerts", "تنبيه الفواتير قبل الموعد بيوم")}
                    </p>
                    <p className="text-xs text-white/45 leading-snug mt-0.5">
                      {tr(
                        "Reminds you at 10:00 AM one day before active bills are due.",
                        "يُذكّرك الساعة 10 صباحاً قبل موعد استحقاق الفاتورة بيوم.",
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        const success = await NotificationService.sendTestNotification();
                        if (success) {
                          setPermStatus("granted");
                          addToast({
                            type: "success",
                            message: tr(
                              "Test notification sent! Check your notification tray 🔔",
                              "تم إرسال إشعار تجريبي بنجاح 🔔",
                            ),
                          });
                        } else {
                          addToast({
                            type: "warning",
                            message: tr(
                              "Notification permission denied or blocked in system settings.",
                              "إذن الإشعارات مرفوض أو محظور في إعدادات النظام.",
                            ),
                          });
                        }
                      }}
                      className="text-xs"
                    >
                      <Bell size={13} />
                      {tr("Test Alert", "اختبار تنبيه")}
                    </Button>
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
                            ? "Bill reminders enabled & synced."
                            : "Bill reminders disabled.",
                        });
                      }}
                      labelledBy="notif-toggle-label"
                    />
                  </div>
                </div>
              </Card>
            </div>
          )}

          {activeTab === "data" && (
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
                  onChange={handleFileSelected}
                  className="hidden"
                  aria-label="Import backup file"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <ActionTile
                    icon={Download}
                    tint="blue"
                    title={tr("Export / Share", "تصدير / مشاركة")}
                    description={tr("Save or share JSON backup", "حفظ أو مشاركة النسخة الاحتياطية")}
                    onClick={handleExport}
                  />
                  <ActionTile
                    icon={Copy}
                    tint="violet"
                    title={tr("Copy JSON", "نسخ البيانات")}
                    description={tr("Copy backup to clipboard", "نسخ النسخة إلى الحافظة")}
                    onClick={handleCopyBackup}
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
                  onClick={() => setShowClearConfirm(true)}
                  className="sm:flex-shrink-0"
                >
                  {tr("Clear All Data", "مسح كل البيانات")}
                </Button>
              </Card>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        onConfirm={confirmImport}
        title="Replace current data?"
        message={
          pendingImport
            ? `This backup contains ${pendingImport.accounts.length} accounts and ${pendingImport.transactions.length} transactions. Importing will overwrite everything currently stored on this device.`
            : ""
        }
        confirmLabel="Import & Replace"
        variant="primary"
      />

      <ConfirmDialog
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={handleClearAll}
        title="Delete all data?"
        message="This will wipe all data on this browser and cannot be undone. Make sure you downloaded a backup first."
        confirmLabel="Yes, Delete Everything"
      />
    </div>
  );
}
