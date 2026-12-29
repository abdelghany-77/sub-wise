import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Landmark,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import type { ThemeMode } from "../../store/types";
import { ACCOUNT_TYPE_COLORS, type AccountType } from "../../types";
import { cn, hashPin, normalizeDigits } from "../../lib/utils";
import { setPin as setKeyringPin } from "../../lib/crypto/keyring";
import { useT } from "../../lib/i18n";
import { BrandLogo } from "../ui/BrandLogo";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";

const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "SAR", "AED"] as const;

interface AccountPreset {
  id: string;
  enabled: boolean;
  type: AccountType;
  nameEn: string;
  nameAr: string;
  name: string;
  balance: string;
}

const INITIAL_PRESETS: AccountPreset[] = [
  {
    id: "cash",
    enabled: true,
    type: "cash",
    nameEn: "Cash Wallet",
    nameAr: "محفظة كاش",
    name: "Cash Wallet",
    balance: "0",
  },
  {
    id: "bank",
    enabled: false,
    type: "bank",
    nameEn: "Bank Account",
    nameAr: "حساب بنكي",
    name: "Bank Account",
    balance: "0",
  },
  {
    id: "wallet",
    enabled: false,
    type: "wallet",
    nameEn: "Mobile Wallet",
    nameAr: "محفظة إلكترونية",
    name: "Mobile Wallet",
    balance: "0",
  },
];

export function OnboardingFlow() {
  const { settings, updateSettings, addAccount, loadDemoData } = useStore(
    useShallow((s) => ({
      settings: s.settings,
      updateSettings: s.updateSettings,
      addAccount: s.addAccount,
      loadDemoData: s.loadDemoData,
    })),
  );
  const { tr, lang, isRtl } = useT();

  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState(settings.defaultCurrency || "EGP");
  const [presets, setPresets] = useState<AccountPreset[]>(INITIAL_PRESETS);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [saving, setSaving] = useState(false);

  const enabledAccounts = presets.filter((p) => p.enabled && p.name.trim().length > 0);

  const togglePreset = (id: string) => {
    setPresets((prev) => prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)));
  };

  const updatePreset = (id: string, patch: Partial<AccountPreset>) => {
    setPresets((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const finishOnboarding = async (skipPin: boolean) => {
    setPinError("");
    if (!skipPin && pin.length > 0 && !/^\d{4}$/.test(pin)) {
      setPinError(tr("PIN must be exactly 4 digits.", "يجب أن يكون الرمز 4 أرقام."));
      return;
    }

    setSaving(true);
    try {
      const pinHash = !skipPin && pin.length === 4 ? await hashPin(pin) : null;
      if (pinHash) {
        await setKeyringPin(pin);
      }

      for (const acc of enabledAccounts) {
        const parsedBal = Number.parseFloat(normalizeDigits(acc.balance));
        const safeBal = Number.isFinite(parsedBal) ? parsedBal : 0;
        addAccount({
          name: acc.name.trim(),
          type: acc.type,
          balance: safeBal,
          currency,
          color: ACCOUNT_TYPE_COLORS[acc.type],
        });
      }

      updateSettings({
        defaultCurrency: currency,
        pinHash,
        onboardingCompleted: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const themes: Array<{ id: ThemeMode; label: string; swatch: string }> = [
    {
      id: "system",
      label: tr("System", "النظام"),
      swatch: "linear-gradient(135deg,#f5f6f8 50%,#090b0e 50%)",
    },
    { id: "light", label: tr("Light", "فاتح"), swatch: "#f5f6f8" },
    { id: "dark", label: tr("Dark", "داكن"), swatch: "#090b0e" },
    { id: "amoled", label: tr("AMOLED", "أسود"), swatch: "#000000" },
  ];

  const presetIcon = (type: AccountType) =>
    type === "bank" ? (
      <Landmark size={18} />
    ) : type === "wallet" ? (
      <Smartphone size={18} />
    ) : (
      <Wallet size={18} />
    );

  return (
    <div className="min-h-[100dvh] bg-bg text-ink flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-lg space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <BrandLogo className="w-12 h-12 rounded-2xl border border-border" />
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {tr("Welcome to Walleteer", "مرحباً بك في Walleteer")}
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            {tr(
              "Private, offline-first wealth tracking on your device.",
              "متابعة خاصة وآمنة لأموالك بدون اتصال على جهازك.",
            )}
          </p>
        </div>

        {/* Step dots */}
        <div
          className="flex items-center justify-center gap-2"
          aria-label={`Step ${step + 1} of 4`}
        >
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={cn(
                "h-1.5 rounded-full transition-all",
                idx === step ? "w-8 bg-accent" : idx < step ? "w-3 bg-accent/50" : "w-3 bg-border",
              )}
            />
          ))}
        </div>

        <Card className="space-y-5 p-5 sm:p-6 shadow-modal">
          {step === 0 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted block">
                  {tr("Language", "اللغة")}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "en", label: "English (LTR)" },
                      { id: "ar", label: "العربية (RTL)" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ language: opt.id })}
                      className={cn(
                        "min-h-[44px] rounded-xl border text-xs font-semibold transition-colors",
                        lang === opt.id
                          ? "bg-accent text-on-accent border-accent"
                          : "bg-surface text-ink border-border hover:border-border-strong",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted block">
                  {tr("Theme", "المظهر")}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {themes.map((tOpt) => {
                    const active = (settings.theme ?? "dark") === tOpt.id;
                    return (
                      <button
                        key={tOpt.id}
                        type="button"
                        onClick={() => updateSettings({ theme: tOpt.id })}
                        className={cn(
                          "min-h-[46px] px-2.5 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2",
                          active
                            ? "bg-accent/12 text-accent border-accent/45"
                            : "bg-surface text-ink border-border hover:border-border-strong",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3.5 h-3.5 rounded-full border border-border-strong flex-shrink-0"
                          style={{ background: tOpt.swatch }}
                        />
                        <span>{tOpt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-border">
                <button
                  type="button"
                  data-testid="onboarding-demo-btn"
                  onClick={() => loadDemoData()}
                  className="w-full min-h-[44px] rounded-xl bg-surface hover:bg-card-elevated border border-border hover:border-border-strong text-xs font-semibold text-accent inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Sparkles size={15} />
                  <span>{tr("Explore with sample data", "تصفّح ببيانات تجريبية")}</span>
                </button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {tr("Base Currency", "العملة الأساسية")}
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  {tr(
                    "Choose the currency used for totals and reports.",
                    "اختر العملة الافتراضية للإجماليات والتقارير.",
                  )}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {CURRENCIES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    className={cn(
                      "min-h-[48px] rounded-xl border text-sm font-bold ltr-nums transition-colors",
                      currency === code
                        ? "bg-accent text-on-accent border-accent"
                        : "bg-bg text-ink border-border hover:border-accent/50",
                    )}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {tr("Create your first account", "أنشئ أول حساب")}
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  {tr(
                    "Enable at least one account and set its opening balance.",
                    "فعّل حساباً واحداً على الأقل وأدخل الرصيد الافتتاحي.",
                  )}
                </p>
              </div>
              <div className="space-y-2.5">
                {presets.map((p) => (
                  <div
                    key={p.id}
                    className={cn(
                      "rounded-xl border p-3 transition-colors space-y-2.5",
                      p.enabled ? "border-accent/60 bg-accent/5" : "border-border bg-bg",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => togglePreset(p.id)}
                      className="w-full flex items-center justify-between gap-2 text-start"
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                        <span className="text-accent">{presetIcon(p.type)}</span>
                        {tr(p.nameEn, p.nameAr)}
                      </span>
                      <span
                        className={cn(
                          "w-5 h-5 rounded-md border flex items-center justify-center",
                          p.enabled
                            ? "bg-accent border-accent text-on-accent"
                            : "border-border text-transparent",
                        )}
                      >
                        <Check size={13} />
                      </span>
                    </button>
                    {p.enabled && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) => updatePreset(p.id, { name: e.target.value })}
                          placeholder={tr("Account name", "اسم الحساب")}
                          className="input-base text-xs py-2 min-h-[38px]"
                        />
                        <input
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          value={p.balance}
                          onChange={(e) => updatePreset(p.id, { balance: e.target.value })}
                          placeholder="0"
                          className="input-base text-xs py-2 min-h-[38px] ltr-nums"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent flex items-center justify-center flex-shrink-0">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    {tr("Optional Security PIN", "رمز حماية اختياري")}
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    {tr(
                      "Protect your financial records with a 4-digit PIN (you can change it anytime in Settings).",
                      "احمِ بياناتك المالية برمز مكوّن من 4 أرقام (يمكنك تغييره لاحقاً من الإعدادات).",
                    )}
                  </p>
                </div>
              </div>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                dir="ltr"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="••••"
                aria-label={tr("4-digit PIN", "رمز من 4 أرقام")}
                className="input-base text-center text-2xl tracking-[0.5em] font-bold ltr-nums"
              />
              {pinError && <p className="text-xs text-down">{pinError}</p>}
            </div>
          )}

          {/* Footer navigation */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
            {step > 0 ? (
              <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                {isRtl ? <ArrowRight size={15} /> : <ArrowLeft size={15} />}
                <span>{tr("Back", "رجوع")}</span>
              </Button>
            ) : (
              <span />
            )}

            {step < 3 ? (
              <Button
                onClick={() => setStep((s) => Math.min(3, s + 1))}
                disabled={step === 2 && enabledAccounts.length === 0}
              >
                <span>{tr("Continue", "متابعة")}</span>
                {isRtl ? <ArrowLeft size={15} /> : <ArrowRight size={15} />}
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  disabled={saving}
                  onClick={() => void finishOnboarding(true)}
                >
                  {tr("Skip", "تخطي")}
                </Button>
                <Button disabled={saving} onClick={() => void finishOnboarding(false)}>
                  {tr("Finish", "إنهاء")}
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
