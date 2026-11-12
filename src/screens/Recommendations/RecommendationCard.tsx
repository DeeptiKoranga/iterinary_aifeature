import { Card, Pill, Avatar } from "../../components/primitives";
import type { VerifiedRecommendation } from "../../types/recommendation";
import type { Vote } from "../../state/types";

const VOTES: { id: Vote; label: string }[] = [
  { id: "in", label: "I'm in" },
  { id: "maybe", label: "Maybe" },
  { id: "skip", label: "Skip" },
];

const SOURCE_NOTE: Record<string, string> = {
  chat: "You mentioned this",
  category: "Found on the map",
  proposed: "Suggested for you",
};

interface RecommendationCardProps {
  rec: VerifiedRecommendation;
  vote: Vote | undefined;
  mustDo: boolean;
  onVote: (vote: Vote) => void;
  onToggleMustDo: () => void;
}

export function RecommendationCard({
  rec,
  vote,
  mustDo,
  onVote,
  onToggleMustDo,
}: RecommendationCardProps) {
  const { place } = rec;

  return (
    <Card className="flex flex-col p-[var(--spacing-card-tight)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-h3 font-semibold text-ink">{place.name}</h3>
          {place.address && (
            /* The resolved address is shown deliberately: a name can resolve
               to a real but wrong place, and this is what makes that visible. */
            <p className="mt-0.5 truncate text-small text-muted-strong">{place.address}</p>
          )}
        </div>
        {rec.matchPercent > 0 && (
          <span className="shrink-0 text-h3 font-bold tabular-nums text-accent">
            {Math.round(rec.matchPercent)}%
          </span>
        )}
      </div>

      {rec.reason && <p className="mt-3 text-body text-ink">{rec.reason}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Pill tone="neutral">{SOURCE_NOTE[place.source] ?? "Found"}</Pill>
        {place.openingHours ? (
          <span className="text-small text-muted-strong">{place.openingHours}</span>
        ) : (
          <span className="text-small text-muted-strong">Opening times unknown</span>
        )}
      </div>

      {rec.flags.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1">
          {rec.flags.map((f) => (
            <li key={`${f.participant}-${f.constraint}`} className="text-small text-warn">
              Doesn&rsquo;t suit {f.participant}: {f.constraint}
            </li>
          ))}
        </ul>
      )}

      {rec.bestFor.length > 0 && (
        <div className="mt-3 flex items-center gap-2">
          <span className="text-small text-muted-strong">Good for</span>
          <span className="flex -space-x-2">
            {rec.bestFor.map((n) => (
              <Avatar key={n} name={n} size="sm" ringed />
            ))}
          </span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {VOTES.map((v) => (
          <button
            key={v.id}
            onClick={() => onVote(v.id)}
            aria-pressed={vote === v.id}
            className={`rounded-full px-4 py-1.5 text-small font-medium transition-colors duration-150 ${
              vote === v.id
                ? "bg-forest text-paper"
                : "border border-line text-muted-strong hover:border-accent hover:text-ink"
            }`}
          >
            {v.label}
          </button>
        ))}

        <button
          onClick={onToggleMustDo}
          aria-pressed={mustDo}
          className={`ml-auto rounded-full px-3 py-1.5 text-small transition-colors duration-150 ${
            mustDo ? "bg-sage text-forest" : "text-muted-strong hover:text-ink"
          }`}
        >
          {mustDo ? "★ Must do" : "☆ Must do"}
        </button>
      </div>
    </Card>
  );
}
