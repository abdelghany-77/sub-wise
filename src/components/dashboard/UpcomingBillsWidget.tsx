import {
  CheckCircle2,
  ChevronRight,
  Layers,
  Sparkles,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { Card } from "../ui/Card";
import { SectionTitle } from "../ui/SectionTitle";
import { MoneyValue } from "../ui/MoneyValue";
import {
  parseLocalDate,
  todayISO,
  addDaysISO,
  getAccountBalanceCurrency,
  cn,
} from "../../lib/utils";
import { useT, translateCategory } from "../../lib/i18n";

interface Props {
  onViewAll?: () => void;
}

interface UpcomingItem {
  id: string;
  kind: "bill" | "installment";
  name: string;
  subtitle: string;
  amount: number;
  currency: string;
  dueDate: string;
}

export function UpcomingBillsWidget({ onViewAll }: Props) {
  const {
    recurring,
    installments,
    accounts,
    markBillAsPaid,
    payInstallment,
    privacyMode,
  } = useStore(
    useShallow((s) => ({
      recurring: s.recurring,
      installments: s.installments,
      accounts: s.accounts,
      markBillAsPaid: s.markBillAsPaid,
      payInstallment: s.payInstallment,
      privacyMode: s.privacyMode,
    })),
  );
  const { tr, lang, isRtl } = useT();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = todayISO();
  const in7DaysStr = addDaysISO(7);
  const past14DaysStr = addDaysISO(-14);

  const accMap = new Map(accounts.map((a) => [a.id, a]));

  const upcomingItems: UpcomingItem[] = [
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
          subtitle: `${account?.name || tr("Account", "حساب")} · ${translateCategory(bill.category, lang)}`,
          amount: bill.amount,
          currency: getAccountBalanceCurrency(account),
          dueDate: bill.nextDueDate,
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
          subtitle: `${inst.provider ? `${inst.provider} · ` : ""}${inst.paidMonths + 1}/${inst.totalMonths}`,
          amount: inst.monthlyAmount,
          currency: getAccountBalanceCurrency(account),
          dueDate: inst.nextDueDate,
        };
      }),
  ]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);

  const getDaysLeft = (dueDate: string) => {
    const diff = Math.round(
      (parseLocalDate(dueDate).getTime() - today.getTime()) / 864e5,
    );
    if (dueDate < todayStr) return { label: tr("Overdue", "متأخر"), urgent: true };
    if (diff <= 0) return { label: tr("Due today", "مستحق اليوم"), urgent: true };
    if (diff === 1) return { label: tr("Tomorrow", "غداً"), urgent: true };
    return { label: tr(`In ${diff}d`, `خلال ${diff} يوم`), urgent: false };
  };

  return (
    <div className="space-y-3 h-full flex flex-col">
      <SectionTitle
        action={
          onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-accent/80 transition-colors min-h-[36px] px-2 rounded-lg"
            >
              <span>{tr("Manage", "إدارة")}</span>
              <ChevronRight size={13} className={cn(isRtl && "rotate-180")} />
            </button>
          )
        }
      >
        {tr("Upcoming Commitments", "الالتزامات القادمة")} (
        {tr(`${upcomingItems.length} in 7d`, `${upcomingItems.length} خلال 7 أيام`)})
      </SectionTitle>

      {upcomingItems.length === 0 ? (
        <Card className="flex items-center gap-3 flex-1">
          <div className="w-9 h-9 rounded-xl bg-up/15 text-up flex items-center justify-center border border-up/30 flex-shrink-0">
            <Sparkles size={16} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">
              {tr("All clear for the next 7 days", "لا توجد التزامات خلال الـ 7 أيام القادمة")}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {tr(
                "No recurring bills or installments are due this week.",
                "لا توجد فواتير متكررة أو أقساط مستحقة هذا الأسبوع.",
              )}
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-2">
          {upcomingItems.map((item) => {
            const daysLeft = getDaysLeft(item.dueDate);

            return (
              <Card
                key={`${item.kind}-${item.id}`}
                padding="sm"
                className={cn(
                  "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
                  daysLeft.urgent && "border-down/40",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {item.kind === "installment" && (
                      <Layers size={13} className="text-accent flex-shrink-0" />
                    )}
                    <p className="text-sm font-semibold text-ink truncate">
                      {item.name}
                    </p>
                    <span
                      className={cn(
                        "text-xs font-semibold whitespace-nowrap",
                        daysLeft.urgent ? "text-down" : "text-muted",
                      )}
                    >
                      · {daysLeft.label}
                    </span>
                  </div>
                  <p className="text-xs text-muted truncate mt-0.5">
                    {item.subtitle}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 flex-wrap">
                  <MoneyValue
                    amount={item.amount}
                    currency={item.currency}
                    sign="-"
                    size="sm"
                    privacyMode={privacyMode}
                    className="font-bold text-down"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      item.kind === "bill"
                        ? markBillAsPaid(item.id)
                        : payInstallment(item.id)
                    }
                    className="min-h-[44px] px-3.5 rounded-xl bg-transparent hover:bg-accent/10 text-accent border border-accent text-xs font-semibold inline-flex items-center gap-1.5 transition-colors flex-shrink-0"
                    title={tr(
                      "Logs payment into account and advances due date",
                      "يسجّل الدفع في الحساب ويحدّث موعد الاستحقاق القادم",
                    )}
                  >
                    <CheckCircle2 size={14} />
                    <span>{tr("Mark Paid", "تسجيل كمدفوع")}</span>
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
