interface StepperProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
}

export function Stepper({ label, value, min = 1, max = 30, onChange }: StepperProps) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));

  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-body text-ink">{label}</span>
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-line bg-paper p-1">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onChange(clamp(value - 1))}
          className="size-9 rounded-[var(--radius-control-sm)] text-h3 leading-none text-forest transition-colors duration-150 hover:bg-sage disabled:opacity-35 disabled:hover:bg-transparent"
        >
          −
        </button>
        <span aria-live="polite" className="w-8 text-center text-body font-semibold tabular-nums">
          {value}
        </span>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => onChange(clamp(value + 1))}
          className="size-9 rounded-[var(--radius-control-sm)] text-h3 leading-none text-forest transition-colors duration-150 hover:bg-sage disabled:opacity-35 disabled:hover:bg-transparent"
        >
          +
        </button>
      </span>
    </div>
  );
}
