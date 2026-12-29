import { cn, toLocalizedDigits } from "../../lib/utils";
import { useStore } from "../../store/useStore";

type MoneySize = "xs" | "sm" | "md" | "lg" | "xl" | "hero";

interface MoneyValueProps {
  amount: number;
  currency?: string;
  /** Explicit sign override. If omitted, negative numbers automatically show "-". */
  sign?: "+" | "-" | "auto" | "none";
  /** Show "+"" for positive numbers (and "-" for negative). */
  showPlus?: boolean;
  size?: MoneySize;
  /** Soften decimal digits (.00) for cleaner scanning of large numbers. */
  softDecimals?: boolean;
  /** Render currency code slightly smaller next to the digits. */
  compactCurrency?: boolean;
  decimals?: number;
  privacyMode?: boolean;
  className?: string;
}

const SIZE_MAP: Record<MoneySize, { normal: string; long: string; extraLong: string }> = {
  xs: {
    normal: "text-[13.5px] sm:text-[14.5px]",
    long: "text-[13px] sm:text-sm",
    extraLong: "text-[12.5px] sm:text-[13.5px]",
  },
  sm: {
    normal: "text-[15px] sm:text-base",
    long: "text-[14px] sm:text-[15.5px]",
    extraLong: "text-[13.5px] sm:text-[14.5px]",
  },
  md: {
    normal: "text-[17px] sm:text-[19px]",
    long: "text-[16px] sm:text-[18px]",
    extraLong: "text-[14.5px] sm:text-[16.5px]",
  },
  lg: {
    normal: "text-[20px] sm:text-[24px]",
    long: "text-[18px] sm:text-[22px]",
    extraLong: "text-[16.5px] sm:text-[19px]",
  },
  xl: {
    normal: "text-[24px] sm:text-[30px]",
    long: "text-[21px] sm:text-[26px]",
    extraLong: "text-[18px] sm:text-[22px]",
  },
  hero: {
    normal: "text-[28px] sm:text-[34px] tracking-[-0.03em]",
    long: "text-[24px] sm:text-[30px] tracking-[-0.03em]",
    extraLong: "text-[22px] sm:text-[26px] tracking-[-0.03em]",
  },
};

export function MoneyValue({
  amount,
  currency = "EGP",
  sign = "auto",
  showPlus = false,
  size = "md",
  softDecimals = true,
  compactCurrency = true,
  decimals = 2,
  privacyMode = false,
  className,
}: MoneyValueProps) {
  const numerals = useStore((s) => s.settings?.numerals ?? "latin");
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);

  let prefix = "";
  if (sign === "+") prefix = "+";
  else if (sign === "-") prefix = "-";
  else if (sign === "auto") {
    if (safe < 0) prefix = "-";
    else if (showPlus && safe > 0) prefix = "+";
    else if (showPlus && safe === 0) prefix = "+";
  }

  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);

  const dotIdx = decimals > 0 ? formatted.lastIndexOf(".") : -1;
  const intPart = dotIdx >= 0 ? formatted.slice(0, dotIdx) : formatted;
  const decPart = dotIdx >= 0 ? formatted.slice(dotIdx) : "";

  const totalChars = (currency ? currency.length + 1 : 0) + prefix.length + formatted.length;
  const scale = SIZE_MAP[size];
  const responsiveSize =
    totalChars >= 16 ? scale.extraLong : totalChars >= 12 ? scale.long : scale.normal;

  return (
    <span
      className={cn(
        "inline-flex items-baseline flex-nowrap whitespace-nowrap font-sans tabular-nums tracking-[-0.02em] leading-none ltr-nums",
        responsiveSize,
        privacyMode && "privacy-blur",
        className,
      )}
    >
      {prefix && <span className="me-[0.06em]">{prefix}</span>}
      {currency && (
        <span
          className={cn(
            compactCurrency
              ? "text-[0.62em] font-semibold opacity-70 me-[0.28em] tracking-normal"
              : "me-[0.28em]",
          )}
        >
          {currency}
        </span>
      )}
      <span>{toLocalizedDigits(intPart, numerals)}</span>
      {decPart && (
        <span className={cn(softDecimals && "opacity-85 text-[0.84em] font-semibold")}>
          {toLocalizedDigits(decPart, numerals)}
        </span>
      )}
    </span>
  );
}
