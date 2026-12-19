import type { FormEvent } from "react";
import { Check } from "lucide-react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input, Select } from "../ui/FormFields";
import { cn } from "../../lib/utils";
import { translateAccountType, useT } from "../../lib/i18n";
import type { Account, AccountType } from "../../types";
import {
  ACCOUNT_TYPE_LABELS,
  ASSET_TYPE_LABELS,
  CARD_THEMES,
} from "../../types";
import { PRIMARY_BTN, type AccountFormData } from "./accountUtils";

interface AccountFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAccount: Account | null;
  form: AccountFormData;
  setForm: (form: AccountFormData) => void;
  onSubmit: (e: FormEvent) => void;
}

export function AccountFormModal({
  isOpen,
  onClose,
  editingAccount,
  form,
  setForm,
  onSubmit,
}: AccountFormModalProps) {
  const { t, tr, lang } = useT();

  const isEditingVault =
    !!editingAccount &&
    !!editingAccount.assetType &&
    editingAccount.assetType !== "standard";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingAccount
          ? tr("Edit Account", "تعديل الحساب")
          : tr("Add Account", "إضافة حساب")
      }
    >
      <form onSubmit={onSubmit} className="space-y-3">
        <Input
          label={tr("Account Name", "اسم الحساب")}
          placeholder={tr(
            "e.g. CIB Bank, Vodafone Cash, Pocket Wallet",
            "مثال: بنك CIB، فودافون كاش، المحفظة النقدية",
          )}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />

        <Select
          label={tr("Account Type", "نوع الحساب")}
          value={form.type}
          onChange={(e) =>
            setForm({ ...form, type: e.target.value as AccountType })
          }
          options={(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map(
            (value) => ({
              value,
              label: translateAccountType(value, lang),
            }),
          )}
        />

        {isEditingVault && editingAccount?.assetType && (
          <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 space-y-0.5">
            <p className="font-semibold">
              {ASSET_TYPE_LABELS[editingAccount.assetType]}
            </p>
            <p className="text-[11px] text-amber-200/75 font-mono ltr-nums">
              {tr(
                `Vault units (${editingAccount.unitBalance?.toFixed(2) ?? "—"}) & rate (${editingAccount.exchangeRateToBase ?? "—"} EGP) are preserved on save.`,
                `يتم الاحتفاظ بوحدات الخزينة (${editingAccount.unitBalance?.toFixed(2) ?? "—"}) وسعر الصرف (${editingAccount.exchangeRateToBase ?? "—"} ج.م) عند الحفظ.`,
              )}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label={
              isEditingVault
                ? tr("Current Value (EGP)", "القيمة الحالية (ج.م)")
                : editingAccount
                  ? tr("Current Balance", "الرصيد الحالي")
                  : tr("Starting Balance", "الرصيد الافتتاحي")
            }
            type="number"
            step="0.01"
            inputMode="decimal"
            placeholder="0.00"
            value={form.balance}
            onChange={(e) => setForm({ ...form, balance: e.target.value })}
            required
          />

          <Select
            label={tr("Currency", "العملة")}
            value={form.currency}
            disabled={isEditingVault}
            onChange={(e) => setForm({ ...form, currency: e.target.value })}
            options={[
              { value: "EGP", label: tr("EGP — Egyptian Pound", "EGP — جنيه مصري") },
              { value: "USD", label: tr("USD — US Dollar", "USD — دولار أمريكي") },
              { value: "EUR", label: tr("EUR — Euro", "EUR — يورو") },
              { value: "GBP", label: tr("GBP — British Pound", "GBP — جنيه إسترليني") },
              { value: "SAR", label: tr("SAR — Saudi Riyal", "SAR — ريال سعودي") },
              { value: "AED", label: tr("AED — UAE Dirham", "AED — درهم إماراتي") },
            ]}
          />
        </div>

        <div>
          <span className="label-base">{tr("Card Theme", "لون وتصميم البطاقة")}</span>
          <div
            className="grid grid-cols-2 sm:grid-cols-3 gap-2"
            role="group"
            aria-label={tr("Card theme", "لون البطاقة")}
          >
            {Object.values(CARD_THEMES).map((theme) => (
              <button
                key={theme.id}
                type="button"
                aria-pressed={form.brandTheme === theme.id}
                onClick={() => setForm({ ...form, brandTheme: theme.id })}
                className={cn(
                  "px-2.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-1 transition-all bg-gradient-to-r focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
                  theme.gradient,
                  form.brandTheme === theme.id
                    ? "ring-2 ring-white border-white"
                    : "border-white/10 opacity-70 hover:opacity-100",
                )}
              >
                <span className="truncate text-white drop-shadow">
                  {theme.name}
                </span>
                {form.brandTheme === theme.id && (
                  <Check size={14} className="text-white flex-shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>

        <Input
          label={tr("Masked Number / Label on Card", "رقم مختصر / تسمية على البطاقة")}
          type="text"
          placeholder={tr("e.g. •••• 4829 or 010 •••• 9102", "مثال: •••• 4829 أو 010 •••• 9102")}
          value={form.accountNumberMasked}
          onChange={(e) =>
            setForm({ ...form, accountNumberMasked: e.target.value })
          }
          className="font-mono"
        />

        <div className="flex gap-3 pt-3 border-t border-white/[0.08]">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="flex-1"
          >
            {t("common.cancel")}
          </Button>
          <Button type="submit" className={cn("flex-1", PRIMARY_BTN)}>
            {editingAccount
              ? tr("Save Changes", "حفظ التعديلات")
              : tr("Create Account", "إنشاء الحساب")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
