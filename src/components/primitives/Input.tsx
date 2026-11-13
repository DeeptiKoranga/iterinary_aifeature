import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Input({ label, hint, error, id, className = "", ...rest }: InputProps) {
  const inputId = id ?? `in-${label.toLowerCase().replace(/\s+/g, "-")}`;
  const describedBy = error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-small font-medium text-ink">
        {label}
      </label>
      <input
        id={inputId}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={`h-12 w-full rounded-[var(--radius-control)] border bg-[color-mix(in_srgb,var(--color-ivory)_55%,var(--color-paper))] px-4 text-body text-ink placeholder:text-muted-strong transition-colors duration-200 ${error ? "border-warn" : "border-line focus:border-accent focus:bg-paper"} ${className}`}
        {...rest}
      />
      {error ? (
        <p id={`${inputId}-err`} className="text-small text-warn">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-small text-muted-strong">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
