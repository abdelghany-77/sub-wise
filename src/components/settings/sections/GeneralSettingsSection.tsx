import { Globe, CalendarDays, Sparkles, Bell } from "lucide-react";
import { Card } from "../../ui/Card";
import { Select } from "../../ui/FormFields";
import { Button } from "../../ui/Button";
import { cn } from "../../../lib/utils";
import type { AppSettings } from "../../../store/useStore";
import { useT } from "../../../lib/i18n";
import {
  DATE_FORMATS,
  MONTH_START_DAYS,
  WEEK_START_OPTIONS,
  SectionHeader,
  Switch,
  formatShortDate,
} from "./settingsShared";

interface DisplayLanguageCardProps {
  settings: AppSettings;
  updateSettings: (updates: Partial<AppSettings>) => void;
  dashboardWealthLabelId: string;
}

export function DisplayLanguageCard({
  settings,
  updateSettings,
  dashboardWealthLabelId,
}: DisplayLanguageCardProps) {
  const { tr, lang } = useT();

  return (
    <Card padding="sm" className="space-y-3">
      <SectionHeader
        icon={Globe}
        tint="blue"
        title={tr("Display & Language", "اللغة وطريقة العرض")}
        description={tr(
          "App language, RTL layout, date format, and Dashboard options",
          "لغة التطبيق (عربي/إنجليزي)، تنسيق التاريخ، وخيارات الرئيسية",
        )}
      />
      {/* Theme Switcher */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted">{tr("Theme", "المظهر")}</label>
        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-ink/[0.04] border border-border">
          {(
            [
              { id: "system", label: tr("System", "النظام") },
              { id: "light", label: tr("Light", "فاتح") },
              { id: "dark", label: tr("Dark", "داكن") },
              { id: "amoled", label: tr("AMOLED", "أسود") },
            ] as const
          ).map((opt) => {
            const active = (settings.theme ?? "dark") === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ theme: opt.id })}
                className={cn(
                  "py-2 rounded-lg text-xs font-semibold transition-all",
                  active ? "bg-accent text-on-accent shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Language Switcher */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted">
          {tr("App Language", "لغة التطبيق")}
        </label>
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-ink/[0.04] border border-border">
          <button
            type="button"
            onClick={() => updateSettings({ language: "en" })}
            className={cn(
              "py-2 rounded-lg text-xs font-semibold transition-all",
              lang === "en" ? "bg-blue-600 text-white shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            English (LTR)
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ language: "ar" })}
            className={cn(
              "py-2 rounded-lg text-xs font-semibold transition-all",
              lang === "ar" ? "bg-blue-600 text-white shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            العربية (RTL)
          </button>
        </div>
      </div>

      {/* Numerals Switcher */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted">{tr("Numerals", "الأرقام")}</label>
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-ink/[0.04] border border-border">
          <button
            type="button"
            onClick={() => updateSettings({ numerals: "latin" })}
            className={cn(
              "py-2 rounded-lg text-xs font-semibold transition-all ltr-nums",
              (settings.numerals ?? "latin") === "latin"
                ? "bg-accent text-on-accent shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            {tr("123 (Latin)", "123 (إنجليزية)")}
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ numerals: "arabic" })}
            className={cn(
              "py-2 rounded-lg text-xs font-semibold transition-all",
              settings.numerals === "arabic"
                ? "bg-accent text-on-accent shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            {tr("١٢٣ (Arabic)", "١٢٣ (عربية)")}
          </button>
        </div>
      </div>

      <Select
        label={tr("Date Format", "تنسيق التاريخ")}
        value={settings.dateFormat}
        onChange={(e) =>
          updateSettings({
            dateFormat: e.target.value as
              "MMM D, YYYY" | "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD",
          })
        }
        options={DATE_FORMATS}
      />
      <div className="pt-1 flex items-center justify-between text-xs text-muted border-t border-border">
        <span>{tr("Base reporting currency", "العملة الأساسية للتقارير")}</span>
        <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-300 font-mono font-bold border border-blue-500/25">
          EGP
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-border">
        <div className="min-w-0">
          <p id={dashboardWealthLabelId} className="text-xs font-medium text-ink">
            {tr(
              "Show Investments in Dashboard Total Wealth",
              "عرض الاستثمارات ضمن صافي الثروة بالرئيسية",
            )}
          </p>
          <p className="text-[11px] text-muted leading-snug">
            {tr(
              "Display a combined Cash + Stocks & Gold summary card on Home",
              "إظهار كارت مجمّع للكاش + الأسهم والذهب في الصفحة الرئيسية",
            )}
          </p>
        </div>
        <Switch
          checked={settings.showInvestmentsOnDashboard !== false}
          onChange={() =>
            updateSettings({
              showInvestmentsOnDashboard: !(settings.showInvestmentsOnDashboard !== false),
            })
          }
          labelledBy={dashboardWealthLabelId}
        />
      </div>
      <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-border">
        <div className="min-w-0">
          <p id={`${dashboardWealthLabelId}-haptics`} className="text-xs font-medium text-ink">
            {tr("Haptic Feedback", "الاهتزاز الخفيف عند التفاعل")}
          </p>
          <p className="text-[11px] text-muted leading-snug">
            {tr(
              "Subtle vibration on swipe actions and pull-to-refresh",
              "اهتزاز لطيف عند سحب المعاملات أو التحديث",
            )}
          </p>
        </div>
        <Switch
          checked={settings.haptics !== false}
          onChange={() => updateSettings({ haptics: !(settings.haptics !== false) })}
          labelledBy={`${dashboardWealthLabelId}-haptics`}
        />
      </div>
    </Card>
  );
}

interface CycleSummary {
  cycleLabel: string;
  currentDayInCycle: number;
  totalDays: number;
  nextPaydayDate: string;
  daysUntilPayday: number;
}

interface FinancialCycleCardProps {
  monthStartsOnDay: number;
  weekStartsOn: AppSettings["weekStartsOn"];
  currentCycle: CycleSummary;
  updateSettings: (updates: Partial<AppSettings>) => void;
}

export function FinancialCycleCard({
  monthStartsOnDay,
  weekStartsOn,
  currentCycle,
  updateSettings,
}: FinancialCycleCardProps) {
  const { tr } = useT();

  return (
    <Card padding="sm" className="space-y-3 lg:col-span-2">
      <SectionHeader
        icon={CalendarDays}
        tint="amber"
        title={tr("Financial Month & Calendar", "الشهر المالي والتقويم")}
        description={tr(
          "Align budget cycles and Safe-to-Spend with your payday",
          "اضبط بداية الشهر المالي وحد الصرف اليومي حسب يوم الراتب",
        )}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Select
          label={tr("Financial Month Starts On", "بداية الشهر المالي")}
          value={String(monthStartsOnDay)}
          onChange={(e) =>
            updateSettings({
              monthStartsOnDay: parseInt(e.target.value, 10) || 1,
            })
          }
          options={MONTH_START_DAYS}
        />
        <Select
          label={tr("Week Starts On", "بداية الأسبوع")}
          value={weekStartsOn}
          onChange={(e) =>
            updateSettings({
              weekStartsOn: e.target.value as "sunday" | "monday" | "saturday",
            })
          }
          options={WEEK_START_OPTIONS}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <div className="sm:col-span-1 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
          <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-muted">
            <Sparkles size={12} className="text-blue-400" aria-hidden="true" />
            {tr("Active cycle", "الدورة الحالية")}
          </span>
          <span className="block mt-1 font-mono font-bold text-blue-300 text-sm">
            {currentCycle.cycleLabel}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-ink/[0.04] border border-border">
          <span className="block text-[10px] uppercase tracking-wider font-semibold text-muted">
            {tr("Cycle progress", "تقدّم الدورة")}
          </span>
          <span className="block mt-1 font-mono font-bold text-ink text-sm">
            {tr(
              `Day ${currentCycle.currentDayInCycle} of ${currentCycle.totalDays}`,
              `اليوم ${currentCycle.currentDayInCycle} من ${currentCycle.totalDays}`,
            )}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <span className="block text-[10px] uppercase tracking-wider font-semibold text-muted">
            {tr("Next payday", "الدورة القادمة")}
          </span>
          <span className="block mt-1 font-mono font-bold text-emerald-400 text-sm">
            {formatShortDate(currentCycle.nextPaydayDate)}
            <span className="ms-1.5 text-[11px] font-semibold text-emerald-400/70">
              {currentCycle.daysUntilPayday === 0
                ? tr("today", "اليوم")
                : tr(
                    `in ${currentCycle.daysUntilPayday} ${currentCycle.daysUntilPayday === 1 ? "day" : "days"}`,
                    `بعد ${currentCycle.daysUntilPayday} يوم`,
                  )}
            </span>
          </span>
        </div>
      </div>
    </Card>
  );
}

interface NotificationsCardProps {
  permStatus: "granted" | "denied" | "prompt";
  notificationsEnabled: boolean;
  onTestAlert: () => void;
  onToggleNotifications: () => void;
}

export function NotificationsCard({
  permStatus,
  notificationsEnabled,
  onTestAlert,
  onToggleNotifications,
}: NotificationsCardProps) {
  const { tr } = useT();

  return (
    <Card padding="sm" className="space-y-3.5 lg:col-span-2">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <SectionHeader
          icon={Bell}
          tint="emerald"
          title={tr("Bill Reminders & Local Notifications", "تذكيرات الفواتير والإشعارات المحلية")}
          description={tr(
            "Receive timely alerts 1 day prior to upcoming bill & subscription due dates",
            "استلم تنبيهاً قبل موعد استحقاق الفواتير والاشتراكات بيوم واحد",
          )}
        />
        <span
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border",
            permStatus === "granted"
              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
              : permStatus === "denied"
                ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                : "bg-amber-500/10 text-amber-400 border-amber-500/20",
          )}
        >
          <span
            className={cn(
              "w-1.5 h-1.5 rounded-full",
              permStatus === "granted"
                ? "bg-emerald-400"
                : permStatus === "denied"
                  ? "bg-rose-400"
                  : "bg-amber-400",
            )}
          />
          {permStatus === "granted"
            ? tr("Notifications: Allowed", "الإشعارات: مفعّلة")
            : permStatus === "denied"
              ? tr("Notifications: Blocked", "الإشعارات: محظورة")
              : tr("Notifications: Permission Needed", "الإشعارات: تحتاج إذن")}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-ink/[0.04] border border-border">
        <div className="min-w-0">
          <p id="notif-toggle-label" className="text-sm font-semibold text-ink">
            {tr("1-Day-Prior Bill Due Alerts", "تنبيه الفواتير قبل الموعد بيوم")}
          </p>
          <p className="text-xs text-muted leading-snug mt-0.5">
            {tr(
              "Reminds you at 10:00 AM one day before active bills are due.",
              "يُذكّرك الساعة 10 صباحاً قبل موعد استحقاق الفاتورة بيوم.",
            )}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <Button type="button" size="sm" variant="ghost" onClick={onTestAlert} className="text-xs">
            <Bell size={13} />
            {tr("Test Alert", "اختبار تنبيه")}
          </Button>
          <Switch
            checked={notificationsEnabled}
            onChange={onToggleNotifications}
            labelledBy="notif-toggle-label"
          />
        </div>
      </div>
    </Card>
  );
}
