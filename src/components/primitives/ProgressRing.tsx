interface ProgressRingProps {
  /** 0–1 */
  value: number;
  size?: number;
  label: string;
}

export function ProgressRing({ value, size = 48, label }: ProgressRingProps) {
  const clamped = Math.min(1, Math.max(0, value));
  const stroke = 4;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;

  return (
    <span
      role="img"
      aria-label={`${label}: ${Math.round(clamped * 100)}%`}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          style={{ transition: "stroke-dashoffset 600ms var(--ease-calm)" }}
        />
      </svg>
      <span className="absolute text-micro font-semibold tabular-nums text-forest">
        {Math.round(clamped * 100)}
      </span>
    </span>
  );
}
