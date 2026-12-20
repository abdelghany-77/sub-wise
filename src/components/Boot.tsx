import { useCallback, useEffect, useState } from "react";
import App from "../App";
import { AppLockScreen } from "./ui/AppLockScreen";
import { PageSkeleton } from "./ui/Skeleton";
import { useStore } from "../store/useStore";
import { applyTheme } from "../lib/theme";
import { safeStorage } from "../lib/safeStorage";
import { isEncryptedEnvelope } from "../lib/crypto/encryptedCodec";
import {
  initDeviceKeyring,
  inspectKeyring,
  unlockWithBiometric,
  unlockWithPin,
} from "../lib/crypto/keyring";
import { flushAllStorage, forceRewriteAllStores, rawKvGet } from "../lib/storage/splitStorage";
import type { AppLanguage } from "../types";
import type { ThemeMode } from "../store/types";

const UI_HINT_KEY = "walleteer-ui-hint";
const LEGACY_KEYS = [
  "walleteer-wealth-data",
  "walleteer-investments-portfolio",
  "subwise-wealth-data",
];

function readUiHint(): { lang: AppLanguage; theme: ThemeMode } {
  try {
    const raw = localStorage.getItem(UI_HINT_KEY);
    if (!raw) return { lang: "en", theme: "dark" };
    const parsed = JSON.parse(raw) as { lang?: string; theme?: string };
    const lang: AppLanguage = parsed.lang === "ar" ? "ar" : "en";
    const theme: ThemeMode =
      parsed.theme === "light" ||
      parsed.theme === "dark" ||
      parsed.theme === "amoled" ||
      parsed.theme === "system"
        ? parsed.theme
        : "dark";
    return { lang, theme };
  } catch {
    return { lang: "en", theme: "dark" };
  }
}

async function migratePlaintextAndCleanup(): Promise<void> {
  try {
    const meta = await rawKvGet<{ version: number; keys: string[] }>("walleteer-wealth-data::meta");
    let needsRewrite = false;
    if (meta && Array.isArray(meta.keys)) {
      for (const k of meta.keys) {
        const rawVal = await rawKvGet<unknown>(`walleteer-wealth-data::${k}`);
        if (rawVal !== undefined && !isEncryptedEnvelope(rawVal)) {
          needsRewrite = true;
          break;
        }
      }
    }

    if (needsRewrite) {
      await forceRewriteAllStores();
      await flushAllStorage();
    }

    // Only erase legacy plaintext copies after verifying encrypted IDB metadata is present
    const verifiedMeta = await rawKvGet<{ version: number; keys: string[] }>(
      "walleteer-wealth-data::meta",
    );
    if (verifiedMeta && Array.isArray(verifiedMeta.keys)) {
      const sampleKey = verifiedMeta.keys[0];
      const sampleVal = sampleKey
        ? await rawKvGet<unknown>(`walleteer-wealth-data::${sampleKey}`)
        : null;
      if (!sampleKey || isEncryptedEnvelope(sampleVal)) {
        await Promise.all(
          LEGACY_KEYS.map((k) => Promise.resolve(safeStorage.removeItem(k)).catch(() => {})),
        );
      }
    }
  } catch (err) {
    console.warn("[Boot] Plaintext migration check failed:", err);
  }
}

type BootPhase = "checking" | "locked" | "hydrating" | "ready";

export function Boot() {
  const [phase, setPhase] = useState<BootPhase>("checking");
  const [bioCredId, setBioCredId] = useState<string | null>(null);
  const [uiHint] = useState(() => readUiHint());

  useEffect(() => {
    applyTheme(uiHint.theme);
    document.documentElement.dir = uiHint.lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = uiHint.lang;
  }, [uiHint]);

  const hydrateAndReady = useCallback(async () => {
    setPhase("hydrating");
    try {
      await useStore.persist.rehydrate();
      // Rehydrate investments lazily so it remains outside the static entry bundle
      import("../store/useInvestmentsStore")
        .then(async ({ useInvestmentsStore }) => {
          await useInvestmentsStore.persist.rehydrate();
        })
        .catch(() => {});
      await migratePlaintextAndCleanup();
    } catch (err) {
      console.warn("[Boot] Hydration failed:", err);
    } finally {
      setPhase("ready");
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const info = await inspectKeyring();
        if (!active) return;
        if (info.mode === "pin" && !info.unlocked) {
          setBioCredId(info.biometricCredentialId);
          setPhase("locked");
          return;
        }
        await initDeviceKeyring();
        if (!active) return;
        await hydrateAndReady();
      } catch (err) {
        console.warn("[Boot] Keyring init failed:", err);
        if (active) await hydrateAndReady();
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrateAndReady]);

  if (phase === "locked") {
    return (
      <AppLockScreen
        biometricCredentialId={bioCredId}
        onVerifyPin={unlockWithPin}
        onVerifyBiometric={bioCredId ? unlockWithBiometric : undefined}
        langOverride={uiHint.lang}
        onUnlock={() => void hydrateAndReady()}
      />
    );
  }

  if (phase !== "ready") {
    return (
      <div className="min-h-[100dvh] bg-bg">
        <PageSkeleton />
      </div>
    );
  }

  return <App />;
}
