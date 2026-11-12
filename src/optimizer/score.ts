import type { CandidateActivity } from "./types";

/** Stage 4 — scoring.
 *
 *  Everything reaching here is already feasible, so these weights decide
 *  between good plans rather than between legal and illegal ones. That
 *  separation is the whole point: no weight can schedule over a work block.
 */

export interface Weights {
  votes: number;
  mustDo: number;
  coverage: number;
  cost: number;
  travel: number;
}

export const DEFAULT_WEIGHTS: Weights = {
  votes: 0.34,
  mustDo: 0.26,
  coverage: 0.18,
  cost: 0.12,
  travel: 0.1,
};

export interface ActivityScoreContext {
  participantCount: number;
  budgetPerPersonInr: number;
  travelMin: number;
  maxTravelMin: number;
}

/** How strongly the group wants this, 0–1. A "maybe" counts for a third of
 *  an "I'm in" — enough to break ties, not enough to beat real enthusiasm. */
export function voteStrength(activity: CandidateActivity, participantCount: number): number {
  if (participantCount === 0) return 0;
  const score = activity.votesIn.length + activity.votesMaybe.length / 3;
  return Math.min(1, score / participantCount);
}

export function scoreActivity(
  activity: CandidateActivity,
  attendees: string[],
  ctx: ActivityScoreContext,
  weights: Weights = DEFAULT_WEIGHTS,
): number {
  const votes = voteStrength(activity, ctx.participantCount);
  const mustDo =
    activity.mustDoBy.length === 0
      ? 0
      : activity.mustDoBy.filter((n) => attendees.includes(n)).length /
        activity.mustDoBy.length;
  const coverage = ctx.participantCount === 0 ? 0 : attendees.length / ctx.participantCount;
  const cost =
    ctx.budgetPerPersonInr <= 0
      ? 0.5
      : 1 - Math.min(1, activity.estCostInr / ctx.budgetPerPersonInr);
  const travel =
    ctx.maxTravelMin <= 0 ? 1 : 1 - Math.min(1, ctx.travelMin / ctx.maxTravelMin);

  return (
    weights.votes * votes +
    weights.mustDo * mustDo +
    weights.coverage * coverage +
    weights.cost * cost +
    weights.travel * travel
  );
}

/** Mulberry32 — a small seeded PRNG. Determinism matters here: the same
 *  input must give the same itinerary, or the re-optimize preview cannot be
 *  trusted and a demo cannot be rehearsed. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
