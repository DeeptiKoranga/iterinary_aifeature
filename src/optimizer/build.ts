import { buildItinerary } from "./index";
import { fetchMatrix, type MatrixNode } from "../routing/matrix";
import { CATEGORY_DEFAULTS } from "../types/logistics";
import { hardConstraints, mustDos } from "../state/groupProfile";
import { toMinutes } from "./time";
import type { ExtractionResult } from "../types/extraction";
import type { VerifiedRecommendations } from "../types/recommendation";
import type { Logistics, FixedBooking } from "../types/logistics";
import type { Itinerary } from "../types/itinerary";
import type { CandidateActivity, HardConstraint, OptimizerParticipant } from "./types";
import type { Vote } from "../state/types";
import { cleanRecommendations, unlocatedPlaceId } from "../places/recommendations";
import { tallyFor } from "../state/votes";

/** Turns everything the app has gathered into optimizer input, then runs it.
 *  This is the only place extraction output is translated into constraints,
 *  so the mapping is reviewable in one spot. */
export async function buildPlan(args: {
  tripId: string;
  participants: string[];
  extraction: ExtractionResult;
  recommendations: VerifiedRecommendations;
  logistics: Logistics;
  bookings: FixedBooking[];
  votes: Record<string, Vote>;
  mustDoKeys: string[];
  locked?: string[];
  seed?: number;
}): Promise<Itinerary> {
  const shortlist = args.recommendations.recommendations.filter(
    (r) => tallyFor(args.votes, args.tripId, r.place.id).in.length > 0,
  );
  const selectedUnlocated = cleanRecommendations(args.recommendations).rejectedSuggestions.filter(
    (s) => tallyFor(args.votes, args.tripId, unlocatedPlaceId(s.name)).in.length > 0,
  );
  const pool = shortlist.length > 0 || selectedUnlocated.length > 0 ? shortlist : args.recommendations.recommendations.slice(0, 10);

  const activities: CandidateActivity[] = pool.map((r) => {
    const defaults = CATEGORY_DEFAULTS[r.place.category] ?? CATEGORY_DEFAULTS["place"]!;
    const tally = tallyFor(args.votes, args.tripId, r.place.id);
    return {
      place: r.place,
      durationMin: defaults.durationMin,
      estCostInr: defaults.estCostInr,
      tags: [
        r.place.category,
        ...(r.place.rawCategories ?? []),
        ...r.reason.toLowerCase().split(/\W+/).filter((w) => w.length > 3),
      ],
      // Real counts now, rather than treating one tap as the whole group.
      votesIn: tally.in,
      votesMaybe: tally.maybe,
      mustDoBy: args.participants.filter((p) =>
        args.mustDoKeys.includes(`${args.tripId}|${r.place.id}|${p}`),
      ),
    };
  });

  const participants: OptimizerParticipant[] = args.participants.map((name) => ({
    name,
    hard: constraintsFor(args.extraction, name),
    mustDoKeywords: mustDos(args.extraction)
      .filter((m) => m.participant === name)
      .map((m) => m.value.toLowerCase()),
  }));

  const home = args.logistics.accommodation;
  const nodes: MatrixNode[] = [
    ...(home ? [{ id: "accommodation", lat: home.lat, lon: home.lon }] : []),
    ...activities.map((a) => ({ id: a.place.id, lat: a.place.lat, lon: a.place.lon })),
  ];

  const matrix = await fetchMatrix(nodes, args.logistics.transport);

  const itinerary = buildItinerary({
    logistics: args.logistics,
    fixedBookings: args.bookings,
    participants,
    activities,
    matrix,
    locked: args.locked ?? [],
    seed: args.seed ?? 42,
  });
  return {
    ...itinerary,
    summary: { ...itinerary.summary, topVotedTotal: itinerary.summary.topVotedTotal + selectedUnlocated.length },
    unscheduled: [...itinerary.unscheduled, ...selectedUnlocated.map((suggestion) => ({
      placeId: unlocatedPlaceId(suggestion.name), name: suggestion.name,
      reason: "Location unverified. Kept in your trip; confirm its location to schedule it.",
    }))],
  };
}

/** Extraction output into optimizer constraints.
 *
 *  Only `hard` items become constraints. A soft preference influences scoring
 *  through votes and must-dos, never feasibility — which is what keeps the
 *  hard/soft distinction meaningful all the way through. */
export function constraintsFor(
  extraction: ExtractionResult,
  participant: string,
): HardConstraint[] {
  const out: HardConstraint[] = [];

  for (const item of hardConstraints(extraction)) {
    if (item.participant !== participant) continue;

    const s = item.structured;
    if (
      item.category === "availability" &&
      s?.dayOfWeek &&
      s.startTime &&
      s.endTime &&
      !Number.isNaN(toMinutes(s.startTime)) &&
      !Number.isNaN(toMinutes(s.endTime))
    ) {
      out.push({
        kind: "unavailable",
        dayOfWeek: s.dayOfWeek,
        start: s.startTime,
        end: s.endTime,
        reason: item.value,
      });
      continue;
    }

    if (item.category === "avoidance" || item.category === "mobility") {
      const keywords = item.value
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3 && !STOPWORDS.has(w));
      if (keywords.length > 0) {
        out.push({ kind: "excludes", keywords, reason: item.value });
      }
    }
  }

  return out;
}

const STOPWORDS = new Set([
  "like",
  "especially",
  "activities",
  "activity",
  "very",
  "much",
  "with",
  "that",
  "this",
  "from",
  "want",
  "dont",
  "prefer",
  "minimal",
  "would",
  "rather",
]);
