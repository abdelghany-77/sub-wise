import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useThemeColors } from "../../hooks/useThemeColors";
import { formatCurrency } from "../../lib/utils";
import type { ForecastPoint } from "../../lib/forecast";

interface ForecastChartProps {
  points: ForecastPoint[];
  privacyMode: boolean;
  height?: number;
}

export function ForecastChart({ points, privacyMode, height = 210 }: ForecastChartProps) {
  const colors = useThemeColors();
  const hasNegative = points.some((p) => p.balance < 0);
  const strokeColor = hasNegative ? colors.down : colors.accent;

  return (
    <div className={privacyMode ? "privacy-blur w-full" : "w-full"} style={{ height }} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={strokeColor} stopOpacity={0.28} />
              <stop offset="95%" stopColor={strokeColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: colors.muted }}
            axisLine={false}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            tick={{ fontSize: 10, fill: colors.muted }}
            axisLine={false}
            tickLine={false}
            width={56}
            tickFormatter={(v: number) =>
              Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v))
            }
          />
          {hasNegative && <ReferenceLine y={0} stroke={colors.down} strokeDasharray="4 4" />}
          <Tooltip
            contentStyle={{
              backgroundColor: colors.card,
              border: `1px solid ${colors.border}`,
              borderRadius: 12,
              fontSize: 12,
              color: colors.text,
            }}
            formatter={(value: number) => [formatCurrency(value, "EGP"), "Projected Balance"]}
          />
          <Area
            type="monotone"
            dataKey="balance"
            stroke={strokeColor}
            strokeWidth={2}
            fill="url(#forecastGrad)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
