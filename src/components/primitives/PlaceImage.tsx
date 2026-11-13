import { useState } from "react";
import { PlacePlaceholder } from "./PlacePlaceholder";
import type { PlaceCategory } from "../../types/place";

interface PlaceImageProps {
  src?: string | undefined;
  alt: string;
  category: PlaceCategory;
  /** Stable per place, so the placeholder does not change on re-render. */
  seed: string;
  className?: string;
  /** Credit required by the image's licence. Shown over the image. */
  attribution?: string | undefined;
  /** Above the fold, so it should not wait for the scroll. */
  eager?: boolean;
}

/**
 * A place's picture, or something considered in its absence.
 *
 * Handles the three states that actually occur: no photo at all (most
 * places), a photo that fails to load, and a photo that works. A broken image
 * must never show — it reads as a bug rather than as missing data.
 */
export function PlaceImage({
  src,
  alt,
  category,
  seed,
  className = "",
  attribution,
  eager = false,
}: PlaceImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || failed) {
    return <PlacePlaceholder category={category} seed={seed} className={className} />;
  }

  return (
    <span className={`relative block overflow-hidden ${className}`}>
      {/* Held underneath until the photo paints, so the card never flashes
          empty and never shifts. */}
      {!loaded && (
        <PlacePlaceholder category={category} seed={seed} className="absolute inset-0 size-full" />
      )}

      <img
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`size-full object-cover transition-opacity duration-[var(--motion-enter)] ease-[var(--ease-out)] ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />

      {attribution && loaded && (
        /* Wikimedia images are mostly CC BY-SA: credit is a licence
           condition, not a courtesy. */
        <span className="absolute bottom-1 right-1.5 max-w-[85%] truncate rounded-full bg-[rgba(24,48,39,0.55)] px-2 py-0.5 text-[10px] text-[rgba(255,253,250,0.92)]">
          {attribution}
        </span>
      )}
    </span>
  );
}
