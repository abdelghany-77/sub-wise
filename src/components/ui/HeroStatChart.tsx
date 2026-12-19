import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatCurrency } from "../../lib/utils";
import type { HeroStatPoint } from "./HeroStat";

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const val = payload[0].value;
  return (
    <div className="bg-card border border-border rounded-xl px-3 py-2">
      <p className="text-xs text-muted ltr-nums">{label}</p>
      <p className="text-sm font-bold text-ink ltr-nums tabular-nums mt-0.5">
        {val < 0 ? "-" : ""}
        {formatCurrency(Math.abs(val))}
      </p>
    </div>
  );
}

export default function HeroStatChart({
  data,
  chartHeight,
}: {
  data: HeroStatPoint[];
  chartHeight: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={chartHeight}>
      <AreaChart
        data={data}
        margin={{ top: 6, right: 4, bottom: 0, left: -14 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="var(--border)"
          vertical={false}
        />
        <XAxis
          dataKey="label"
          tick={{ fill: "var(--muted)", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          domain={["auto", "auto"]}
          tick={{ fill: "var(--muted)", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={44}
          tickFormatter={(v: number) =>
            Math.abs(v) >= 1000
              ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`
              : String(v)
          }
        />
        <Tooltip content={<ChartTooltip />} />
        <Area
          type="monotone"
          dataKey="value"
          stroke="var(--accent)"
          strokeWidth={2}
          fill="var(--accent)"
          fillOpacity={0.14}
          isAnimationActive={false}
          dot={false}
          activeDot={{
            r: 4,
            fill: "var(--accent)",
            stroke: "var(--bg)",
            strokeWidth: 2,
          }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
