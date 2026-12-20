import { useStore } from "../../store/useStore";
import {
  ACCOUNT_TYPE_LABELS,
  ASSET_TYPE_LABELS,
  type AccountType,
  type AppLanguage,
} from "../../types";
import type { SignalVerdict } from "../../types/investments";
import { VERDICT_META } from "../taVerdictMeta";
import { AR, ACCOUNT_TYPE_AR, ASSET_TYPE_AR, CATEGORY_AR, VERDICT_AR } from "./ar";
import { EN } from "./en";

export { EN, AR };

export function translate(lang: AppLanguage, key: string, fallback?: string): string {
  const dict = lang === "ar" ? AR : EN;
  return dict[key] ?? EN[key] ?? fallback ?? key;
}

export function translateCategory(category: string, lang: AppLanguage): string {
  if (lang !== "ar") return category;
  return CATEGORY_AR[category] ?? category;
}

export function translateAccountType(type: AccountType, lang: AppLanguage): string {
  if (lang !== "ar") {
    return ACCOUNT_TYPE_LABELS[type] ?? type;
  }
  return ACCOUNT_TYPE_AR[type] ?? type;
}

export function translateAssetType(assetType: string, lang: AppLanguage): string {
  if (lang !== "ar") {
    return ASSET_TYPE_LABELS[assetType as keyof typeof ASSET_TYPE_LABELS] ?? assetType;
  }
  return ASSET_TYPE_AR[assetType] ?? assetType;
}

export function translateVerdict(verdict: SignalVerdict, lang: AppLanguage): string {
  if (lang === "ar") {
    return VERDICT_AR[verdict] ?? verdict;
  }
  return VERDICT_META[verdict]?.label ?? verdict;
}

export function useT() {
  const rawLang = useStore((s) => s.settings.language);
  const lang: AppLanguage = rawLang === "ar" ? "ar" : "en";
  const isRtl = lang === "ar";
  const t = (key: string, fallback?: string) => translate(lang, key, fallback);
  const tr = (en: string, ar: string) => (isRtl ? ar : en);
  return { t, tr, lang, isRtl };
}
