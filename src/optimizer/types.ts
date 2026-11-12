import type { Place } from "../types/place";
import type { Logistics, FixedBooking } from "../types/logistics";
import type { TravelMatrix } from "../routing/matrix";

/** A hard limit on when or whether someone can do something. These are never
 *  traded off against anything — stage 1 removes violations before any
 *  scoring happens, so no weight can out-vote a constraint. */
export type HardConstraint =
  | { kind: "unavailable"; dayOfWeek: string; start: string; end: string; reason: string }
  | { kind: "excludes"; keywords: string[]; reason: string };

export interface OptimizerParticipant {
  name: string;
  hard: HardConstraint[];
  mustDoKeywords: string[];
}

export interface CandidateActivity {
  place: Place;
  durationMin: number;
  estCostInr: number;
  /** Lowercased words used for exclusion and must-do matching. */
  tags: string[];
  votesIn: string[];
  votesMaybe: string[];
  mustDoBy: string[];
}

export interface OptimizerInput {
  logistics: Logistics;
  fixedBookings: FixedBooking[];
  participants: OptimizerParticipant[];
  activities: CandidateActivity[];
  matrix: TravelMatrix;
  /** Place ids the user pinned. Re-optimization must not move them. */
  locked: string[];
  /** Same seed and input gives the same itinerary, every time. */
  seed: number;
}
