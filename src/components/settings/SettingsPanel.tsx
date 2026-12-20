import { useEffect, useId, useMemo, useRef, useState } from "react";
import { NotificationService } from "../../lib/NotificationService";
import { enrollBiometric, isBiometricAvailable } from "../../lib/biometricAuth";
import {
  disableBiometricKey,
  enableBiometricKey,
  removePin as removeKeyringPin,
  setPin as setKeyringPin,
} from "../../lib/crypto/keyring";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { useInvestmentsStore } from "../../store/useInvestmentsStore";
import { useToastStore } from "../../store/useToastStore";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import {
  getAccountBalanceCurrency,
  getFinancialCycle,
  hashPin,
  shareOrDownloadFile,
  todayISO,
  cn,
} from "../../lib/utils";
import { validateBackupPayload, type ImportPayload } from "../../lib/importValidation";
import {
  clearAutoBackupPassphrase,
  createEncryptedBackup,
  decryptAndValidateBackup,
  isEncryptedBackupFile,
  saveAutoBackupPassphrase,
} from "../../lib/backup/encryptedBackup";
import { PRESET_COLORS } from "../../types";
import { useT } from "../../lib/i18n";
import { TABS, type TabId } from "./sections/settingsShared";
import {
  DisplayLanguageCard,
  FinancialCycleCard,
  NotificationsCard,
} from "./sections/GeneralSettingsSection";
import { SecuritySettingsSection } from "./sections/SecuritySettingsSection";
import { CategoriesSettingsSection } from "./sections/CategoriesSettingsSection";
import { DataSettingsSection } from "./sections/DataSettingsSection";
import { EncryptedBackupModal, type EncryptedModalMode } from "./sections/EncryptedBackupModal";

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
  const { tr } = useT();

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
  const [pendingImport, setPendingImport] = useState<ImportPayload | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [encModalMode, setEncModalMode] = useState<EncryptedModalMode | null>(null);
  const [encModalBusy, setEncModalBusy] = useState(false);
  const [encModalError, setEncModalError] = useState("");
  const [pendingEncFileText, setPendingEncFileText] = useState<string | null>(null);

  const backupNeeded = isBackupNeeded();

  const buildBackupObject = () => {
    const now = new Date().toISOString();
    return {
      exportedAt: now,
      version: "5.0",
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
    };
  };

  const buildBackupJson = () => JSON.stringify(buildBackupObject(), null, 2);

  const handleExportPlainJson = async () => {
    const json = buildBackupJson();
    const filename = `walleteer-backup-${todayISO()}.json`;
    const result = await shareOrDownloadFile(json, filename, "application/json");
    recordBackup();
    addToast({
      type: "success",
      message:
        result === "shared" ? "Backup ready — saved or shared successfully." : "Backup downloaded.",
    });
  };

  const handleEncryptedModalSubmit = async (password: string) => {
    setEncModalBusy(true);
    setEncModalError("");
    try {
      if (encModalMode === "export") {
        const wbak = await createEncryptedBackup(buildBackupObject(), password);
        const filename = `walleteer-backup-${todayISO()}.wbak`;
        const result = await shareOrDownloadFile(wbak, filename, "application/octet-stream");
        recordBackup();
        addToast({
          type: "success",
          message:
            result === "shared"
              ? tr(
                  "Encrypted backup ready to save or share.",
                  "النسخة المشفّرة جاهزة للحفظ أو المشاركة.",
                )
              : tr("Encrypted backup (.wbak) downloaded.", "تم تنزيل النسخة المشفّرة (.wbak)."),
        });
        setEncModalMode(null);
      } else if (encModalMode === "autobackup") {
        await saveAutoBackupPassphrase(password);
        const cur = settings.autoBackup ?? {
          enabled: false,
          frequency: "weekly" as const,
          keepLast: 5,
          lastRunAt: null,
        };
        updateSettings({ autoBackup: { ...cur, enabled: true } });
        addToast({
          type: "success",
          message: tr(
            "Automatic encrypted backup enabled.",
            "تم تفعيل النسخ الاحتياطي التلقائي المشفّر.",
          ),
        });
        setEncModalMode(null);
      } else if (encModalMode === "import" && pendingEncFileText) {
        const result = await decryptAndValidateBackup(pendingEncFileText, password);
        if (!result.ok) {
          setEncModalError(result.error);
          return;
        }
        setPendingEncFileText(null);
        setEncModalMode(null);
        setPendingImport(result.payload);
      }
    } catch (err) {
      setEncModalError(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setEncModalBusy(false);
    }
  };

  const handleToggleAutoBackup = async (enabled: boolean) => {
    if (enabled) {
      setEncModalError("");
      setEncModalMode("autobackup");
      return;
    }
    await clearAutoBackupPassphrase().catch(() => {});
    const cur = settings.autoBackup ?? {
      enabled: false,
      frequency: "weekly" as const,
      keepLast: 5,
      lastRunAt: null,
    };
    updateSettings({ autoBackup: { ...cur, enabled: false } });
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
    await setKeyringPin(pinInput);
    updateSettings({ pinHash: hashed });
    setPinInput("");
    setPinConfirm("");
    setPinError("");
    addToast({ type: "success", message: "4-digit App Lock PIN saved." });
  };

  const handleRemovePin = async () => {
    await removeKeyringPin().catch(() => {});
    updateSettings({
      pinHash: null,
      autoLockOnResume: false,
      biometricCredentialId: null,
    });
    addToast({ type: "info", message: "App Lock PIN removed." });
  };

  const handleToggleBiometric = async () => {
    if (settings.biometricCredentialId) {
      await disableBiometricKey().catch(() => {});
      updateSettings({ biometricCredentialId: null });
      addToast({ type: "info", message: "Biometric unlock disabled." });
      return;
    }
    setEnrollingBio(true);
    try {
      const credId = await enrollBiometric();
      if (credId) {
        await enableBiometricKey(credId).catch(() => {});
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

  const handleTestNotification = async () => {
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
  };

  const handleToggleNotifications = async () => {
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
    await NotificationService.syncAllBillReminders(recurring, nextVal, currencyByAccount);
    addToast({
      type: nextVal ? "success" : "info",
      message: nextVal ? "Bill reminders enabled & synced." : "Bill reminders disabled.",
    });
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (isEncryptedBackupFile(text)) {
        setPendingEncFileText(text);
        setEncModalError("");
        setEncModalMode("import");
        return;
      }
      const parsed: unknown = JSON.parse(text);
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
        message: "Import failed. Make sure this is a valid Walleteer .wbak or JSON backup file.",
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
    {
      label: tr("Plans & Bills", "الفواتير والأقساط"),
      value: recurring.length + installments.length,
    },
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
                    ? "bg-ink/[0.08] text-ink border border-border shadow-sm"
                    : "text-muted border border-transparent hover:text-ink/85 hover:bg-ink/[0.06]",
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
              <DisplayLanguageCard
                settings={settings}
                updateSettings={updateSettings}
                dashboardWealthLabelId={dashboardWealthLabelId}
              />

              <SecuritySettingsSection
                privacyMode={privacyMode}
                togglePrivacyMode={togglePrivacyMode}
                settings={settings}
                updateSettings={updateSettings}
                privacyLabelId={privacyLabelId}
                autoLockLabelId={autoLockLabelId}
                biometricLabelId={biometricLabelId}
                pinInput={pinInput}
                setPinInput={setPinInput}
                pinConfirm={pinConfirm}
                setPinConfirm={setPinConfirm}
                pinError={pinError}
                setPinError={setPinError}
                onSavePin={handleSavePin}
                onRemovePin={handleRemovePin}
                biometricSupported={biometricSupported}
                enrollingBio={enrollingBio}
                onToggleBiometric={handleToggleBiometric}
              />

              <CategoriesSettingsSection
                customCategories={customCategories}
                newCatName={newCatName}
                setNewCatName={setNewCatName}
                newCatType={newCatType}
                setNewCatType={setNewCatType}
                newCatColor={newCatColor}
                setNewCatColor={setNewCatColor}
                onAddCategory={handleAddCategory}
                onDeleteCategory={deleteCustomCategory}
              />

              <FinancialCycleCard
                monthStartsOnDay={monthStartsOnDay}
                weekStartsOn={settings.weekStartsOn}
                currentCycle={currentCycle}
                updateSettings={updateSettings}
              />

              <NotificationsCard
                permStatus={permStatus}
                notificationsEnabled={settings.notificationsEnabled ?? true}
                onTestAlert={handleTestNotification}
                onToggleNotifications={handleToggleNotifications}
              />
            </div>
          )}

          {activeTab === "data" && (
            <DataSettingsSection
              backupNeeded={backupNeeded}
              lastBackupDate={lastBackupDate}
              dataStats={dataStats}
              fileInputRef={fileInputRef}
              onFileSelected={handleFileSelected}
              onExportEncrypted={() => {
                setEncModalError("");
                setEncModalMode("export");
              }}
              onExportPlainJson={handleExportPlainJson}
              onCopyBackup={handleCopyBackup}
              autoBackup={settings.autoBackup}
              onToggleAutoBackup={(enabled) => void handleToggleAutoBackup(enabled)}
              onUpdateAutoBackup={(patch) => {
                const cur = settings.autoBackup ?? {
                  enabled: false,
                  frequency: "weekly" as const,
                  keepLast: 5,
                  lastRunAt: null,
                };
                updateSettings({ autoBackup: { ...cur, ...patch } });
              }}
              onShowClearConfirm={() => setShowClearConfirm(true)}
            />
          )}
        </div>
      </div>

      <EncryptedBackupModal
        mode={encModalMode}
        busy={encModalBusy}
        error={encModalError}
        onClose={() => {
          setEncModalMode(null);
          setEncModalError("");
          setPendingEncFileText(null);
        }}
        onSubmit={handleEncryptedModalSubmit}
      />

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
