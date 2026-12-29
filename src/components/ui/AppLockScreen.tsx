import { useState, useEffect, useCallback, useRef } from "react";
import { Delete, Fingerprint, Lock, ShieldCheck } from "lucide-react";
import { hashPin } from "../../lib/utils";
import { isBiometricAvailable, verifyBiometric } from "../../lib/biometricAuth";
import { translate, useT } from "../../lib/i18n";
import type { AppLanguage } from "../../types";
import { BrandLogo } from "./BrandLogo";

interface AppLockScreenProps {
  expectedHash?: string | null;
  biometricCredentialId?: string | null;
  onVerifyPin?: (pin: string) => Promise<boolean>;
  onVerifyBiometric?: () => Promise<boolean>;
  onPinVerified?: (pin: string) => void | Promise<void>;
  langOverride?: AppLanguage;
  onUnlock: () => void;
}

export function AppLockScreen({
  expectedHash,
  biometricCredentialId,
  onVerifyPin,
  onVerifyBiometric,
  onPinVerified,
  langOverride,
  onUnlock,
}: AppLockScreenProps) {
  const { t: storeT } = useT();
  const t = useCallback(
    (key: string) => (langOverride ? translate(langOverride, key) : storeT(key)),
    [langOverride, storeT],
  );
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [bioReady, setBioReady] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const autoPromptedRef = useRef(false);

  const handleBiometricUnlock = useCallback(async () => {
    if ((!biometricCredentialId && !onVerifyBiometric) || bioBusy) return;
    setBioBusy(true);
    setError(false);
    try {
      const ok = onVerifyBiometric
        ? await onVerifyBiometric()
        : biometricCredentialId
          ? await verifyBiometric(biometricCredentialId)
          : false;
      if (ok) {
        onUnlock();
      }
    } finally {
      setBioBusy(false);
    }
  }, [biometricCredentialId, onVerifyBiometric, bioBusy, onUnlock]);

  useEffect(() => {
    if (!biometricCredentialId && !onVerifyBiometric) {
      setBioReady(false);
      return;
    }
    let active = true;
    isBiometricAvailable().then((avail) => {
      if (!active) return;
      setBioReady(avail);
      if (avail && !autoPromptedRef.current) {
        autoPromptedRef.current = true;
        handleBiometricUnlock();
      }
    });
    return () => {
      active = false;
    };
  }, [biometricCredentialId, onVerifyBiometric, handleBiometricUnlock]);

  const verifyPin = useCallback(
    async (candidate: string) => {
      setChecking(true);
      let ok = false;
      if (onVerifyPin) {
        ok = await onVerifyPin(candidate);
      } else if (expectedHash) {
        const hashed = await hashPin(candidate);
        ok = hashed === expectedHash;
      }
      if (ok) {
        setError(false);
        await onPinVerified?.(candidate);
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => {
          setPin("");
          setChecking(false);
        }, 420);
      }
    },
    [expectedHash, onVerifyPin, onPinVerified, onUnlock],
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (checking || pin.length >= 4) return;
      setError(false);
      const next = pin + digit;
      setPin(next);
      if (next.length === 4) {
        verifyPin(next);
      }
    },
    [checking, pin, verifyPin],
  );

  const handleBackspace = useCallback(() => {
    if (checking) return;
    setError(false);
    setPin((prev) => prev.slice(0, -1));
  }, [checking]);

  // Keyboard support for desktop/hardware keyboards
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleDigit, handleBackspace]);

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "bio", "0", "del"];

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-bg px-6 py-8 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] select-none"
    >
      <div className="w-full max-w-xs flex flex-col items-center">
        <div className="relative mb-5">
          <BrandLogo className="w-16 h-16 rounded-card border border-border" />
          <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-xl bg-card border border-border flex items-center justify-center">
            {checking && !error ? (
              <ShieldCheck size={14} className="text-up" />
            ) : (
              <Lock size={13} className="text-accent" />
            )}
          </span>
        </div>

        <h1 className="text-xl font-bold text-ink tracking-tight text-center">{t("pin.title")}</h1>
        <p className="text-xs text-muted mt-1 text-center">
          {bioReady ? t("pin.bioSubtitle") : t("pin.subtitle")}
        </p>

        {/* 4 PIN Dots */}
        <div className="flex items-center justify-center gap-4 my-7" aria-label="PIN progress">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full transition-colors duration-150 ${
                  error ? "bg-down" : filled ? "bg-accent" : "bg-card border border-border"
                }`}
              />
            );
          })}
        </div>

        <div className="h-5 mb-4 text-center">
          {error && <p className="text-xs font-medium text-down">{t("pin.wrong")}</p>}
        </div>

        {/* Mobile-Ergonomic Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3 w-full max-w-[264px]">
          {keys.map((k, idx) => {
            if (k === "bio") {
              if (!bioReady) return <div key={`empty-${idx}`} />;
              return (
                <button
                  key="bio"
                  type="button"
                  onClick={handleBiometricUnlock}
                  disabled={bioBusy}
                  aria-label="Unlock with Biometrics"
                  className="h-14 rounded-card bg-accent/12 hover:bg-accent/20 border border-accent/35 flex items-center justify-center text-accent transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                >
                  <Fingerprint size={22} />
                </button>
              );
            }
            if (k === "del") {
              return (
                <button
                  key="del"
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Delete digit"
                  className="h-14 rounded-card bg-surface hover:bg-card-elevated hover:border-border-strong border border-border flex items-center justify-center text-muted hover:text-ink transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                >
                  <Delete size={20} />
                </button>
              );
            }
            return (
              <button
                key={k}
                type="button"
                onClick={() => handleDigit(k)}
                className="h-14 rounded-card bg-card hover:bg-card-elevated hover:border-border-strong active:bg-accent active:text-on-accent active:border-accent border border-border text-xl font-semibold text-ink tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
