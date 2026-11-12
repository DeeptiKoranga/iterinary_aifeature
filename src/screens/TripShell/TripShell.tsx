import { Button, Card, Pill } from "../../components/primitives";
import { JourneyProgress, ScreenShell } from "../../components/layout";
import {
  hasCoordinates,
  nextPhase,
  stageForPhase,
  PHASE_LABELS,
  type Trip,
} from "../../types/domain";

interface TripShellProps {
  trip: Trip;
  onAdvance: (phase: Trip["phase"]) => void;
}

/** Scaffold for phases whose screens are not built yet. Each milestone
 *  replaces one of these with the real screen; the advance control exists so
 *  the journey stays walkable in the meantime. */
export function TripShell({ trip, onAdvance }: TripShellProps) {
  const dest = trip.destination;
  const located = hasCoordinates(dest);
  const next = nextPhase(trip.phase);

  return (
    <ScreenShell>
      <JourneyProgress current={stageForPhase(trip.phase)} />

      <h1 className="mt-10 text-h1 font-bold tracking-[-0.022em]">{trip.name}</h1>
      <p className="mt-2 text-body text-muted-strong">
        {dest.label ?? dest.name} · {trip.dateLabel}
      </p>

      <Card className="mt-8 p-[var(--spacing-card)]">
        <h2 className="label-eyebrow">Stored for this trip</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          <Row term="Step" detail={PHASE_LABELS[trip.phase]} />
          <Row term="Travellers" detail={`${trip.participants.length}`} />
          <Row
            term="Coordinates"
            detail={
              hasCoordinates(dest)
                ? `${dest.lat.toFixed(4)}, ${dest.lon.toFixed(4)}`
                : "Resolves when place search is live"
            }
          />
          <Row term="WhatsApp group" detail={trip.whatsappLink ? "Linked" : "Not linked yet"} />
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Pill tone={located ? "neutral" : "warn"}>{locationLabel(dest.source, located)}</Pill>
        </div>
      </Card>

      <Card className="mt-5 border-dashed p-[var(--spacing-card)]">
        <h2 className="label-eyebrow">Not built yet</h2>
        <p className="mt-3 max-w-[56ch] text-body text-ink">
          The {PHASE_LABELS[trip.phase].toLowerCase()} screen arrives in a later milestone.
          Skip ahead to keep walking the journey.
        </p>
        {next && (
          <Button className="mt-5" variant="secondary" onClick={() => onAdvance(next)}>
            Skip to {PHASE_LABELS[next].toLowerCase()}
          </Button>
        )}
      </Card>
    </ScreenShell>
  );
}

/** Says where the coordinates came from, so a fallback is never mistaken for
 *  a live lookup. */
function locationLabel(source: Trip["destination"]["source"], located: boolean): string {
  if (!located) return "Coordinates pending";
  if (source === "api") return "Found by place search";
  if (source === "offline") return "From the offline list";
  return "Located";
}

function Row({ term, detail }: { term: string; detail: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
      <dt className="text-small text-muted-strong">{term}</dt>
      <dd className="text-small font-medium text-ink">{detail}</dd>
    </div>
  );
}
