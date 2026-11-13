import { useState } from "react";
import { Button, Card, Input, Avatar, PlaceImage } from "../../components/primitives";
import { ArrowUpRight, MapPin } from "lucide-react";
import "./Join.css";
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
        <Card className="join-unavailable mt-12 p-[var(--spacing-card)]">
          <MapPin className="mb-6 size-10 text-accent" strokeWidth={1.25} />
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
      <div className="join-welcome">
      <Card shape="hero" className="join-photo p-0">
          <PlaceImage src={trip.imageUrl} alt={trip.destination.name} category="place" seed={trip.id} eager className="absolute inset-0 size-full" />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[rgba(24,48,39,0.75)] to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
            <p className="text-small font-medium text-[rgba(255,253,250,0.85)]">
              You&rsquo;re invited · {trip.destination.name}
            </p>
            <h2 className="mt-2 text-[clamp(32px,4vw,48px)] leading-tight tracking-[-0.04em] text-paper">{trip.name}</h2>
            <p className="mt-3 text-small text-paper">{trip.dateLabel}</p>
          </div>
      </Card>

      <div className="join-copy">
        <span className="join-stamp" aria-hidden="true"><ArrowUpRight strokeWidth={1.5} className="size-7" /></span>
        <p className="label-eyebrow">Your people are going places</p>
        <h1>There&rsquo;s room<br />for <em>you.</em></h1>
        <div className="mt-6 flex -space-x-2">{trip.participants.slice(0, 4).map((p) => <Avatar key={p.id} name={p.name} ringed />)}</div>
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
        <p className="mt-7 max-w-[38ch] text-small text-muted-strong">Use the name you go by in the group so your ideas find their way into the plan.</p>
      </div>
      </div>
    </ScreenShell>
  );
}
