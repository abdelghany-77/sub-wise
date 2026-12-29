import { useId } from "react";
import { cn } from "../../lib/utils";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className }: BrandLogoProps) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 512 512"
      aria-label="Walleteer"
      role="img"
      className={cn("flex-none", className)}
    >
      <rect width="512" height="512" rx="116" fill="#101318" />
      <rect
        x="12"
        y="12"
        width="488"
        height="488"
        rx="106"
        fill="none"
        stroke="#232A36"
        strokeWidth="12"
      />
      <defs>
        <linearGradient id={gradId} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#5B8DEF" />
          <stop offset="1" stopColor="#22C58B" />
        </linearGradient>
      </defs>
      <g transform="translate(46 52) scale(.82)">
        <path
          d="M96 180L170 380L248 244L322 380L404 140"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="52"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M64 356H448V420Q448 464 404 464H108Q64 464 64 420Z"
          fill="#1B212C"
          stroke="#5B8DEF"
          strokeWidth="8"
          strokeLinejoin="round"
        />
        <path
          d="M96 384H330"
          stroke="#5B8DEF"
          strokeWidth="6"
          strokeDasharray="16 14"
          opacity=".55"
        />
        <rect x="356" y="386" width="92" height="48" rx="24" fill="#090B0E" />
        <circle cx="384" cy="410" r="11" fill="#F0B429" />
        <circle cx="414" cy="110" r="48" fill="#F0B429" />
        <circle cx="414" cy="110" r="28" fill="none" stroke="#8A5A0B" strokeWidth="8" />
        <g fill="none" stroke="#F0B429" strokeWidth="12" strokeLinecap="round">
          <path d="M426 40A72 72 0 0 1 484 98" />
          <path d="M431 15A96 96 0 0 1 509 93" />
        </g>
      </g>
    </svg>
  );
}
