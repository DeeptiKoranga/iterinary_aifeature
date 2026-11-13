import { useMemo, useState } from "react";
import { Search, Sparkles, Mountain, Compass, Coffee, SearchX } from "lucide-react";
import { Button, ProgressRing, EmptyState } from "../../components/primitives";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { DestinationSlideshow } from "../../components/domain/DestinationSlideshow";
import { RecommendationCard, UnlocatedCard } from "./RecommendationCard";
import { PlaceCarousel } from "./PlaceCarousel";
import "./recommendations.css";
import { cleanRecommendations, unlocatedPlaceId } from "../../places/recommendations";
import { voteOf, tallyFor } from "../../state/votes";
import type { VerifiedRecommendations } from "../../types/recommendation";
import type { PlaceCategory } from "../../types/place";
import type { Vote } from "../../state/types";
import type { Trip } from "../../types/domain";

type CategoryTab = PlaceCategory | "all";

const TABS: { id: CategoryTab; label: string; Icon: typeof Sparkles }[] = [
  { id: "all", label: "Everything", Icon: Sparkles },
  { id: "place", label: "Places", Icon: Mountain },
  { id: "activity", label: "Things to do", Icon: Compass },
  { id: "cafe", label: "Cafés", Icon: Coffee },
];

interface RecommendationsProps {
  trip: Trip;
  currentUser: string;
  result: VerifiedRecommendations;
  votes: Record<string, Vote>;
  mustDos: string[];
  loading?: boolean;
  onVote: (placeId: string, vote: Vote) => void;
  onToggleMustDo: (placeId: string) => void;
  onContinue: () => void;
}

export function Recommendations({
  trip,
  currentUser,
  result,
  votes,
  mustDos,
  loading = false,
  onVote,
  onToggleMustDo,
  onContinue,
}: RecommendationsProps) {
  const [tab, setTab] = useState<CategoryTab>("all");
  const [query, setQuery] = useState("");

  const pending = useMemo(() => cleanRecommendations(result).rejectedSuggestions, [result]);

  const counts = useMemo(() => {
    const map = new Map<CategoryTab, number>([["all", result.recommendations.length + pending.length]]);
    for (const r of result.recommendations) {
      map.set(r.place.category, (map.get(r.place.category) ?? 0) + 1);
    }
    for (const suggestion of pending) {
      const category = suggestion.category ?? "place";
      map.set(category, (map.get(category) ?? 0) + 1);
    }
    return map;
  }, [result.recommendations, pending]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return result.recommendations
      .filter((r) => tab === "all" || r.place.category === tab)
      .filter((r) => !q || r.place.name.toLowerCase().includes(q))
      .sort((a, b) => b.matchPercent - a.matchPercent);
  }, [result.recommendations, tab, query]);

  const visiblePending = pending.filter((s) =>
    (tab === "all" || s.category === tab) && (!query.trim() || s.name.toLowerCase().includes(query.trim().toLowerCase())),
  );

  const ids = [...result.recommendations.map((r) => r.place.id), ...pending.map((s) => unlocatedPlaceId(s.name))];
  const total = ids.length;
  const voted = ids.filter((id) => voteOf(votes, trip.id, id, currentUser) !== undefined).length;
  const shortlist = ids.filter((id) => tallyFor(votes, trip.id, id).in.length > 0);

  return (
    <>
      <ScreenShell hasStickyBar={!loading}>
        <JourneyProgress current="choose" />

        <div className="recommendations-heading mt-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="recommendations-eyebrow">{trip.destination.name} · YOUR GROUP’S SHORTLIST</p>
            <h1 className="recommendations-title">{loading ? "Finding your group\u2019s favourites" : <>Find your <em>“let’s go.”</em></>}</h1>
            <p className="mt-2 max-w-[48ch] text-body text-muted-strong">
              {loading ? `Matching your chat with places around ${trip.destination.name}.` : <>Picked for your group around {trip.destination.name}. Say what you fancy — the plan
              is built from what everyone votes for.</>}
            </p>
          </div>

          {!loading && total > 0 && (
            <div className="flex items-center gap-3">
              <ProgressRing value={voted / total} label="Voted" />
              <span className="text-small leading-tight text-muted-strong">
                you&rsquo;ve voted on
                <br />
                <span className="text-ink">{voted} of {total}</span>
              </span>
            </div>
          )}
        </div>

        {!loading && <div className="recommendations-filters mt-7 flex flex-wrap items-center gap-2">
          {TABS.map(({ id, label, Icon }) => {
            const count = counts.get(id) ?? 0;
            const active = id === tab;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                aria-pressed={active}
                disabled={!loading && count === 0 && id !== "all"}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-small font-medium transition-colors duration-[var(--motion-hover)] disabled:opacity-40 ${
                  active
                    ? "border-forest bg-forest text-paper"
                    : "border-line bg-paper text-muted-strong hover:border-accent hover:text-ink"
                }`}
              >
                <Icon strokeWidth={2} className="size-3.5" />
                {label}
                {!loading && (
                  <span className={active ? "text-paper/70" : "text-muted-strong/70"}>{count}</span>
                )}
              </button>
            );
          })}

          <div className="relative ml-auto min-w-[200px] flex-1 sm:max-w-xs">
            <Search
              strokeWidth={2}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-strong"
            />
            <input
              type="search"
              value={query}
              aria-label="Search places by name"
              placeholder="Search by name"
              onChange={(e) => setQuery(e.target.value)}
              className="h-11 w-full rounded-full border border-line bg-paper pl-9 pr-4 text-small text-ink placeholder:text-muted-strong transition-colors duration-[var(--motion-hover)] focus:border-accent"
            />
          </div>
        </div>}

        {!loading && pending.length > 0 && (
          <p className="mt-4 max-w-[70ch] text-small text-muted-strong">
            You can vote for every idea. Selected unverified places stay in your plan while their location is checked.
          </p>
        )}

        {loading ? (
          <>
            <p role="status" className="mt-6 flex items-center gap-2 text-small text-muted-strong">
              <span className="pulse-live text-accent" aria-hidden="true" />
              Finding ideas for your group. Explore the destination while JOVI works.
            </p>
            <DestinationSlideshow trip={trip} />
          </>
        ) : visible.length === 0 && visiblePending.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={SearchX}
              title={query ? "Nothing matches that" : "Nothing in this category"}
              detail={
                query
                  ? "Try a shorter search, or clear it to see everything again."
                  : "The map data didn't turn up anything here. Try another category."
              }
              action={
                query ? (
                  <Button variant="secondary" onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <PlaceCarousel items={[
            ...visible.map((rec, i) => ({
              id: rec.place.id,
              name: rec.place.name,
              content: (
                <RecommendationCard
                  key={rec.place.id}
                  rec={rec}
                  index={i}
                  vote={voteOf(votes, trip.id, rec.place.id, currentUser)}
                  tally={tallyFor(votes, trip.id, rec.place.id)}
                  groupSize={trip.participants.length}
                  mustDo={mustDos.includes(`${trip.id}|${rec.place.id}|${currentUser}`)}
                  onVote={(v) => onVote(rec.place.id, v)}
                  onToggleMustDo={() => onToggleMustDo(rec.place.id)}
                />
              ),
            })),
            ...visiblePending.map((suggestion) => ({
              id: unlocatedPlaceId(suggestion.name),
              name: suggestion.name,
              content: (
                <UnlocatedCard key={unlocatedPlaceId(suggestion.name)} suggestion={suggestion} destination={trip.destination.name}
                  vote={voteOf(votes, trip.id, unlocatedPlaceId(suggestion.name), currentUser)}
                  tally={tallyFor(votes, trip.id, unlocatedPlaceId(suggestion.name))}
                  groupSize={trip.participants.length}
                  onVote={(vote) => onVote(unlocatedPlaceId(suggestion.name), vote)} />
              ),
            })),
          ]} />
        )}
      </ScreenShell>

      {!loading && <StickyActionBar
        summary={
          <p className="text-small text-muted-strong">
            {shortlist.length} {shortlist.length === 1 ? "place" : "places"} the group is in for ·
            you&rsquo;ve voted on {voted} of {total}
          </p>
        }
      >
        <Button fullWidth disabled={shortlist.length === 0} onClick={onContinue}>
          {shortlist.length === 0 ? "Vote for something to continue" : "Add the trip details"}
        </Button>
      </StickyActionBar>}
    </>
  );
}
