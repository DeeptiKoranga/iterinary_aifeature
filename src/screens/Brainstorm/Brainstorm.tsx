import { useState } from "react";
import { MessageCircle, Check, Clock } from "lucide-react";
import { Button, Card } from "../../components/primitives";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { BrainstormHero } from "./BrainstormHero";
import type { Trip } from "../../types/domain";

const PROMPTS = [
  "Places you'd like to see",
  "Things you'd like to do",
  "What you'd rather spend",
  "Food that matters to you",
  "Hours you can't move",
  "How much walking is fine",
];

interface BrainstormProps {
  trip: Trip;
  isHost: boolean;
  hostName: string;
  onFinish: () => void;
}

/** A holding screen while the group talks in WhatsApp. JOVI deliberately has
 *  no chat of its own — people are already talking somewhere. */
export function Brainstorm({ trip, isHost, hostName, onFinish }: BrainstormProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <ScreenShell hasStickyBar>
        <JourneyProgress current="gather" />

        <div className="mt-8">
          <BrainstormHero
            people={trip.participants}
            imageUrl={trip.imageUrl}
            destination={trip.destination.name}
          />
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <h1 className="text-h1 font-bold tracking-[-0.022em]">Talk it over</h1>
            <p className="mt-2 max-w-[52ch] text-body text-muted-strong">
              Head to your WhatsApp group and throw ideas around. Nothing here is listening —
              when you&rsquo;re done, you&rsquo;ll bring the chat back yourself.
            </p>

            {trip.whatsappLink && (
              <Button
                className="mt-6"
                onClick={() => window.open(trip.whatsappLink, "_blank", "noopener,noreferrer")}
              >
                <MessageCircle strokeWidth={2} className="size-4" />
                Open the group
              </Button>
            )}
          </div>

          <Card className="p-[var(--spacing-card)]">
            <h2 className="label-eyebrow">Worth covering</h2>
            <p className="mt-2 text-small text-muted-strong">
              The more of these come up, the better the plan JOVI can build.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {PROMPTS.map((prompt) => (
                <li
                  key={prompt}
                  className="rounded-full border border-line bg-ivory px-3 py-1.5 text-small text-ink"
                >
                  {prompt}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </ScreenShell>

      <StickyActionBar
        summary={
          <p className="inline-flex items-center gap-2 text-small text-muted-strong">
            {isHost ? (
              <>
                <Check strokeWidth={2} className="size-3.5" />
                Finish when everyone has had a say
              </>
            ) : (
              <>
                <Clock strokeWidth={2} className="size-3.5" />
                {hostName} says when the group is done
              </>
            )}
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
            Waiting for {hostName}
          </Button>
        )}
      </StickyActionBar>
    </>
  );
}
