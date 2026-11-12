import type { ReactNode } from "react";

type Tone = "neutral" | "live" | "done" | "warn";

const tones: Record<Tone, string> = {
  neutral: "bg-sage text-forest",
  live: "bg-sage text-accent",
  done: "bg-[color-mix(in_srgb,var(--color-line)_55%,transparent)] text-muted-strong",
  warn: "bg-warn-soft text-warn",
};

interface PillProps {
  tone?: Tone;
  /** Shows a pulsing dot. Reserved for genuinely live states. */
  live?: boolean;
  children: ReactNode;
}

export function Pill({ tone = "neutral", live = false, children }: PillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-micro font-semibold ${tones[tone]} ${live ? "pulse-live" : ""}`}
    >
      {children}
    </span>
  );
}
