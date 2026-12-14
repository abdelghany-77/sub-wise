import { cn } from "../../lib/utils";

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
    normal: "text-[11px] sm:text-xs",
    long: "text-[11px] sm:text-xs",
    extraLong: "text-[10px] sm:text-[11px]",
  },
  sm: {
    normal: "text-xs sm:text-sm",
    long: "text-[11px] sm:text-sm",
    extraLong: "text-[11px] sm:text-xs",
  },
  md: {
    normal: "text-sm sm:text-base",
    long: "text-[13px] sm:text-[15px]",
    extraLong: "text-xs sm:text-sm",
  },
  lg: {
    normal: "text-base sm:text-lg",
    long: "text-[15px] sm:text-lg",
    extraLong: "text-[13px] sm:text-base",
  },
  xl: {
    normal: "text-lg sm:text-2xl",
    long: "text-[15px] xs:text-base sm:text-xl",
    extraLong: "text-sm xs:text-[15px] sm:text-lg",
  },
  hero: {
    normal: "text-2xl sm:text-[34px]",
    long: "text-xl xs:text-2xl sm:text-[32px]",
    extraLong: "text-lg xs:text-xl sm:text-[28px]",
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
        "inline-flex items-baseline flex-nowrap whitespace-nowrap font-mono tabular-nums tracking-tight leading-none ltr-nums",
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
              ? "text-[0.62em] font-semibold opacity-65 me-[0.3em] tracking-normal"
              : "me-[0.28em]",
          )}
        >
          {currency}
        </span>
      )}
      <span>{intPart}</span>
      {decPart && (
        <span className={cn(softDecimals && "opacity-60 text-[0.8em] font-semibold")}>
          {decPart}
        </span>
      )}
    </span>
  );
}
