import { useId } from "react";
import type { CandlePoint } from "../../types/investments";
import { useThemeColors } from "../../hooks/useThemeColors";

interface SparklineProps {
  candles: CandlePoint[];
  /** Number of recent trading days to plot (default 30) */
  points?: number;
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Lightweight 30-day inline SVG sparkline for stock & gold rows (Apple Stocks / Thndr style).
 */
export function Sparkline({
  candles,
  points = 30,
  width = 76,
  height = 28,
  className,
}: SparklineProps) {
  const gradId = useId().replace(/:/g, "");
  const themeColors = useThemeColors();
  const safe = Array.isArray(candles)
    ? candles
        .map((c) => c.close)
        .filter((v) => typeof v === "number" && Number.isFinite(v) && v > 0)
        .slice(-points)
    : [];

  if (safe.length < 2) {
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className={className}
        aria-hidden="true"
      >
        <line
          x1={2}
          y1={height / 2}
          x2={width - 2}
          y2={height / 2}
          stroke={themeColors.border}
          strokeWidth={1.25}
          strokeDasharray="2 2"
        />
      </svg>
    );
  }

  const first = safe[0];
  const last = safe[safe.length - 1];
  const isUp = last >= first;
  const strokeColor = isUp ? themeColors.up : themeColors.down;

  let min = safe[0];
  let max = safe[0];
  for (const v of safe) {
    if (v < min) min = v;
    if (v > max) max = v;
  }

  const padY = 3;
  const padX = 1.5;
  const span = max - min;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const coords = safe.map((v, idx) => {
    const x = padX + (idx / (safe.length - 1)) * usableW;
    const y = span > 0 ? padY + usableH - ((v - min) / span) * usableH : height / 2;
    return [Number(x.toFixed(2)), Number(y.toFixed(2))] as const;
  });

  const linePath = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ");
  const areaPath = `${linePath} L${coords[coords.length - 1][0]},${height} L${coords[0][0]},${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      aria-label={`30-day trend ${isUp ? "up" : "down"}`}
      role="img"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.26" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.65}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
