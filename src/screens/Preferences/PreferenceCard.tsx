import { useState } from "react";
import { Pill } from "../../components/primitives";
import type { PreferenceItem } from "../../types/extraction";

const CATEGORY_LABEL: Record<PreferenceItem["category"], string> = {
  interest: "Interest",
  avoidance: "Avoiding",
  availability: "Availability",
  mobility: "Getting around",
  budget: "Budget",
  dietary: "Food",
  accommodation: "Where to stay",
  pace: "Pace",
};

interface PreferenceCardProps {
  item: PreferenceItem;
  quote?: string | undefined;
  onRemove?: (() => void) | undefined;
}

export function PreferenceCard({ item, quote, onRemove }: PreferenceCardProps) {
  const [showEvidence, setShowEvidence] = useState(false);
  const isHard = item.strength === "hard";
  const isMustDo = item.strength === "must_do";

  return (
    <li
      className={`rounded-[16px] border p-4 transition-colors duration-200 ${
        isHard ? "border-warn/35 bg-warn-soft/45" : "border-line bg-paper"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-micro font-semibold uppercase tracking-[0.08em] text-muted-strong">
            {CATEGORY_LABEL[item.category]}
          </p>
          <p className="mt-1 text-body text-ink">{item.value}</p>

          {item.structured?.startTime && item.structured.endTime && (
            <p className="mt-1 text-small text-muted-strong">
              {item.structured.dayOfWeek ? `${item.structured.dayOfWeek}, ` : ""}
              {item.structured.startTime}–{item.structured.endTime}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isHard && <Pill tone="warn">Can't move</Pill>}
          {isMustDo && <Pill tone="neutral">Must do</Pill>}
          {onRemove && (
            <button
              onClick={onRemove}
              aria-label={`Remove: ${item.value}`}
              className="rounded-full px-2 py-1 text-small text-muted-strong transition-colors duration-150 hover:bg-sage hover:text-ink"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {quote && (
        <>
          <button
            onClick={() => setShowEvidence((v) => !v)}
            aria-expanded={showEvidence}
            className="mt-2 text-small text-accent"
          >
            {showEvidence ? "Hide the message" : "Where this came from"}
          </button>
          {showEvidence && (
            <blockquote className="mt-2 border-l-2 border-sage pl-3 text-small italic text-muted-strong">
              {quote}
            </blockquote>
          )}
        </>
      )}
    </li>
  );
}
