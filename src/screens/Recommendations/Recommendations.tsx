import { useMemo, useState } from "react";
import { Button, Card, Input, ProgressRing, Tabs } from "../../components/primitives";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { RecommendationCard } from "./RecommendationCard";
import type { VerifiedRecommendations } from "../../types/recommendation";
import type { PlaceCategory } from "../../types/place";
import type { Vote } from "../../state/types";
import type { Trip } from "../../types/domain";

type CategoryTab = PlaceCategory | "all";

const TABS: { id: CategoryTab; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "place", label: "Places" },
  { id: "activity", label: "Things to do" },
  { id: "cafe", label: "Cafés" },
];

interface RecommendationsProps {
  trip: Trip;
  result: VerifiedRecommendations;
  votes: Record<string, Vote>;
  mustDos: string[];
  onVote: (placeId: string, vote: Vote) => void;
  onToggleMustDo: (placeId: string) => void;
  onContinue: () => void;
}

export function Recommendations({
  trip,
  result,
  votes,
  mustDos,
  onVote,
  onToggleMustDo,
  onContinue,
}: RecommendationsProps) {
  const [tab, setTab] = useState<CategoryTab>("all");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return result.recommendations
      .filter((r) => tab === "all" || r.place.category === tab)
      .filter((r) => !q || r.place.name.toLowerCase().includes(q))
      .sort((a, b) => b.matchPercent - a.matchPercent);
  }, [result.recommendations, tab, query]);

  const total = result.recommendations.length;
  const voted = result.recommendations.filter(
    (r) => votes[`${trip.id}|${r.place.id}`] !== undefined,
  ).length;

  const shortlist = result.recommendations.filter(
    (r) => votes[`${trip.id}|${r.place.id}`] === "in",
  );

  return (
    <>
      <ScreenShell hasStickyBar>
        <JourneyProgress current="choose" />

        <div className="mt-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-h1 font-bold tracking-[-0.022em]">What shall we do?</h1>
            <p className="mt-2 max-w-[52ch] text-body text-muted-strong">
              Picked for your group around {trip.destination.name}. Say what you fancy — the
              plan is built from what everyone votes for.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <ProgressRing value={total === 0 ? 0 : voted / total} label="Voted" />
            <span className="text-small text-muted-strong">
              {voted} of {total}
              <br />
              voted on
            </span>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Tabs label="Category" active={tab} onChange={setTab} items={TABS} />
          <div className="min-w-[200px] flex-1">
            <Input
              label="Search"
              value={query}
              placeholder="Search by name"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {visible.length === 0 ? (
          <Card className="mt-6 p-[var(--spacing-card)]">
            <p className="text-body text-ink">Nothing here yet.</p>
            <p className="mt-1 text-small text-muted-strong">
              {query ? "Try a different search." : "No places found in this category."}
            </p>
          </Card>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {visible.map((rec) => (
              <RecommendationCard
                key={rec.place.id}
                rec={rec}
                vote={votes[`${trip.id}|${rec.place.id}`]}
                mustDo={mustDos.includes(`${trip.id}|${rec.place.id}`)}
                onVote={(v) => onVote(rec.place.id, v)}
                onToggleMustDo={() => onToggleMustDo(rec.place.id)}
              />
            ))}
          </div>
        )}

        {result.rejectedSuggestions.length > 0 && (
          <p className="mt-6 max-w-[60ch] text-small text-muted-strong">
            {result.rejectedSuggestions.length}{" "}
            {result.rejectedSuggestions.length === 1 ? "suggestion was" : "suggestions were"}{" "}
            left out because they couldn&rsquo;t be found on the map:{" "}
            {result.rejectedSuggestions.map((r) => r.name).join(", ")}.
          </p>
        )}
      </ScreenShell>

      <StickyActionBar
        summary={
          <p className="text-small text-muted-strong">
            {shortlist.length} {shortlist.length === 1 ? "place" : "places"} the group is in for
          </p>
        }
      >
        <Button fullWidth disabled={shortlist.length === 0} onClick={onContinue}>
          {shortlist.length === 0 ? "Vote for something to continue" : "Add the trip details"}
        </Button>
      </StickyActionBar>
    </>
  );
}
