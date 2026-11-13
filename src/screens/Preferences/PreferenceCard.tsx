import { useState } from "react";
import {
  Heart,
  Ban,
  CalendarClock,
  Footprints,
  Wallet,
  Salad,
  BedDouble,
  Gauge,
  Lock,
  Star,
  Quote,
  X,
  type LucideIcon,
} from "lucide-react";
import type { PreferenceItem } from "../../types/extraction";

const CATEGORY: Record<PreferenceItem["category"], { label: string; Icon: LucideIcon }> = {
  interest: { label: "Interest", Icon: Heart },
  avoidance: { label: "Avoiding", Icon: Ban },
  availability: { label: "Availability", Icon: CalendarClock },
  mobility: { label: "Getting around", Icon: Footprints },
  budget: { label: "Budget", Icon: Wallet },
  dietary: { label: "Food", Icon: Salad },
  accommodation: { label: "Where to stay", Icon: BedDouble },
  pace: { label: "Pace", Icon: Gauge },
};

interface PreferenceCardProps {
  item: PreferenceItem;
  quote?: string | undefined;
  onRemove?: (() => void) | undefined;
}

/**
 * One thing somebody said.
 *
 * A hard constraint is marked, not shouted: a small lock and a left edge in
 * the warning colour. Tinting the whole card made a screen of fixed things
 * look like a screen of errors, when most of them are ordinary facts about
 * people's lives.
 */
export function PreferenceCard({ item, quote, onRemove }: PreferenceCardProps) {
  const [showEvidence, setShowEvidence] = useState(false);
  const { label, Icon } = CATEGORY[item.category];
  const isHard = item.strength === "hard";
  const isMustDo = item.strength === "must_do";

  return (
    <li
      className={`group relative overflow-hidden rounded-[16px] border border-line bg-paper p-4 transition-colors duration-[var(--motion-hover)] ${
        isHard ? "pl-5" : ""
      }`}
    >
      {isHard && (
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-warn/70" />
      )}

      <div className="flex items-start gap-3">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
            isHard ? "bg-warn-soft text-warn" : "bg-sage text-forest"
          }`}
        >
          <Icon strokeWidth={1.75} className="size-4" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-micro font-semibold uppercase tracking-[0.08em] text-muted-strong">
            {label}
          </p>
          <p className="mt-0.5 text-body text-ink">{item.value}</p>

          {item.structured?.startTime && item.structured.endTime && (
            <p className="mt-1 text-small text-muted-strong">
              {item.structured.dayOfWeek ? `${item.structured.dayOfWeek}, ` : ""}
              {item.structured.startTime}–{item.structured.endTime}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {isHard && (
              <span className="inline-flex items-center gap-1 text-micro font-semibold text-warn">
                <Lock strokeWidth={2} className="size-3" />
                Can&rsquo;t move
              </span>
            )}
            {isMustDo && (
              <span className="inline-flex items-center gap-1 text-micro font-semibold text-forest">
                <Star strokeWidth={2} className="size-3" fill="currentColor" />
                Must do
              </span>
            )}
            {quote && (
              <button
                onClick={() => setShowEvidence((v) => !v)}
                aria-expanded={showEvidence}
                className="inline-flex items-center gap-1 text-micro text-accent"
              >
                <Quote strokeWidth={2} className="size-3" />
                {showEvidence ? "Hide the message" : "Where this came from"}
              </button>
            )}
          </div>
        </div>

        {onRemove && (
          <button
            onClick={onRemove}
            aria-label={`Remove: ${item.value}`}
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-strong opacity-0 transition-opacity duration-[var(--motion-hover)] hover:bg-sage hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
          >
            <X strokeWidth={2} className="size-4" />
          </button>
        )}
      </div>

      {showEvidence && quote && (
        <blockquote className="mt-3 border-l-2 border-sage pl-3 text-small italic text-muted-strong">
          {quote}
        </blockquote>
      )}
    </li>
  );
}

export { CATEGORY as PREFERENCE_CATEGORIES };
