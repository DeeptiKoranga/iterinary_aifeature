import { useState } from "react";
import {
  Check,
  CircleDashed,
  X,
  Star,
  Clock,
  Wallet,
  MapPin,
  ChevronDown,
  AlertTriangle,
} from "lucide-react";
import { Card, Avatar, PlaceImage } from "../../components/primitives";
import { CATEGORY_DEFAULTS } from "../../types/logistics";
import type { VerifiedRecommendation, UnlocatedSuggestion } from "../../types/recommendation";
import type { Vote } from "../../state/types";
import type { VoteTally } from "../../state/votes";

const VOTES: { id: Vote; label: string; Icon: typeof Check }[] = [
  { id: "in", label: "I'm in", Icon: Check },
  { id: "maybe", label: "Maybe", Icon: CircleDashed },
  { id: "skip", label: "Skip", Icon: X },
];

const SOURCE_NOTE: Record<string, string> = {
  chat: "You mentioned this",
  category: "Found on the map",
  proposed: "Suggested for you",
};

const CATEGORY_NOTE: Record<string, string> = {
  place: "Place",
  activity: "Thing to do",
  cafe: "Café",
};

interface RecommendationCardProps {
  rec: VerifiedRecommendation;
  vote: Vote | undefined;
  tally: VoteTally;
  groupSize: number;
  mustDo: boolean;
  /** Loads the first visible photos eagerly. */
  index?: number;
  onVote: (vote: Vote) => void;
  onToggleMustDo: () => void;
}

export function RecommendationCard({
  rec,
  vote,
  tally,
  groupSize,
  mustDo,
  index = 0,
  onVote,
  onToggleMustDo,
}: RecommendationCardProps) {
  const [showDetail, setShowDetail] = useState(false);
  const { place } = rec;
  const typical = CATEGORY_DEFAULTS[place.category] ?? CATEGORY_DEFAULTS["place"]!;

  return (
    <Card
      role="article"
      aria-label={place.name}
      className="recommendation-card group flex flex-col p-0"
    >
      <div className="recommendation-photo relative aspect-[16/10] overflow-hidden">
        <PlaceImage
          src={place.photoUrl}
          alt={place.name}
          lat={place.lat}
          lon={place.lon}
          category={place.category}
          seed={place.id}
          attribution={place.photoAttribution}
          eager={index < 4}
          className="size-full transition-transform duration-[900ms] ease-[var(--ease-calm)] group-hover:scale-[1.04]"
        />

        <span className="absolute left-3 top-3 rounded-full bg-[rgba(255,253,250,0.92)] px-2.5 py-1 text-micro font-semibold text-forest backdrop-blur-sm">
          {CATEGORY_NOTE[place.category] ?? "Place"}
        </span>

        {rec.matchPercent > 0 && (
          <span className="absolute right-3 top-3 rounded-full bg-forest px-2.5 py-1 text-micro font-bold tabular-nums text-paper">
            {Math.round(rec.matchPercent)}% match
          </span>
        )}

        <button
          onClick={onToggleMustDo}
          aria-pressed={mustDo}
          aria-label={mustDo ? `Remove ${place.name} from your must-dos` : `Mark ${place.name} a must-do`}
          className={`absolute bottom-3 right-3 flex size-11 items-center justify-center rounded-full backdrop-blur-sm transition-colors duration-[var(--motion-hover)] ${
            mustDo
              ? "bg-forest text-paper"
              : "bg-[rgba(255,253,250,0.9)] text-muted-strong hover:text-forest"
          }`}
        >
          <Star strokeWidth={2} className="size-4" fill={mustDo ? "currentColor" : "none"} />
        </button>
      </div>

      <div className="recommendation-body flex flex-1 flex-col p-[var(--spacing-card-tight)]">
        <h3 className="text-h3 font-semibold leading-tight text-ink">{place.name}</h3>
        {rec.reason && <p className="mt-1.5 text-small text-muted-strong">{rec.reason}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-micro text-muted-strong">
          <span className="inline-flex items-center gap-1">
            <Clock strokeWidth={1.75} className="size-3.5" />~{Math.round(typical.durationMin / 60 * 10) / 10} hr
          </span>
          <span className="inline-flex items-center gap-1">
            <Wallet strokeWidth={1.75} className="size-3.5" />~₹{typical.estCostInr} typical
          </span>
          <span className="truncate">{SOURCE_NOTE[place.source] ?? "Found"}</span>
        </div>

        {rec.flags.length > 0 && (
          <p className="mt-2.5 inline-flex items-start gap-1.5 text-small text-warn">
            <AlertTriangle strokeWidth={1.75} className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Doesn&rsquo;t suit {rec.flags.map((f) => f.participant).join(" or ")}
            </span>
          </p>
        )}

        {(place.address || place.openingHours) && (
          <>
            <button
              onClick={() => setShowDetail((v) => !v)}
              aria-expanded={showDetail}
              className="mt-2.5 inline-flex items-center gap-1 self-start text-small text-accent"
            >
              {showDetail ? "Less" : "More"}
              <ChevronDown
                strokeWidth={2}
                className={`size-3.5 transition-transform duration-[var(--motion-hover)] ${showDetail ? "rotate-180" : ""}`}
              />
            </button>

            {showDetail && (
              <div className="mt-2 flex flex-col gap-1.5 text-small text-muted-strong">
                {place.address && (
                  <span className="inline-flex items-start gap-1.5">
                    <MapPin strokeWidth={1.75} className="mt-0.5 size-3.5 shrink-0" />
                    {place.address}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Clock strokeWidth={1.75} className="size-3.5 shrink-0" />
                  {place.openingHours ?? "Opening times unknown"}
                </span>
              </div>
            )}
          </>
        )}

        <VoteActions vote={vote} tally={tally} groupSize={groupSize} onVote={onVote} />
      </div>
    </Card>
  );
}


export function UnlocatedCard({ suggestion, destination, vote, tally, groupSize, onVote }: { suggestion: UnlocatedSuggestion; destination: string } & Pick<RecommendationCardProps, "vote" | "tally" | "groupSize" | "onVote">) {
  const category = suggestion.category ?? "place";
  const query = encodeURIComponent(`${suggestion.name}, ${destination}`);
  return (
    <Card role="article" aria-label={suggestion.name} className="recommendation-card recommendation-card--unverified flex flex-col p-0">
      <div className="recommendation-photo relative aspect-[16/10] overflow-hidden">
        <PlaceImage alt={suggestion.name} category={category} seed={suggestion.name} className="size-full" />
        <span className="absolute left-3 top-3 rounded-full bg-paper/95 px-2.5 py-1 text-micro font-semibold text-forest">
          {CATEGORY_NOTE[category]}
        </span>
      </div>
      <div className="recommendation-body flex flex-1 flex-col p-[var(--spacing-card-tight)]">
        <h3 className="text-h3 font-semibold leading-tight text-ink">{suggestion.name}</h3>
        <p className="mt-2 inline-flex items-center gap-1.5 text-small text-warn">
          <MapPin aria-hidden="true" className="size-4" />Location unverified
        </p>
        <p className="mt-1 text-micro text-muted-strong">
          {suggestion.source === "chat" ? "Mentioned in your chat" : suggestion.source === "proposed" ? "AI suggestion to check" : "Suggestion to check"}
        </p>
        {suggestion.why && <p className="mt-2 text-small text-muted-strong">{suggestion.why}</p>}
        <p className="mt-2 text-small text-muted-strong">Vote to keep this in your trip. Confirm the location before scheduling it.</p>
        <a href={`https://www.google.com/maps/search/?api=1&query=${query}`} target="_blank" rel="noopener noreferrer"
          aria-label={`Search ${suggestion.name} on map`}
          className="mt-3 text-small font-medium text-accent underline underline-offset-4">
          Search on map
        </a>
        <VoteActions vote={vote} tally={tally} groupSize={groupSize} onVote={onVote} />
      </div>
    </Card>
  );
}


function VoteActions({ vote, tally, groupSize, onVote }: Pick<RecommendationCardProps, "vote" | "tally" | "groupSize" | "onVote">) {
  return (
    <div className="mt-auto pt-4">
      {tally.in.length > 0 && (
        <div className="mb-3 flex items-center gap-2">
          <span className="flex -space-x-2">
            {tally.in.map((n) => (
              <Avatar key={n} name={n} size="sm" ringed />
            ))}
          </span>
          <span className="text-micro tabular-nums text-muted-strong">
            {tally.in.length} of {groupSize} in
            {tally.maybe.length > 0 ? ` · ${tally.maybe.length} maybe` : ""}
          </span>
        </div>
      )}

      <div className="recommendation-votes flex items-center gap-1.5 border-t border-line pt-3" role="group" aria-label="Your vote">
        {VOTES.map((v) => {
          const chosen = vote === v.id;
          return (
            <button
              key={v.id}
              onClick={() => onVote(v.id)}
              aria-pressed={chosen}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-2 py-2 text-small font-medium transition-[background-color,color,transform] duration-[var(--motion-press)] active:scale-[0.97] ${
                chosen
                  ? "bg-forest text-paper"
                  : "border border-line text-muted-strong hover:border-accent hover:text-ink"
              }`}
            >
              <v.Icon strokeWidth={2.25} className="size-3.5 shrink-0" />
              <span className="truncate">{v.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
