import { useEffect, useState } from "react";

export interface ThemeColors {
  bg: string;
  surface: string;
  card: string;
  cardElevated: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  up: string;
  down: string;
  warn: string;
  info: string;
  amber: string;
  sky: string;
}

const FALLBACK_COLORS: ThemeColors = {
  bg: "#090b0e",
  surface: "#101318",
  card: "#141820",
  cardElevated: "#1b212c",
  border: "#232a36",
  borderStrong: "#313b4c",
  text: "#f4f6f9",
  muted: "#919bae",
  accent: "#5b8def",
  onAccent: "#070b12",
  up: "#22c58b",
  down: "#f2667d",
  warn: "#f0b429",
  info: "#38bdf8",
  amber: "#f0b429",
  sky: "#38bdf8",
};

function readThemeColors(): ThemeColors {
  if (typeof document === "undefined" || typeof getComputedStyle === "undefined") {
    return FALLBACK_COLORS;
  }
  const styles = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => {
    const val = styles.getPropertyValue(name).trim();
    return val || fallback;
  };
  const warn = pick("--warn", FALLBACK_COLORS.warn);
  const info = pick("--info", FALLBACK_COLORS.info);
  return {
    bg: pick("--bg", FALLBACK_COLORS.bg),
    surface: pick("--surface", FALLBACK_COLORS.surface),
    card: pick("--card", FALLBACK_COLORS.card),
    cardElevated: pick("--card-elevated", FALLBACK_COLORS.cardElevated),
    border: pick("--border", FALLBACK_COLORS.border),
    borderStrong: pick("--border-strong", FALLBACK_COLORS.borderStrong),
    text: pick("--text", FALLBACK_COLORS.text),
    muted: pick("--muted", FALLBACK_COLORS.muted),
    accent: pick("--accent", FALLBACK_COLORS.accent),
    onAccent: pick("--on-accent", FALLBACK_COLORS.onAccent),
    up: pick("--up", FALLBACK_COLORS.up),
    down: pick("--down", FALLBACK_COLORS.down),
    warn,
    info,
    amber: warn,
    sky: info,
  };
}

export function useThemeColors(): ThemeColors {
  const [colors, setColors] = useState<ThemeColors>(() => readThemeColors());

  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") {
      return;
    }
    const observer = new MutationObserver(() => {
      setColors(readThemeColors());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  return colors;
}
