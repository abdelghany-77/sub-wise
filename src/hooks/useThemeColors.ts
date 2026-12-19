import { useEffect, useState } from "react";

export interface ThemeColors {
  bg: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  up: string;
  down: string;
  amber: string;
  sky: string;
}

const FALLBACK_COLORS: ThemeColors = {
  bg: "#0b0f17",
  card: "#141b29",
  border: "#232c3f",
  text: "#f1f5f9",
  muted: "#94a3b8",
  accent: "#60a5fa",
  onAccent: "#0b0f17",
  up: "#34d399",
  down: "#fb7185",
  amber: "#f59e0b",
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
  return {
    bg: pick("--bg", FALLBACK_COLORS.bg),
    card: pick("--card", FALLBACK_COLORS.card),
    border: pick("--border", FALLBACK_COLORS.border),
    text: pick("--text", FALLBACK_COLORS.text),
    muted: pick("--muted", FALLBACK_COLORS.muted),
    accent: pick("--accent", FALLBACK_COLORS.accent),
    onAccent: pick("--on-accent", FALLBACK_COLORS.onAccent),
    up: pick("--up", FALLBACK_COLORS.up),
    down: pick("--down", FALLBACK_COLORS.down),
    amber: FALLBACK_COLORS.amber,
    sky: FALLBACK_COLORS.sky,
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
