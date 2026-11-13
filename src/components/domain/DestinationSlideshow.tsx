import { useEffect, useId, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { PlaceImage } from "../primitives";
import { useGalleryPhotos } from "./useGalleryPhotos";
import { inspirationPlaces } from "../../places/inspiration";
import { destinationRegion } from "./destinationRegions";
import type { Trip } from "../../types/domain";
import "./destination-slideshow.css";

const PHASES: Trip["phase"][] = ["invite", "brainstorm", "import", "preferences", "recommendations", "logistics", "itinerary", "complete"];

export function DestinationSlideshow({ trip, placeNames = [] }: { trip: Trip; placeNames?: readonly string[] }) {
  const destination = trip.destination.name.trim();
  const region = destinationRegion(destination);
  const headingId = useId();
  const seen = new Set<string>();
  const requested = [...placeNames, destination, ...(inspirationPlaces(destination) ?? []), ...(region?.places ?? [])]
    .map((name) => name.trim()).filter((name) => {
      const key = name.toLowerCase();
      if (!name || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const photos = useGalleryPhotos(requested);
  const available = requested.filter((name) => photos.has(name.toLowerCase()));
  const names = available.length ? available : [destination];
  const context = JSON.stringify([destination, trip.phase]);
  const [scene, setScene] = useState<{ key: string; name: string; previous?: string }>();
  const [paused, setPaused] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  const phaseOffset = PHASES.indexOf(trip.phase);
  const preferred = requested[phaseOffset % requested.length];
  const first = preferred && names.includes(preferred) ? preferred : names[phaseOffset % names.length]!;
  const name = scene?.key === context && names.includes(scene.name) ? scene.name : first;
  const active = names.indexOf(name);
  const previous = scene?.key === context ? scene.previous : undefined;
  const photo = photos?.get(name.toLowerCase());

  function showPhoto(next: number) {
    setScene({ key: context, name: names[next]!, previous: name });
  }

  useEffect(() => {
    if (paused || available.length < 2) return;
    const timer = window.setInterval(() => setScene({ key: context, name: names[(active + 1) % names.length]!, previous: name }), 7000);
    return () => window.clearInterval(timer);
  }, [paused, available.length, name, active, context]);

  return (
    <section aria-labelledby={headingId} className="destination-gallery mt-8">
      <p className="label-eyebrow">Travel inspiration</p>
      <h2 id={headingId} className="destination-gallery-heading mt-2 font-[family-name:var(--font-editorial)] text-h2">A glimpse of {destination}</h2>
      <div className="destination-gallery-frame mt-5">
        <div className="destination-gallery-scene">
          {previous && previous !== name && photos?.has(previous.toLowerCase()) && <PlaceImage src={photos.get(previous.toLowerCase())?.url} alt="" category="place" seed={previous} attribution={photos.get(previous.toLowerCase())?.attribution} eager className="absolute inset-0 size-full" />}
          <PlaceImage key={`${destination}:${name}:${photo?.url ?? "pending"}`} src={photo?.url} alt={name} category="place" seed={name}
            attribution={photo?.attribution} eager className="destination-gallery-expansion absolute inset-0 size-full" />
          <div aria-hidden="true" className="destination-gallery-shade" />
          <div key={`${destination}:${name}`} className="destination-gallery-caption">
            <p className="text-micro font-semibold uppercase tracking-[.16em]">Inspiration from {region?.name ?? destination}</p>
            <p className="mt-2 font-[family-name:var(--font-editorial)] text-[clamp(2rem,5vw,3.5rem)] leading-[1.05]">{name}</p>
          </div>
        </div>
        {available.length > 1 && (
          <div className="destination-gallery-thumbnails" aria-label="Choose a destination photo">
            {Array.from({ length: names.length - 1 }, (_, offset) => (active + offset + 1) % names.length).map((position) => {
              const thumbnailName = names[position]!;
              const thumbnail = photos?.get(thumbnailName.toLowerCase());
              return <button type="button" key={thumbnailName} aria-label={`Show ${thumbnailName} photo`} onClick={() => showPhoto(position)} className="destination-gallery-thumbnail">
                <PlaceImage src={thumbnail?.url} alt="" category="place" seed={thumbnailName} attribution={thumbnail?.attribution} className="absolute inset-0 size-full" />
                <span className="destination-gallery-thumbnail-label">{thumbnailName}</span>
              </button>;
            })}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-small text-muted-strong">{photo ? "A little scenery for the journey" : "Your destination preview will appear here when photos are available"}</p>
          </div>
          {available.length > 1 && (
            <div role="group" aria-label="Destination photo controls" className="flex items-center gap-2">
              <span className="mr-2 text-small tabular-nums text-muted-strong">{active + 1} / {names.length}</span>
              <button type="button" aria-label="Previous photo" onClick={() => showPhoto((active + names.length - 1) % names.length)} className="flex size-11 items-center justify-center rounded-full border border-line text-forest hover:bg-sage">
                <ChevronLeft aria-hidden="true" className="size-5" />
              </button>
              <button type="button" aria-label={paused ? "Play slideshow" : "Pause slideshow"} onClick={() => setPaused((value) => !value)} className="flex size-11 items-center justify-center rounded-full border border-line text-forest hover:bg-sage">
                {paused ? <Play aria-hidden="true" className="size-4" /> : <Pause aria-hidden="true" className="size-4" />}
              </button>
              <button type="button" aria-label="Next photo" onClick={() => showPhoto((active + 1) % names.length)} className="flex size-11 items-center justify-center rounded-full border border-line text-forest hover:bg-sage">
                <ChevronRight aria-hidden="true" className="size-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
