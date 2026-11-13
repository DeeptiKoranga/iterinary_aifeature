import { useState } from "react";
import { MessageCircle, Check, Clock } from "lucide-react";
import { Button, Card } from "../../components/primitives";
import { JourneyProgress, ScreenShell, StickyActionBar } from "../../components/layout";
import { DestinationInspiration } from "../../components/domain/DestinationInspiration";
import { BrainstormHero } from "./BrainstormHero";
import "./Brainstorm.css";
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

        <div className="brainstorm-intro">
          <div className="brainstorm-copy">
            <p className="label-eyebrow">A little daydreaming goes a long way</p>
            <h1>Talk it over.<br /><em>Dream it up.</em></h1>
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
            <p className="mt-6 text-small text-muted-strong">{trip.destination.name} · {trip.dateLabel}</p>
          </div>
          <BrainstormHero people={trip.participants} imageUrl={trip.imageUrl} destination={trip.destination.name} />
        </div>
          <Card className="brainstorm-prompts p-[var(--spacing-card)]">
            <div>
            <h2 className="text-h3 font-medium tracking-tight">Start with &ldquo;what if&hellip;&rdquo;</h2>
            <p className="mt-2 text-small text-muted-strong">
              The more of these come up, the better the plan JOVI can build.
            </p>
            </div>
            <ul className="brainstorm-prompt-list">
              {PROMPTS.map((prompt, i) => (
                <li
                  key={prompt}
                  className="text-small text-ink"
                >
                  <span aria-hidden="true">0{i + 1}</span>
                  {prompt}
                </li>
              ))}
            </ul>
          </Card>
        <DestinationInspiration trip={trip} />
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
