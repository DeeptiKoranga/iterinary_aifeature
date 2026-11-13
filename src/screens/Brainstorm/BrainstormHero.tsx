import { Compass } from "lucide-react";
import { PlaceImage } from "../../components/primitives";
import type { Participant } from "../../types/domain";

/**
 * The group, thinking together.
 *
 * Everyone sits around a compass, joined to it by threads that are being
 * traced rather than completed, while ideas surface and fade. Nothing here
 * fills up or finishes: this is not a progress indicator, and it should never
 * read as one. The conversation is happening in WhatsApp, and the screen's
 * job is to say so pleasantly while it does.
 *
 * All of it is CSS, and the global prefers-reduced-motion rule stops every
 * animation at once — the composition still reads perfectly still.
 */

const IDEAS = ["Adventure", "Cafés", "Nature", "Food", "Photography"];

/** Where each idea floats, as a percentage of the frame. Hand-placed to sit
 *  clear of the avatar ring rather than scattered randomly. */
const IDEA_SPOTS = [
  { left: "6%", top: "14%" },
  { left: "78%", top: "10%" },
  { left: "3%", top: "78%" },
  { left: "82%", top: "76%" },
  { left: "64%", top: "88%" },
];

interface BrainstormHeroProps {
  people: Participant[];
  imageUrl: string;
  destination: string;
}

export function BrainstormHero({ people, imageUrl, destination }: BrainstormHeroProps) {
  const count = Math.max(people.length, 1);
  /** Horizontal spread is generous; vertical is tighter, because each seat
   *  carries a name label beneath it and the frame is wide and short. The
   *  ring is also nudged up so the lowest label clears the bottom edge. */
  const radiusX = 33;
  const radiusY = 24;
  const centreY = 46;

  /** Evenly spaced around the compass, starting at the top. */
  const seats = people.map((person, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    return {
      person,
      left: 50 + Math.cos(angle) * radiusX,
      top: centreY + Math.sin(angle) * radiusY,
    };
  });

  return (
    <div className="brainstorm-orbit relative aspect-[16/11] w-full overflow-hidden rounded-[var(--radius-hero)]">
      <PlaceImage
        src={imageUrl}
        alt={destination}
        category="place"
        seed={destination}
        eager
        className="absolute inset-0 size-full object-cover"
      />
      {/* Deep enough that avatars and text stay readable over any photo. */}
      <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(24,48,39,0.74),rgba(24,48,39,0.52)_45%,rgba(24,48,39,0.78))]" />

      {/* Threads from each person to the middle. */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-0 size-full"
      >
        {seats.map(({ person, left, top }, i) => (
          <line
            key={person.id}
            x1={left}
            y1={top}
            x2={50}
            y2={centreY}
            stroke="rgba(223,233,223,0.5)"
            strokeWidth={0.3}
            className="thread"
            style={{ animationDelay: `${i * 700}ms` }}
          />
        ))}
      </svg>

      {/* The compass they are all pointed at. */}
      <div
        className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ top: `${centreY}%` }}
      >
        <span className="absolute inset-0 -m-4 rounded-full bg-sage/30 breathe" aria-hidden="true" />
        <span className="relative flex size-14 items-center justify-center rounded-full border border-[rgba(223,233,223,0.45)] bg-[rgba(24,48,39,0.55)] backdrop-blur-sm sm:size-16">
          <Compass strokeWidth={1.5} className="size-7 text-sage sm:size-8" />
        </span>
      </div>

      {/* Everyone, drifting gently. */}
      {seats.map(({ person, left, top }, i) => (
        <div
          key={person.id}
          className="absolute -translate-x-1/2 -translate-y-1/2 drift"
          style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${i * 1800}ms` }}
        >
          <span className="flex flex-col items-center gap-1.5">
            <span className="flex size-11 items-center justify-center rounded-full border-2 border-[rgba(255,253,250,0.75)] bg-sage text-small font-semibold text-forest shadow-[var(--shadow-rest)] sm:size-12">
              {initials(person.name)}
            </span>
            <span className="rounded-full bg-[rgba(24,48,39,0.5)] px-2 py-0.5 text-micro text-[rgba(255,253,250,0.92)] backdrop-blur-sm">
              {person.name}
            </span>
          </span>
        </div>
      ))}

      {/* Ideas surfacing. */}
      {IDEAS.map((idea, i) => {
        const spot = IDEA_SPOTS[i % IDEA_SPOTS.length]!;
        return (
          <span
            key={idea}
            aria-hidden="true"
            className="bubble-rise absolute rounded-full border border-[rgba(223,233,223,0.3)] bg-[rgba(24,48,39,0.45)] px-3 py-1.5 text-micro text-[rgba(255,253,250,0.95)] backdrop-blur-sm"
            style={{ ...spot, animationDelay: `${i * 2100}ms` }}
          >
            {idea}
          </span>
        );
      })}

      {/* Live, but not loading. */}
      <span className="pulse-live absolute left-5 top-5 inline-flex items-center gap-2 rounded-full bg-[rgba(24,48,39,0.55)] px-3 py-1.5 text-micro font-semibold text-sage backdrop-blur-sm">
        Talking it over
      </span>
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase();
}
