import type { JourneyStage } from "../../types/domain";

const STAGES: readonly { id: JourneyStage; label: string }[] = [
  { id: "gather", label: "Gather" },
  { id: "understand", label: "Understand" },
  { id: "choose", label: "Choose" },
  { id: "plan", label: "Plan" },
];

interface JourneyProgressProps {
  current: JourneyStage;
}

/** The journey genuinely is a sequence, so numbering it is information rather
 *  than decoration — this is the one place in JOVI where ordinals earn a place. */
export function JourneyProgress({ current }: JourneyProgressProps) {
  const currentIndex = STAGES.findIndex((s) => s.id === current);

  return (
    <nav aria-label="Planning progress" className="flex items-center gap-2 sm:gap-3">
      {STAGES.map((stage, i) => {
        const done = i < currentIndex;
        const active = i === currentIndex;

        return (
          <span key={stage.id} className="flex items-center gap-2 sm:gap-3">
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`inline-flex size-6 items-center justify-center rounded-full text-[11px] font-semibold transition-colors duration-300 ${
                  done
                    ? "bg-accent text-paper"
                    : active
                      ? "bg-forest text-paper"
                      : "border border-line bg-paper text-muted-strong"
                }`}
              >
                {done ? "✓" : i + 1}
              </span>
              <span
                aria-current={active ? "step" : undefined}
                className={`text-small transition-colors duration-300 ${
                  active ? "font-semibold text-ink" : "text-muted-strong"
                } ${i === currentIndex || i === currentIndex - 1 ? "" : "hidden sm:inline"}`}
              >
                {stage.label}
              </span>
            </span>
            {i < STAGES.length - 1 && (
              <span
                aria-hidden="true"
                className={`h-px w-4 sm:w-8 ${done ? "bg-accent" : "bg-line"}`}
              />
            )}
          </span>
        );
      })}
    </nav>
  );
}
