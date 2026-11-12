import { useState } from "react";
import { Button, Card, Pill, Avatar } from "../../components/primitives";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import type { Trip } from "../../types/domain";

const PROMPTS = ["Places", "Things to do", "Budget", "Food", "Work hours", "How much walking"];

interface BrainstormProps {
  trip: Trip;
  isHost: boolean;
  onFinish: () => void;
}

/** A holding screen while the group talks in WhatsApp. JOVI deliberately has
 *  no chat of its own — people are already talking somewhere. */
export function Brainstorm({ trip, isHost, onFinish }: BrainstormProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <ScreenShell hasStickyBar>
        <JourneyProgress current="gather" />

        <h1 className="mt-10 text-h1 font-bold tracking-[-0.022em]">Talk it over</h1>
        <p className="mt-2 max-w-[56ch] text-body text-muted-strong">
          Head to your WhatsApp group and throw ideas around. When everyone has had their say,
          bring the chat back here.
        </p>

        <Card className="mt-7 p-[var(--spacing-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-3">
              <span className="flex -space-x-2">
                {trip.participants.map((p) => (
                  <Avatar key={p.id} name={p.name} ringed />
                ))}
              </span>
              <span className="text-body text-ink">{trip.participants.length} talking</span>
            </span>
            <Pill tone="live" live>
              Brainstorming
            </Pill>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {PROMPTS.map((p) => (
              <span
                key={p}
                className="rounded-full bg-sage px-3 py-1.5 text-small text-forest"
              >
                {p}
              </span>
            ))}
          </div>
          <p className="mt-3 text-small text-muted-strong">
            Worth covering, so JOVI has something to work with.
          </p>

          {trip.whatsappLink && (
            <Button
              className="mt-5"
              onClick={() => window.open(trip.whatsappLink, "_blank", "noopener,noreferrer")}
            >
              Open the group
            </Button>
          )}
        </Card>
      </ScreenShell>

      <StickyActionBar
        summary={
          <p className="text-small text-muted-strong">
            {isHost ? "Finish when everyone has had a say" : `Waiting for the host to finish`}
          </p>
        }
      >
        {isHost ? (
          confirming ? (
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Not yet
              </Button>
              <Button onClick={onFinish}>Everyone&rsquo;s had a say</Button>
            </>
          ) : (
            <Button fullWidth onClick={() => setConfirming(true)}>
              Done talking
            </Button>
          )
        ) : (
          <Button fullWidth disabled>
            Waiting for the host
          </Button>
        )}
      </StickyActionBar>
    </>
  );
}
