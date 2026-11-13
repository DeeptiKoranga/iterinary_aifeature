import { Trash2 } from "lucide-react";
import { Card, Pill, AvatarGroup } from "../primitives";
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
    <Card shape="hero" elevation="rest" className="group relative p-0">
      {onDelete && (
        /* Sits above the card button rather than inside it: a button inside a
           button is invalid, and a stray click here must not open the trip. */
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(trip.id);
          }}
          aria-label={`Delete ${trip.name}`}
          title="Delete this trip"
          className="absolute right-4 top-4 z-10 flex size-9 items-center justify-center rounded-full bg-[rgba(255,253,250,0.9)] text-muted-strong opacity-0 backdrop-blur-sm transition-[opacity,color,background-color] duration-[var(--motion-hover)] hover:bg-paper hover:text-warn focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Trash2 strokeWidth={1.75} className="size-4" />
        </button>
      )}

      <button
        onClick={() => onOpen(trip.id)}
        className="block w-full cursor-pointer text-left transition-[box-shadow,transform] duration-300 ease-[var(--ease-calm)] group-hover:-translate-y-0.5"
      >
        <div className="relative aspect-[16/9] overflow-hidden sm:aspect-[21/9]">
          <img
            src={trip.imageUrl}
            alt={trip.destination.name}
            loading="lazy"
            className="size-full object-cover transition-transform duration-[900ms] ease-[var(--ease-calm)] group-hover:scale-[1.04]"
          />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[rgba(24,48,39,0.72)] to-transparent" />

          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-7">
            <div className="min-w-0 flex-1">
              <p className="truncate text-small font-medium text-[rgba(255,253,250,0.82)]">
                {trip.destination.name} · {trip.dateLabel}
              </p>
              <h3 className="mt-1 text-h2 font-bold tracking-[-0.022em] text-paper sm:text-h1">
                {trip.name}
              </h3>
            </div>
            <span className="shrink-0">
              <AvatarGroup names={trip.participants.map((p) => p.name)} size="sm" />
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-4 pr-20 sm:px-7 sm:pr-24">
          <Pill tone={isLive ? "live" : "neutral"} live={isLive}>
            {PHASE_LABEL[trip.phase]}
          </Pill>
          <span className="text-small text-muted-strong">
            {trip.participants.length} travelling
          </span>
        </div>
      </button>
    </Card>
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
