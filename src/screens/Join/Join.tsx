import { useState } from "react";
import { Button, Card, Input } from "../../components/primitives";
import { ScreenShell } from "../../components/layout";
import type { Trip } from "../../types/domain";

interface JoinProps {
  trip: Trip | null;
  onJoin: (name: string) => void;
  onDismiss: () => void;
}

/** Reads naturally for one, two, or many names. */
function alreadyIn(names: string[]): string {
  if (names.length === 0) return "You'll be the first one in.";
  if (names.length === 1) return `${names[0]} is already in.`;
  const last = names[names.length - 1];
  return `${names.slice(0, -1).join(", ")} and ${last} are already in.`;
}

/** What an invite link opens.
 *
 *  When the trip is in this browser, someone can put their name in and be
 *  added. When it is not, the screen says so rather than pretending — a link
 *  opened on another device has nothing to join. */
export function Join({ trip, onJoin, onDismiss }: JoinProps) {
  const [name, setName] = useState("");

  if (!trip) {
    return (
      <ScreenShell>
        <Card className="mt-12 p-[var(--spacing-card)]">
          <h1 className="text-h2 font-semibold">This trip isn&rsquo;t on this device</h1>
          <p className="mt-2 max-w-[56ch] text-body text-muted-strong">
            JOVI keeps each trip in the browser that created it, so an invite link only opens
            on that device. Ask whoever sent it to add you from their end.
          </p>
          <Button className="mt-5" onClick={onDismiss}>
            See my trips
          </Button>
        </Card>
      </ScreenShell>
    );
  }

  const already = trip.participants.map((p) => p.name.toLowerCase());
  const taken = already.includes(name.trim().toLowerCase());

  return (
    <ScreenShell>
      <Card shape="hero" className="mt-10 p-0">
        <div className="relative aspect-[21/9] overflow-hidden">
          <img src={trip.imageUrl} alt={trip.destination.name} className="size-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[rgba(24,48,39,0.75)] to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
            <p className="text-small font-medium text-[rgba(255,253,250,0.85)]">
              You&rsquo;re invited · {trip.destination.name}
            </p>
            <h1 className="mt-1 text-h1 font-bold tracking-[-0.022em] text-paper">{trip.name}</h1>
          </div>
        </div>
      </Card>

      <Card className="mt-5 max-w-md p-[var(--spacing-card)]">
        <h2 className="label-eyebrow">Join the trip</h2>
        <p className="mt-2 text-small text-muted-strong">{alreadyIn(trip.participants.map((p) => p.name))}</p>

        <div className="mt-4">
          <Input
            label="Your name"
            value={name}
            placeholder="The name you use in WhatsApp"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && name.trim() && !taken) onJoin(name.trim());
            }}
            {...(taken ? { error: "Someone with that name is already on the trip." } : {})}
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => onJoin(name.trim())} disabled={!name.trim() || taken}>
            Join
          </Button>
          <Button variant="ghost" onClick={onDismiss}>
            Not now
          </Button>
        </div>
      </Card>
    </ScreenShell>
  );
}
