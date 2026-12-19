import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import type { ThemeMode } from "../store/types";

export type ResolvedTheme = "light" | "dark" | "amoled";

const THEME_BG: Record<ResolvedTheme, string> = {
  light: "#f8fafc",
  dark: "#0b0f17",
  amoled: "#000000",
};

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === "light" || mode === "dark" || mode === "amoled") {
    return mode;
  }
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "dark";
}

export function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.classList.toggle("dark", resolved !== "light");

    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = THEME_BG[resolved];
  }

  if (Capacitor.isNativePlatform()) {
    StatusBar.setStyle({ style: resolved === "light" ? Style.Light : Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: THEME_BG[resolved] }).catch(() => {});
  }

  return resolved;
}

export function subscribeSystemTheme(mode: ThemeMode, onUpdate: () => void): () => void {
  if (
    mode !== "system" ||
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => {};
  }
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = () => onUpdate();
  mq.addEventListener("change", handler);
  return () => mq.removeEventListener("change", handler);
}
