import { Input, Select } from "../../ui/FormFields";
import type { PayoutFrequency } from "../../../types/investments";
import { getPayoutOptions, type TranslateFn } from "./types";

interface FixedIncomeFormFieldsProps {
  name: string;
  institution: string;
  principal: string;
  annualYieldPct: string;
  termMonths: string;
  currency: string;
  payoutFrequency: PayoutFrequency;
  cdStartDate: string;
  tr: TranslateFn;
  onChangeName: (v: string) => void;
  onChangeInstitution: (v: string) => void;
  onChangePrincipal: (v: string) => void;
  onChangeAnnualYieldPct: (v: string) => void;
  onChangeTermMonths: (v: string) => void;
  onChangeCurrency: (v: string) => void;
  onChangePayoutFrequency: (v: PayoutFrequency) => void;
  onChangeCdStartDate: (v: string) => void;
}

export function FixedIncomeFormFields({
  name,
  institution,
  principal,
  annualYieldPct,
  termMonths,
  currency,
  payoutFrequency,
  cdStartDate,
  tr,
  onChangeName,
  onChangeInstitution,
  onChangePrincipal,
  onChangeAnnualYieldPct,
  onChangeTermMonths,
  onChangeCurrency,
  onChangePayoutFrequency,
  onChangeCdStartDate,
}: FixedIncomeFormFieldsProps) {
  const payoutOptions = getPayoutOptions(tr);

  return (
    <div className="space-y-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          label={tr("Certificate / Fund Name", "اسم الشهادة أو الصندوق")}
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
          placeholder={tr("e.g. Platinum 1-Year CD 23.5%", "مثال: الشهادة البلاتينية 23.5%")}
          required
        />
        <Input
          label={tr("Bank / Institution", "البنك / الجهة")}
          value={institution}
          onChange={(e) => onChangeInstitution(e.target.value)}
          placeholder={tr("e.g. NBE, Banque Misr, CIB", "مثال: الأهلي، بنك مصر، CIB")}
          required
        />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Input
          label={tr("Principal Amount", "أصل المبلغ")}
          type="number"
          step="any"
          min="1"
          value={principal}
          onChange={(e) => onChangePrincipal(e.target.value)}
          placeholder="100000"
          required
        />
        <Input
          label={tr("Annual Yield %", "العائد السنوي %")}
          type="number"
          step="0.01"
          min="0.1"
          max="100"
          value={annualYieldPct}
          onChange={(e) => onChangeAnnualYieldPct(e.target.value)}
          placeholder="23.5"
          required
        />
        <Input
          label={tr("Term (Months)", "المدة (أشهر)")}
          type="number"
          min="1"
          max="120"
          value={termMonths}
          onChange={(e) => onChangeTermMonths(e.target.value)}
          required
        />
        <Select
          label={tr("Currency", "العملة")}
          value={currency}
          onChange={(e) => onChangeCurrency(e.target.value)}
          options={[
            { value: "EGP", label: "EGP" },
            { value: "USD", label: "USD" },
            { value: "EUR", label: "EUR" },
          ]}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Select
          label={tr("Interest Payout Frequency", "دورية صرف العائد")}
          value={payoutFrequency}
          onChange={(e) =>
            onChangePayoutFrequency(e.target.value as PayoutFrequency)
          }
          options={payoutOptions}
        />
        <Input
          label={tr("Start / Issue Date", "تاريخ الإصدار")}
          type="date"
          value={cdStartDate}
          onChange={(e) => onChangeCdStartDate(e.target.value)}
          required
        />
      </div>
    </div>
  );
}
