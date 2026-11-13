import {
  Mountain,
  Coffee,
  Compass,
  Waves,
  Trees,
  Landmark,
  UtensilsCrossed,
  Camera,
  type LucideIcon,
} from "lucide-react";
import type { PlaceCategory } from "../../types/place";

/**
 * What a card shows when there is no photograph of the place.
 *
 * Most places have none — Geoapify returns no imagery at all, and Wikimedia
 * covers landmarks but not cafés. So this is not a fallback tucked away at
 * the edges; it is what a good half of the interface looks like, and it is
 * designed accordingly: palette gradients and a category mark, never a grey
 * box with a broken-image icon.
 *
 * It deliberately does not pretend to be the venue. A generic stock photo
 * captioned "Landour Bakehouse" tells the user something untrue.
 */

interface Look {
  icon: LucideIcon;
  /** Two palette colours, mixed into a soft wash. */
  from: string;
  to: string;
}

const BY_CATEGORY: Record<PlaceCategory, Look[]> = {
  cafe: [
    { icon: Coffee, from: "var(--color-sage)", to: "var(--color-paper)" },
    { icon: UtensilsCrossed, from: "var(--color-warn-soft)", to: "var(--color-paper)" },
  ],
  activity: [
    { icon: Compass, from: "var(--color-sage)", to: "var(--color-ivory)" },
    { icon: Waves, from: "var(--color-sage)", to: "var(--color-paper)" },
  ],
  place: [
    { icon: Mountain, from: "var(--color-sage)", to: "var(--color-ivory)" },
    { icon: Landmark, from: "var(--color-warn-soft)", to: "var(--color-ivory)" },
    { icon: Trees, from: "var(--color-sage)", to: "var(--color-paper)" },
    { icon: Camera, from: "var(--color-ivory)", to: "var(--color-sage)" },
  ],
};

/** Stable per place, so a card does not change character on re-render. */
function pick(category: PlaceCategory, seed: string): Look {
  const looks = BY_CATEGORY[category];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return looks[hash % looks.length]!;
}

interface PlacePlaceholderProps {
  category: PlaceCategory;
  /** Usually the place name or id — anything stable for this place. */
  seed: string;
  className?: string;
}

export function PlacePlaceholder({ category, seed, className = "" }: PlacePlaceholderProps) {
  const look = pick(category, seed);
  const Icon = look.icon;

  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center ${className}`}
      style={{ background: `linear-gradient(145deg, ${look.from}, ${look.to})` }}
    >
      <Icon
        strokeWidth={1.25}
        className="size-1/4 max-h-16 min-h-7 max-w-16 min-w-7 text-forest/35"
      />
    </div>
  );
}

export { BY_CATEGORY as PLACEHOLDER_LOOKS, pick as pickPlaceholder };
