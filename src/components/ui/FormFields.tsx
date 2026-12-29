import React, { useId } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/utils";

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}

export function Select({ label, error, options, className, id: propId, ...props }: SelectProps) {
  const autoId = useId();
  const inputId = propId || autoId;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="label-base">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={inputId}
          className={cn(
            "input-base appearance-none pe-9 cursor-pointer truncate",
            "[&>option]:bg-card [&>option]:text-ink",
            error && "border-down focus:ring-down/30 focus:border-down",
            className,
          )}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted"
        />
      </div>
      {error && <p className="mt-1 text-xs text-down">{error}</p>}
    </div>
  );
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export function Input({ label, error, icon, className, id: propId, ...props }: InputProps) {
  const autoId = useId();
  const inputId = propId || autoId;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="label-base">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <div className="absolute start-3.5 top-1/2 -translate-y-1/2 text-muted">{icon}</div>
        )}
        <input
          id={inputId}
          className={cn(
            "input-base",
            icon && "ps-10",
            error && "border-down focus:ring-down/30 focus:border-down",
            className,
          )}
          {...props}
        />
      </div>
      {error && <p className="mt-1 text-xs text-down">{error}</p>}
    </div>
  );
}
