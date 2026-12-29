import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Crosshair,
  Layers,
  ReceiptText,
  Repeat,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import type { Insight, InsightSeverity } from "../../hooks/useDashboardInsights";
import { Card } from "../ui/Card";
import { MoneyValue } from "../ui/MoneyValue";
import { TransactionDetailModal } from "../transactions/TransactionDetailModal";
import { TX_TYPE_META, getCategoryColor, getCategoryIcon } from "../transactions/transactionMeta";
import {
  addDaysISO,
  cn,
  formatDayLabel,
  getAccountBalanceCurrency,
  parseLocalDate,
  todayISO,
} from "../../lib/utils";
import { translateCategory, useT } from "../../lib/i18n";
import type { Transaction } from "../../types";
import type { Page } from "../layout/Sidebar";

type FeedTab = "activity" | "alerts";

const ICON_MAP: Record<string, React.ComponentType<{ size?: number }>> = {
  TrendingUp,
  TrendingDown,
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CalendarCheck,
  UserCheck,
  Target,
  ShieldAlert,
  Crosshair,
};

const SEVERITY_CLASS: Record<InsightSeverity, string> = {
  bad: "bg-down/12 text-down border-down/30",
  warn: "bg-warn/12 text-warn border-warn/30",
  good: "bg-up/12 text-up border-up/30",
  info: "bg-accent/12 text-accent border-accent/30",
};

interface DashboardActionFeedProps {
  showActivity: boolean;
  showBills: boolean;
  showInsights: boolean;
  insights: Insight[];
  onNavigate: (page: Page) => void;
}

export function DashboardActionFeed({
  showActivity,
  showBills,
  showInsights,
  insights,
  onNavigate,
}: DashboardActionFeedProps) {
  const {
    transactions,
    accounts,
    recurring,
    installments,
    customCategories,
    privacyMode,
    getAccountById,
    markBillAsPaid,
    payInstallment,
  } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      accounts: s.accounts,
      recurring: s.recurring,
      installments: s.installments,
      customCategories: s.customCategories,
      privacyMode: s.privacyMode,
      getAccountById: s.getAccountById,
      markBillAsPaid: s.markBillAsPaid,
      payInstallment: s.payInstallment,
    })),
  );
  const { tr, lang, isRtl } = useT();
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const showAlertsTab = showBills || showInsights;
  const [tab, setTab] = useState<FeedTab>(showActivity ? "activity" : "alerts");

  useEffect(() => {
    if (tab === "activity" && !showActivity && showAlertsTab) setTab("alerts");
    if (tab === "alerts" && !showAlertsTab && showActivity) setTab("activity");
  }, [tab, showActivity, showAlertsTab]);

  const recent = useMemo(
    () =>
      [...transactions]
        .sort(
          (a, b) =>
            (b.date ?? "").localeCompare(a.date ?? "") ||
            (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
        )
        .slice(0, 5),
    [transactions],
  );

  const upcomingItems = useMemo(() => {
    if (!showBills) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = todayISO();
    const in7DaysStr = addDaysISO(7);
    const past14DaysStr = addDaysISO(-14);
    const accMap = new Map(accounts.map((a) => [a.id, a]));

    const labelFor = (dueDate: string) => {
      const diff = Math.round((parseLocalDate(dueDate).getTime() - today.getTime()) / 864e5);
      if (dueDate < todayStr) return { label: tr("Overdue", "متأخر"), urgent: true };
      if (diff <= 0) return { label: tr("Today", "اليوم"), urgent: true };
      if (diff === 1) return { label: tr("Tomorrow", "غداً"), urgent: true };
      return { label: tr(`${diff}d`, `${diff}ي`), urgent: false };
    };

    return [
      ...recurring
        .filter(
          (r) =>
            r.type === "expense" &&
            r.status !== "paused" &&
            r.nextDueDate <= in7DaysStr &&
            r.nextDueDate >= past14DaysStr,
        )
        .map((bill) => {
          const account = accMap.get(bill.accountId);
          return {
            id: bill.id,
            kind: "bill" as const,
            name: bill.name,
            amount: bill.amount,
            currency: getAccountBalanceCurrency(account),
            dueDate: bill.nextDueDate,
            due: labelFor(bill.nextDueDate),
          };
        }),
      ...(installments ?? [])
        .filter(
          (inst) =>
            inst.status === "active" &&
            inst.nextDueDate <= in7DaysStr &&
            inst.nextDueDate >= past14DaysStr,
        )
        .map((inst) => {
          const account = accMap.get(inst.accountId);
          return {
            id: inst.id,
            kind: "installment" as const,
            name: inst.name,
            amount: inst.monthlyAmount,
            currency: getAccountBalanceCurrency(account),
            dueDate: inst.nextDueDate,
            due: labelFor(inst.nextDueDate),
          };
        }),
    ]
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 4);
  }, [showBills, recurring, installments, accounts, tr]);

  if (!showActivity && !showAlertsTab) return null;

  const badgeCount = upcomingItems.length + (showInsights ? insights.length : 0);

  return (
    <Card padding="sm" className="flex flex-col gap-3 h-full !p-4 min-w-0">
      {/* Header Tabs */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border">
        <div
          role="tablist"
          aria-label={tr("Activity & Alerts", "النشاط والتنبيهات")}
          className="inline-flex items-center gap-0.5 segmented-bar"
        >
          {showActivity && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "activity"}
              onClick={() => setTab("activity")}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap",
                tab === "activity" ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
              )}
            >
              <ReceiptText size={13} />
              <span>{tr("Activity", "المعاملات")}</span>
            </button>
          )}
          {showAlertsTab && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "alerts"}
              onClick={() => setTab("alerts")}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap",
                tab === "alerts" ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
              )}
            >
              <Bell size={13} />
              <span>{tr("Bills & Alerts", "الفواتير والتنبيهات")}</span>
              {badgeCount > 0 && (
                <span
                  className={cn(
                    "min-w-[18px] h-[18px] px-1 rounded-md text-[10px] font-bold flex items-center justify-center ltr-nums",
                    tab === "alerts" ? "bg-on-accent/20 text-on-accent" : "bg-down/15 text-down",
                  )}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate(tab === "activity" ? "transactions" : "commitments")}
          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-accent hover:underline whitespace-nowrap"
        >
          <span>{tab === "activity" ? tr("All", "الكل") : tr("Manage", "إدارة")}</span>
          <ArrowRight size={12} className={cn(isRtl && "rotate-180")} />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-[245px] max-h-[310px] overflow-y-auto space-y-1.5 pe-0.5">
        {tab === "activity" &&
          (recent.length === 0 ? (
            <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-muted text-xs gap-2">
              <ReceiptText size={22} className="opacity-40" />
              <p>{tr("No transactions recorded yet.", "لا توجد معاملات مسجّلة بعد.")}</p>
            </div>
          ) : (
            recent.map((tx) => {
              const fromAcc = getAccountById(tx.accountId);
              const fromCur = getAccountBalanceCurrency(fromAcc);
              const meta = TX_TYPE_META[tx.type];
              const catColor = getCategoryColor(tx, customCategories);
              const Icon = getCategoryIcon(tx.category, tx.type);
              const displayTitle = tx.note || translateCategory(tx.category, lang);

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-surface/65 hover:bg-card-elevated border border-transparent hover:border-border transition-colors text-start"
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center border border-border bg-card flex-shrink-0"
                    style={{ color: catColor }}
                  >
                    <Icon size={14} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink truncate flex items-center gap-1">
                      <span className="truncate">{displayTitle}</span>
                      {tx.isRecurring && <Repeat size={10} className="text-accent flex-shrink-0" />}
                    </p>
                    <p className="text-[10px] text-muted truncate">
                      {fromAcc?.name || tr("Account", "حساب")} ·{" "}
                      <span className="ltr-nums">{formatDayLabel(tx.date)}</span>
                    </p>
                  </div>
                  <MoneyValue
                    amount={tx.amount}
                    currency={fromCur}
                    sign={meta.sign === "+" ? "+" : meta.sign === "-" ? "-" : "none"}
                    decimals={0}
                    size="xs"
                    privacyMode={privacyMode}
                    className={cn("font-bold flex-shrink-0", meta.text)}
                  />
                </button>
              );
            })
          ))}

        {tab === "alerts" && (
          <div className="space-y-2">
            {showBills && upcomingItems.length > 0 && (
              <div className="space-y-1.5">
                {upcomingItems.map((item) => (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className={cn(
                      "flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-bg border",
                      item.due.urgent ? "border-down/40" : "border-border",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-ink truncate flex items-center gap-1">
                        {item.kind === "installment" && (
                          <Layers size={11} className="text-accent flex-shrink-0" />
                        )}
                        <span className="truncate">{item.name}</span>
                      </p>
                      <p
                        className={cn(
                          "text-[10px] font-semibold ltr-nums",
                          item.due.urgent ? "text-down" : "text-muted",
                        )}
                      >
                        {item.due.label} ·{" "}
                        <span className={privacyMode ? "privacy-blur" : ""}>
                          -{Math.round(item.amount).toLocaleString()} {item.currency}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        item.kind === "bill" ? markBillAsPaid(item.id) : payInstallment(item.id)
                      }
                      className="h-7 px-2.5 rounded-lg border border-accent/35 bg-accent/12 text-accent hover:bg-accent hover:text-on-accent text-[10.5px] font-semibold inline-flex items-center gap-1 flex-shrink-0 transition-colors"
                    >
                      <CheckCircle2 size={11} />
                      <span>{tr("Pay", "دفع")}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showInsights && insights.length > 0 && (
              <div className="space-y-1.5">
                {insights.slice(0, 4).map((insight) => {
                  const IconComp = ICON_MAP[insight.icon] ?? AlertCircle;
                  return (
                    <button
                      key={insight.id}
                      type="button"
                      onClick={() => onNavigate(insight.targetPage ?? "reports")}
                      className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl bg-bg/70 hover:bg-bg border border-border hover:border-accent/40 text-start transition-colors"
                    >
                      <span
                        className={cn(
                          "w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5",
                          SEVERITY_CLASS[insight.severity],
                        )}
                      >
                        <IconComp size={13} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-ink truncate">{insight.title}</p>
                        <p className="text-[10px] text-muted line-clamp-1">{insight.body}</p>
                      </div>
                      <ChevronRight
                        size={13}
                        className={cn("text-muted flex-shrink-0 mt-1.5", isRtl && "rotate-180")}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {upcomingItems.length === 0 && (!showInsights || insights.length === 0) && (
              <div className="h-full min-h-[190px] flex flex-col items-center justify-center text-muted text-xs gap-2 text-center">
                <div className="w-9 h-9 rounded-xl bg-up/15 text-up flex items-center justify-center border border-up/30">
                  <Sparkles size={16} />
                </div>
                <p className="font-medium text-ink">
                  {tr("All clear for the next 7 days", "كل شيء مستقر خلال الـ 7 أيام القادمة")}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <TransactionDetailModal transaction={selectedTx} onClose={() => setSelectedTx(null)} />
    </Card>
  );
}
