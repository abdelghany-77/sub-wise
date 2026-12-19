import type { ReactNode } from "react";
import {
  Edit2,
  Trash2,
  Scale,
  ArrowUpRight,
  ArrowDownLeft,
} from "lucide-react";
import { MoneyValue } from "../ui/MoneyValue";
import { tryAccountBalanceInBase, formatCurrency, cn } from "../../lib/utils";
import { translateAccountType, useT } from "../../lib/i18n";
import type { Account, CardBrandTheme, ExchangeRates } from "../../types";
import { CARD_THEMES } from "../../types";
import {
  ICON_BTN,
  getAccountTypeBadgeClass,
  getAccountTypeIcon,
  getDisplayCurrency,
} from "./accountUtils";

function ContactlessChip({ chipColor = "#F59E0B" }: { chipColor?: string }) {
  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      <svg
        width="30"
        height="21"
        viewBox="0 0 34 24"
        fill="none"
        className="drop-shadow"
      >
        <rect
          width="34"
          height="24"
          rx="4"
          fill={chipColor}
          fillOpacity="0.9"
        />
        <rect
          x="1"
          y="1"
          width="32"
          height="22"
          rx="3"
          stroke="#000"
          strokeOpacity="0.25"
          strokeWidth="0.8"
        />
        <path
          d="M0 8H13V16H0"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        <path
          d="M21 8H34V16H21"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        <path
          d="M13 12H21"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        <path
          d="M13 0V24"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
        <path
          d="M21 0V24"
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="0.8"
        />
      </svg>
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        className="text-white/50 drop-shadow"
      >
        <path
          d="M8.5 16.5C9.5 15.5 10 14 10 12C10 10 9.5 8.5 8.5 7.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M12 19C13.5 17 14.5 14.5 14.5 12C14.5 9.5 13.5 7 12 5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M15.5 21.5C17.5 19 19 15.5 19 12C19 8.5 17.5 5 15.5 2.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function SummaryTile({
  label,
  amount,
  tone,
  icon,
  privacyMode,
}: {
  label: string;
  amount: number;
  tone: string;
  icon: ReactNode;
  privacyMode: boolean;
}) {
  return (
    <div className="glass-card px-4 py-4 min-w-0 flex items-center justify-between gap-3">
      <div className="min-w-0 space-y-1.5">
        <span className={cn("text-xs font-medium block leading-snug", tone)}>
          {label}
        </span>
        <MoneyValue
          amount={amount}
          currency="EGP"
          size="lg"
          privacyMode={privacyMode}
          className="font-bold text-[#F5F7FA]"
        />
      </div>
      <div className="w-9 h-9 rounded-xl bg-white/[0.045] border border-white/[0.07] flex items-center justify-center flex-shrink-0 text-white/60">
        {icon}
      </div>
    </div>
  );
}

interface AccountCardProps {
  account: Account;
  netFlow: number;
  exchangeRates: ExchangeRates;
  totalAssets: number;
  privacyMode: boolean;
  onReconcile: (account: Account) => void;
  onEdit: (account: Account) => void;
  onDelete: (accountId: string) => void;
}

export function AccountCard({
  account,
  netFlow,
  exchangeRates,
  totalAssets,
  privacyMode,
  onReconcile,
  onEdit,
  onDelete,
}: AccountCardProps) {
  const { tr, lang } = useT();

  const themeKey = (account.brandTheme || "royal_blue") as CardBrandTheme;
  const theme = CARD_THEMES[themeKey] || CARD_THEMES.royal_blue;
  const displayCurrency = getDisplayCurrency(account);
  const balanceInBase = tryAccountBalanceInBase(account, exchangeRates);
  const share =
    totalAssets > 0 && balanceInBase !== null
      ? Math.min(100, (Math.max(0, balanceInBase) / totalAssets) * 100)
      : 0;
  const TypeIcon = getAccountTypeIcon(account.type);

  return (
    <li
      className={cn(
        "group relative rounded-2xl p-3.5 sm:p-4 overflow-hidden transition-all duration-300 motion-reduce:transition-none hover:-translate-y-0.5 hover:shadow-xl flex flex-col gap-2.5 border border-white/15 bg-gradient-to-tr",
        theme.gradient,
      )}
      style={{
        boxShadow: `0 8px 24px -10px ${theme.glow}`,
      }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.22),transparent_60%)] pointer-events-none" />
      <div className="absolute -bottom-10 -end-10 w-40 h-40 rounded-full bg-white/[0.03] pointer-events-none blur-xl" />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <ContactlessChip chipColor={theme.chipColor} />

        <div className="flex items-center bg-black/40 backdrop-blur-md rounded-xl p-0.5 border border-white/15 shadow-sm opacity-100 sm:opacity-60 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onReconcile(account)}
            className={ICON_BTN}
            title={tr("Adjust / reconcile real balance", "مطابقة الرصيد الفعلي")}
            aria-label={tr(
              `Reconcile balance of ${account.name}`,
              `مطابقة رصيد ${account.name}`,
            )}
          >
            <Scale size={14} />
          </button>
          <button
            type="button"
            onClick={() => onEdit(account)}
            className={ICON_BTN}
            title={tr("Edit account details", "تعديل بيانات الحساب")}
            aria-label={tr(`Edit ${account.name}`, `تعديل ${account.name}`)}
          >
            <Edit2 size={14} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(account.id)}
            className={cn(
              ICON_BTN,
              "hover:bg-rose-500/25 hover:text-rose-300",
            )}
            title={tr("Delete account", "حذف الحساب")}
            aria-label={tr(`Delete ${account.name}`, `حذف ${account.name}`)}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="relative z-10 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <h3
            className="text-sm font-semibold text-white truncate drop-shadow"
            title={account.name}
          >
            {account.name}
          </h3>
          <span
            className={cn(
              "flex-shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-bold uppercase tracking-wide border",
              getAccountTypeBadgeClass(account.type),
            )}
          >
            <TypeIcon size={10} strokeWidth={2.5} />
            <span>{translateAccountType(account.type, lang)}</span>
          </span>
        </div>
        <span className="font-mono text-xs tracking-[0.15em] text-white/70 drop-shadow block truncate ltr-nums">
          {account.accountNumberMasked || "•••• ••••"}
        </span>
      </div>

      <div className="relative z-10 pt-3 border-t border-white/15 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <MoneyValue
            amount={account.balance}
            currency={displayCurrency}
            size="xl"
            privacyMode={privacyMode}
            className="font-bold text-white"
          />
          {account.unitBalance !== undefined &&
            account.assetType !== "standard" && (
              <span
                className={cn(
                  "text-[11px] text-amber-200/90 font-mono ltr-nums block mt-0.5",
                  privacyMode && "privacy-blur",
                )}
              >
                {tr("Vault:", "الخزينة:")} {account.unitBalance.toLocaleString()}{" "}
                {account.assetType?.includes("gold")
                  ? tr("g", "جم")
                  : account.currency}
              </span>
            )}
        </div>

        <div
          className={cn(
            "inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border backdrop-blur-md ms-auto ltr-nums",
            netFlow >= 0
              ? "bg-emerald-500/25 text-emerald-200 border-emerald-400/40"
              : "bg-rose-500/25 text-rose-200 border-rose-400/40",
            privacyMode && "privacy-blur",
          )}
          title={tr("Net flow in the last 30 days", "صافي التدفق آخر 30 يوم")}
        >
          {netFlow >= 0 ? (
            <ArrowUpRight size={12} />
          ) : (
            <ArrowDownLeft size={12} />
          )}
          <span>
            <span className="sr-only">
              {tr("30-day net flow ", "صافي التدفق خلال 30 يوم ")}
            </span>
            {netFlow >= 0 ? "+" : "-"}
            {formatCurrency(netFlow, displayCurrency)}
          </span>
        </div>
      </div>

      {totalAssets > 0 && (
        <div
          className="relative z-10 flex items-center gap-2"
          title={tr(
            `${share.toFixed(1)}% of total assets`,
            `${share.toFixed(1)}% من إجمالي الأصول`,
          )}
        >
          <div
            className="flex-1 h-1 rounded-full bg-black/30 overflow-hidden"
            role="progressbar"
            aria-label={tr(
              `${account.name} share of total assets`,
              `نسبة ${account.name} من إجمالي الأصول`,
            )}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(share)}
          >
            <div
              className="h-full rounded-full bg-white/70"
              style={{ width: `${share}%` }}
            />
          </div>
          <span className="text-[10px] font-medium text-white/70 tabular-nums ltr-nums whitespace-nowrap">
            {share.toFixed(share >= 10 || share === 0 ? 0 : 1)}%{" "}
            {tr("of assets", "من الأصول")}
          </span>
        </div>
      )}
    </li>
  );
}
