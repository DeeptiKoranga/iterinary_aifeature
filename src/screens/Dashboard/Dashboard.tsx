import { Plus, ArrowUpRight, Compass } from "lucide-react";
import { TripCard, PastTripCard } from "../../components/domain";
import { ScreenShell } from "../../components/layout";
import { Button } from "../../components/primitives";
import { DashboardHero } from "./DashboardHero";
import type { PastTrip, Trip } from "../../types/domain";

interface DashboardProps {
  greetingName: string;
  onDeleteTrip: (tripId: string) => void;
  trips: Trip[];
  pastTrips: PastTrip[];
  onOpenTrip: (tripId: string) => void;
  onCreateTrip: () => void;
}

export function Dashboard({ greetingName, onDeleteTrip, trips, pastTrips, onOpenTrip, onCreateTrip }: DashboardProps) {
  return (
    <ScreenShell>
      <DashboardHero onCreate={onCreateTrip} />
      <div className="travel-dashboard-heading">
        <div><p className="label-eyebrow mb-2">{greetingName === "there" ? "A little wanderlust" : `Good to see you, ${greetingName}`}</p><h2>Your next <em>chapter.</em></h2></div>
        <Button variant="secondary" onClick={onCreateTrip} aria-label="Plan a new trip"><Plus aria-hidden="true" className="size-4" />Plan a new trip</Button>
      </div>
      <div className="travel-journeys">
        <section aria-label="Current trips" className="travel-trip-list">
          {trips.length ? trips.map((trip) => <TripCard key={trip.id} trip={trip} onOpen={onOpenTrip} onDelete={onDeleteTrip} />) : (
            <div className="travel-empty"><Compass aria-hidden="true" className="size-8 text-accent" /><h3 className="text-h2 font-medium tracking-tight">Your first adventure starts here</h3><p className="max-w-[38ch] text-small text-muted-strong">A weekend away, a long-overdue reunion, or just a change of scenery. Start a trip and bring your people.</p><Button onClick={onCreateTrip}>Start your first trip <ArrowUpRight aria-hidden="true" className="size-4" /></Button></div>
          )}
        </section>
        <aside className="travel-journey-note"><p className="label-eyebrow">Less admin. More adventure.</p><h3>From &ldquo;we should go&rdquo;<br />to <em>&ldquo;we&rsquo;re really going.&rdquo;</em></h3><p className="max-w-[35ch] text-small text-muted-strong">Your group already has the ideas. JOVI brings the chat, the choices and the practical bits together.</p><ol><li><span>1</span>Bring your chat</li><li><span>2</span>Pick together</li><li><span>3</span>Go somewhere</li></ol></aside>
      </div>
      {pastTrips.length > 0 && <section className="mt-10"><div className="travel-dashboard-heading"><div><p className="label-eyebrow mb-2">The good memories</p><h2>Places you&rsquo;ve <em>been.</em></h2></div></div><div className="grid gap-3 sm:grid-cols-2">{pastTrips.map((trip) => <PastTripCard key={trip.id} trip={trip} onOpen={onOpenTrip} />)}</div></section>}
    </ScreenShell>
  );
}
