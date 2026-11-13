import { TripCard, PastTripCard } from "../../components/domain";
import { ScreenShell } from "../../components/layout";
import { EmptyState } from "../../components/primitives";
import { Plus, Map as MapIcon } from "lucide-react";
import type { PastTrip, Trip } from "../../types/domain";

interface DashboardProps {
  greetingName: string;
  onDeleteTrip: (tripId: string) => void;
  trips: Trip[];
  pastTrips: PastTrip[];
  onOpenTrip: (tripId: string) => void;
  onCreateTrip: () => void;
}

export function Dashboard({
  greetingName,
  onDeleteTrip,
  trips,
  pastTrips,
  onOpenTrip,
  onCreateTrip,
}: DashboardProps) {
  return (
    <>
      <ScreenShell>
        <h1 className="text-display font-bold tracking-[-0.03em]">
          {greetingName === "there" ? "Hello there" : `Hello, ${greetingName}`}
        </h1>
        <p className="mt-2 max-w-[42ch] text-body text-muted-strong">
          {trips.length > 0
            ? "Pick up where your group left off."
            : "Nothing planned yet. Start a trip and invite the group."}
        </p>

        <section className="mt-[var(--spacing-section)]">
          <h2 className="label-eyebrow">Current trips</h2>
          <div className="mt-4 flex flex-col gap-5">
            {trips.length > 0 ? (
              trips.map((trip, i) => (
                <div
                  key={trip.id}
                  className="enter-rise"
                  style={{ animationDelay: `${Math.min(i, 6) * 70}ms` }}
                >
                  <TripCard trip={trip} onOpen={onOpenTrip} onDelete={onDeleteTrip} />
                </div>
              ))
            ) : (
              <EmptyState
                icon={MapIcon}
                title="No trips yet"
                detail="Start one, invite the group, and let the chat do the rest."
              />
            )}
          </div>
        </section>

        {pastTrips.length > 0 && (
          <section className="mt-[var(--spacing-section)]">
            <h2 className="label-eyebrow">Past trips</h2>
            <div className="mt-4 flex flex-col gap-2">
              {pastTrips.map((trip) => (
                <PastTripCard key={trip.id} trip={trip} onOpen={onOpenTrip} />
              ))}
            </div>
          </section>
        )}
      </ScreenShell>

      <button
        onClick={onCreateTrip}
        aria-label="Plan a new trip"
        className="fixed bottom-7 right-6 z-30 inline-flex size-14 items-center justify-center rounded-full bg-forest text-paper shadow-[var(--shadow-lift)] transition-[background-color,transform] duration-[var(--motion-hover)] ease-[var(--ease-calm)] hover:-translate-y-0.5 hover:bg-accent active:scale-95"
      >
        <Plus strokeWidth={2.25} className="size-6" />
      </button>
    </>
  );
}
