import { Trash2, ArrowUpRight, MapPin } from "lucide-react";
import { Card, Pill, AvatarGroup, PlaceImage } from "../primitives";
import type { Trip, PastTrip, TripPhase } from "../../types/domain";

const PHASE_LABEL: Record<TripPhase, string> = {
  invite: "Inviting",
  brainstorm: "Brainstorming",
  import: "Reading the chat",
  preferences: "Confirming preferences",
  recommendations: "Voting",
  logistics: "Adding details",
  itinerary: "Building the plan",
  complete: "Ready",
};

/** Phases where something is actively happening in the group. */
const LIVE_PHASES: ReadonlySet<TripPhase> = new Set(["brainstorm", "recommendations"]);

interface TripCardProps {
  trip: Trip;
  onOpen: (tripId: string) => void;
  onDelete?: ((tripId: string) => void) | undefined;
}

/** The hero of the dashboard. Image-forward and large, because the
 *  destination is the most characteristic thing in a trip planner's world. */
export function TripCard({ trip, onOpen, onDelete }: TripCardProps) {
  const isLive = LIVE_PHASES.has(trip.phase);

  return (
    <article className="travel-trip-card">
      {onDelete && <button type="button" className="travel-trip-delete" aria-label={`Delete ${trip.name}`} onClick={() => onDelete(trip.id)}><Trash2 aria-hidden="true" className="size-3.5" /></button>}
      <button type="button" aria-label={`Open ${trip.name}`} className="travel-trip-open" onClick={() => onOpen(trip.id)}>
        <PlaceImage src={trip.imageUrl} alt={trip.destination.name} category="place" seed={trip.id} className="travel-trip-photo" />
        <span className="travel-trip-content">
          <span className="inline-flex items-center gap-1.5 text-micro text-muted-strong"><MapPin aria-hidden="true" className="size-3.5" />{trip.destination.name}</span>
          <h3>{trip.name}</h3>
          <p className="mb-3 text-small text-muted-strong">{trip.dateLabel} · {trip.participants.length} travelling</p>
          <span className="flex flex-wrap items-center gap-3"><Pill tone={isLive ? "live" : "neutral"} live={isLive}>{PHASE_LABEL[trip.phase]}</Pill><AvatarGroup names={trip.participants.map((p) => p.name)} size="sm" /></span>
        </span>
        <span className="travel-trip-arrow size-9 items-center justify-center rounded-full bg-lime text-ink"><ArrowUpRight aria-hidden="true" className="size-4" /></span>
      </button>
    </article>
  );
}

interface PastTripCardProps {
  trip: PastTrip;
  onOpen: (tripId: string) => void;
}

/** Deliberately quieter than TripCard: smaller radius, a thumbnail instead of
 *  a hero image, one row. The contrast is what tells you it's an archive. */
export function PastTripCard({ trip, onOpen }: PastTripCardProps) {
  return (
    <Card shape="compact" elevation="flat" className="p-0">
      <button
        onClick={() => onOpen(trip.id)}
        className="flex w-full cursor-pointer items-center gap-4 p-3 text-left transition-colors duration-200 hover:bg-[color-mix(in_srgb,var(--color-sage)_38%,transparent)]"
      >
        <img
          src={trip.imageUrl}
          alt=""
          loading="lazy"
          className="size-14 shrink-0 rounded-[10px] object-cover"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-medium text-ink">{trip.name}</span>
          <span className="block text-small text-muted-strong">{trip.whenLabel}</span>
        </span>
        <Pill tone="done">Completed</Pill>
      </button>
    </Card>
  );
}
