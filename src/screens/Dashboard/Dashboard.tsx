import { TripCard, PastTripCard } from "../../components/domain";
import { ScreenShell } from "../../components/layout";
import { Card } from "../../components/primitives";
import type { PastTrip, Trip } from "../../types/domain";

interface DashboardProps {
  greetingName: string;
  trips: Trip[];
  pastTrips: PastTrip[];
  onOpenTrip: (tripId: string) => void;
  onCreateTrip: () => void;
}

export function Dashboard({
  greetingName,
  trips,
  pastTrips,
  onOpenTrip,
  onCreateTrip,
}: DashboardProps) {
  return (
    <>
      <ScreenShell>
        <h1 className="text-display font-bold tracking-[-0.03em]">Hello, {greetingName}</h1>
        <p className="mt-2 max-w-[42ch] text-body text-muted-strong">
          {trips.length > 0
            ? "Pick up where your group left off."
            : "Nothing planned yet. Start a trip and invite the group."}
        </p>

        <section className="mt-[var(--spacing-section)]">
          <h2 className="label-eyebrow">Current trips</h2>
          <div className="mt-4 flex flex-col gap-5">
            {trips.length > 0 ? (
              trips.map((trip) => <TripCard key={trip.id} trip={trip} onOpen={onOpenTrip} />)
            ) : (
              <Card className="p-[var(--spacing-card)]">
                <p className="text-body text-ink">No trips yet.</p>
                <p className="mt-1 text-small text-muted-strong">
                  Use the button below to plan one.
                </p>
              </Card>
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
        className="fixed bottom-7 right-6 z-30 inline-flex size-14 items-center justify-center rounded-full bg-forest text-[26px] leading-none text-paper shadow-[var(--shadow-lift)] transition-[background-color,transform] duration-200 ease-[var(--ease-calm)] hover:-translate-y-0.5 hover:bg-accent"
      >
        +
      </button>
    </>
  );
}
