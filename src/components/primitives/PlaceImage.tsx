import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fetchCafePhoto, representativeCafePhoto, type CafePhoto } from "../../places/photos";
import { PlacePlaceholder } from "./PlacePlaceholder";
import type { PlaceCategory } from "../../types/place";

interface PlaceImageProps {
  src?: string | undefined;
  alt: string;
  lat?: number;
  lon?: number;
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
  lat,
  lon,
  category,
  seed,
  className = "",
  attribution,
  eager = false,
}: PlaceImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  const container = useRef<HTMLSpanElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [cafePhoto, setCafePhoto] = useState<CafePhoto | null>(null);

  // Cached images can load before passive effects; reset before their load event.
  useLayoutEffect(() => {
    setFailed(false);
    setLoaded(Boolean(image.current?.complete && image.current.naturalWidth > 0));
    setFallbackFailed(false);
  }, [src, alt, category, lat, lon]);

  useEffect(() => {
    setCafePhoto(null);
    if (src || category !== "cafe" || lat === undefined || lon === undefined) return;
    const controller = new AbortController();
    let requested = false;
    const load = () => {
      if (requested) return;
      requested = true;
      void fetchCafePhoto(alt, lat, lon, controller.signal).then((photo) => {
        if (!controller.signal.aborted) setCafePhoto(photo);
      });
    };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { observer?.disconnect(); load(); }
    });
    if (observer && container.current) observer.observe(container.current);
    else load();
    return () => { observer?.disconnect(); controller.abort(); };
  }, [src, alt, category, lat, lon]);

  const representative = category === "cafe" && ((!src && !cafePhoto) || failed);
  const fallback = representativeCafePhoto(seed);
  const credit = representative ? fallback : cafePhoto;
  const photoSrc = representative
    ? (fallbackFailed ? undefined : fallback.url)
    : (failed ? undefined : src || cafePhoto?.url);

  return (
    <span ref={container} className={`relative block overflow-hidden ${className}`}>
      {/* Held underneath until the photo paints, so the card never flashes
          empty and never shifts. */}
      {(!photoSrc || !loaded) && (
        <PlacePlaceholder category={category} seed={seed} className="absolute inset-0 size-full" />
      )}

      {photoSrc && <img
        ref={image}
        src={photoSrc}
        alt={representative ? "Representative cafe interior" : alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => { setLoaded(false); if (representative) setFallbackFailed(true); else setFailed(true); }}
        className={`size-full object-cover transition-opacity duration-[var(--motion-enter)] ease-[var(--ease-out)] ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />}

      {credit && photoSrc && (representative || (loaded && !failed)) && (
        <details className="absolute bottom-1 left-1.5 z-10 max-w-[calc(100%-4rem)] text-[10px] text-white">
          <summary className="cursor-pointer list-none rounded-full bg-[rgba(24,48,39,0.55)] px-2 py-1 leading-none backdrop-blur-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-white [&::-webkit-details-marker]:hidden">
            {representative ? "Representative image" : "Photo credits"}
          </summary>
          <span className="absolute bottom-full left-0 mb-1 flex w-52 flex-wrap gap-x-2 gap-y-1 rounded-lg bg-[rgba(24,48,39,0.95)] p-2 text-xs shadow-lg">
            <a href={credit.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label="View source on Wikimedia Commons" className="underline">Wikimedia Commons</a>
            <span>{credit.author}</span>
            <a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{credit.license}</a>
            <span>Image cropped to fit</span>
          </span>
        </details>
      )}

      {attribution && loaded && !failed && !cafePhoto && (
        /* Wikimedia images are mostly CC BY-SA: credit is a licence
           condition, not a courtesy. */
        <span className="absolute bottom-1 right-1.5 max-w-[85%] truncate rounded-full bg-[rgba(24,48,39,0.55)] px-2 py-0.5 text-[10px] text-[rgba(255,253,250,0.92)]">
          {attribution}
        </span>
      )}
    </span>
  );
}
