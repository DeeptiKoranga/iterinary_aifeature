/** Core domain types. Grows as later milestones add preferences, places,
 *  votes and itineraries. */

export type Role = "host" | "member";

export type TripPhase =
  | "invite"
  | "brainstorm"
  | "import"
  | "preferences"
  | "recommendations"
  | "logistics"
  | "itinerary"
  | "complete";

/** The four stages of the journey indicator (context.md §4). */
export type JourneyStage = "gather" | "understand" | "choose" | "plan";

const PHASE_STAGE: Record<TripPhase, JourneyStage> = {
  invite: "gather",
  brainstorm: "gather",
  import: "gather",
  preferences: "understand",
  recommendations: "choose",
  logistics: "plan",
  itinerary: "plan",
  complete: "plan",
};

export function stageForPhase(phase: TripPhase): JourneyStage {
  return PHASE_STAGE[phase];
}

const PHASE_ORDER: readonly TripPhase[] = [
  "invite",
  "brainstorm",
  "import",
  "preferences",
  "recommendations",
  "logistics",
  "itinerary",
  "complete",
];

/** The phase after this one, or null at the end of the journey. */
export function nextPhase(phase: TripPhase): TripPhase | null {
  const i = PHASE_ORDER.indexOf(phase);
  return i >= 0 && i < PHASE_ORDER.length - 1 ? (PHASE_ORDER[i + 1] ?? null) : null;
}

/** The phase before this one, or null at the start. Going back is allowed
 *  everywhere: a group that has voted may still want to change a preference,
 *  and work already done is kept rather than discarded. */
export function previousPhase(phase: TripPhase): TripPhase | null {
  const i = PHASE_ORDER.indexOf(phase);
  return i > 0 ? (PHASE_ORDER[i - 1] ?? null) : null;
}

export const PHASE_LABELS: Record<TripPhase, string> = {
  invite: "Invite the group",
  brainstorm: "Brainstorm in WhatsApp",
  import: "Import the chat",
  preferences: "Review preferences",
  recommendations: "Vote on ideas",
  logistics: "Add trip details",
  itinerary: "Build the itinerary",
  complete: "Done",
};

export interface Participant {
  id: string;
  name: string;
  role: Role;
}

export interface Destination {
  /** What the user typed or picked, e.g. "Goa". */
  name: string;
  /** Fuller label once resolved, e.g. "Goa, India". */
  label?: string;
  lat?: number;
  lon?: number;
  /** How the coordinates were obtained. "pending" means a real place lookup
   *  has not run yet — see places/geocode.ts. */
  source: "offline" | "api" | "pending";
}

export interface Trip {
  id: string;
  name: string;
  destination: Destination;
  /** Display range, e.g. "12–15 July". Real dates arrive with logistics. */
  dateLabel: string;
  phase: TripPhase;
  participants: Participant[];
  imageUrl: string;
  whatsappLink?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PastTrip {
  id: string;
  name: string;
  /** e.g. "February 2025" */
  whenLabel: string;
  imageUrl: string;
}

export function hasCoordinates(
  d: Destination,
): d is Destination & { lat: number; lon: number } {
  return typeof d.lat === "number" && typeof d.lon === "number";
}
