import { useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import {
  formatCurrency,
  tryAccountBalanceInBase,
  tryAmountInBase,
  todayISO,
  cn,
} from "../../lib/utils";
import { useT } from "../../lib/i18n";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-2.5 shadow-xl">
      <p className="text-white/50 text-[11px] mb-0.5 ltr-nums">{label}</p>
      <p className="text-white font-bold font-mono text-xs tabular-nums ltr-nums">
        {payload[0].value < 0 ? "-" : ""}
        {formatCurrency(payload[0].value)}
      </p>
    </div>
  );
}

export function BalanceTrendChart() {
  const { transactions, accounts, exchangeRates, privacyMode } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      accounts: s.accounts,
      exchangeRates: s.exchangeRates,
      privacyMode: s.privacyMode,
    })),
  );
  const { tr } = useT();

  const chartData = useMemo(() => {
    if (transactions.length === 0) return [];

    const accMap = new Map(accounts.map((a) => [a.id, a]));

    // Current total balance across ALL accounts expressed in base currency (EGP)
    const currentTotalBase = accounts.reduce(
      (sum, acc) => sum + (tryAccountBalanceInBase(acc, exchangeRates) ?? 0),
      0,
    );

    // Aggregate net base-currency balance change per calendar day
    // Transfers between own accounts do not change total portfolio balance (except minor FX spread)
    const dailyChange = new Map<string, number>();
    const dateSet = new Set<string>();

    for (const tx of transactions) {
      dateSet.add(tx.date);
      let delta = 0;
      if (tx.type === "income") {
        delta =
          tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ??
          0;
      } else if (tx.type === "expense") {
        delta = -(
          tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ??
          0
        );
      } else if (tx.type === "transfer" && tx.toAccountId) {
        const outBase =
          tryAmountInBase(tx.amount, accMap.get(tx.accountId), exchangeRates) ??
          0;
        const inBase =
          tryAmountInBase(
            tx.toAmount ?? tx.amount,
            accMap.get(tx.toAccountId),
            exchangeRates,
          ) ?? 0;
        delta = inBase - outBase;
      }
      dailyChange.set(tx.date, (dailyChange.get(tx.date) ?? 0) + delta);
    }

    const todayStr = todayISO();
    const uniqueDates = Array.from(dateSet)
      .filter((d) => d <= todayStr)
      .sort();

    if (uniqueDates.length === 0) return [];

    let running = currentTotalBase;
    const history: Array<{ date: string; balance: number }> = [];

    // Walk backwards from today's balance
    const lastTxDate = uniqueDates[uniqueDates.length - 1];
    if (lastTxDate !== todayStr) {
      history.unshift({
        date: todayStr.slice(5),
        balance: Math.round(running),
      });
    }

    for (let i = uniqueDates.length - 1; i >= 0; i--) {
      const d = uniqueDates[i];
      history.unshift({
        date: d.slice(5),
        balance: Math.round(running),
      });
      running -= dailyChange.get(d) ?? 0;
    }

    return history.slice(-14);
  }, [transactions, accounts, exchangeRates]);

  if (chartData.length < 2) {
    return (
      <Card className="min-h-[320px] flex flex-col justify-between p-4 sm:p-5">
        <div>
          <h3 className="text-sm font-semibold text-white">
            {tr("Balance Trend", "تطور الرصيد")}
          </h3>
          <p className="text-[11px] text-white/40">
            {tr("Total portfolio progression (EGP)", "تطور إجمالي الأرصدة (ج.م)")}
          </p>
        </div>
        <div className="flex-1 flex items-center justify-center text-white/30 text-xs text-center">
          {tr(
            "Need at least 2 transaction days to display trend",
            "يلزم وجود يومين من المعاملات على الأقل لعرض الاتجاه",
          )}
        </div>
      </Card>
    );
  }

  const firstBal = chartData[0]?.balance ?? 0;
  const lastBal = chartData[chartData.length - 1]?.balance ?? 0;
  const periodDelta = lastBal - firstBal;

  return (
    <Card className="flex flex-col justify-between p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2 mb-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-white">
            {tr("Portfolio Balance Trend", "تطور رصيد المحفظة")}
          </h3>
          <p className="text-[11px] text-white/40">
            {tr("Total balance across accounts (EGP)", "إجمالي الرصيد عبر الحسابات (ج.م)")}
          </p>
        </div>
        <span
          className={cn(
            "px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ltr-nums",
            periodDelta >= 0
              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/25"
              : "bg-rose-500/15 text-rose-300 border-rose-500/25",
            privacyMode && "privacy-blur",
          )}
        >
          {periodDelta >= 0 ? "+" : "-"}
          {formatCurrency(periodDelta)}
        </span>
      </div>

      <div
        dir="ltr"
        className={cn(
          "w-full h-[240px] transition-all duration-300",
          privacyMode && "privacy-blur pointer-events-none",
        )}
      >
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart
            data={chartData}
            margin={{ top: 8, right: 8, bottom: 0, left: -10 }}
          >
            <defs>
              <linearGradient id="balanceGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.05)"
              vertical={false}
            />
            <XAxis
              dataKey="date"
              tick={{ fill: "rgba(255,255,255,0.35)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fill: "rgba(255,255,255,0.35)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) =>
                Math.abs(v) >= 1000
                  ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`
                  : String(v)
              }
              width={40}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="balance"
              stroke="#3B82F6"
              strokeWidth={2}
              fill="url(#balanceGradient)"
              isAnimationActive={false}
              dot={false}
              activeDot={{
                r: 4,
                fill: "#3B82F6",
                stroke: "#fff",
                strokeWidth: 2,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
