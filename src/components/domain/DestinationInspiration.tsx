import { useId } from "react";
import { Compass, Landmark, Trees } from "lucide-react";
import { Card, PlaceImage } from "../primitives";
import { useDestinationPhotos } from "../../places/useDestinationPhotos";
import { inspirationPlaces } from "../../places/inspiration";
import type { Trip } from "../../types/domain";

const TOPICS = [
  { title: "Wildlife & nature", Icon: Trees, category: "place" as const, prompt: "Would the group enjoy birdwatching, a wildlife visit, or a quiet nature walk?" },
  { title: "Adventure", Icon: Compass, category: "activity" as const, prompt: "How adventurous should we go: an easy outdoor outing or something more active?" },
  { title: "Famous sights", Icon: Landmark, category: "place" as const, prompt: "Which local landmarks would everyone love to see, and which can we skip?" },
];

export function DestinationInspiration({ trip }: { trip: Trip }) {
  const destination = trip.destination.name.trim();
  const places = inspirationPlaces(destination);
  const requestKey = destination;
  const headingId = useId();
  const photos = useDestinationPhotos(destination);

  return (
    <section aria-labelledby={headingId} className="mt-8">
      <p className="label-eyebrow">A little inspiration</p>
      <h2 id={headingId} className="mt-2 text-h2 font-semibold">Explore {destination}</h2>
      <p className="mt-2 max-w-[65ch] text-small text-muted-strong">
        Ideas to talk about with your group. Your final picks come later; check access and availability before planning a visit.
      </p>
      <div className="mt-5 grid gap-5 sm:grid-cols-3">
        {TOPICS.map(({ title, Icon, category, prompt }, index) => {
          const place = places?.[index];
          const photoName = place ?? destination;
          const photo = photos?.get(photoName.toLowerCase());
          return (
            <Card key={`${requestKey}:${title}`} elevation="flat">
              <PlaceImage src={photo?.url} alt={photoName} category={category} seed={photoName + title}
                attribution={photo?.attribution} eager className="aspect-[16/10] w-full" />
              <div className="p-5">
                <p className="flex items-center gap-2 text-small font-semibold text-accent">
                  <Icon aria-hidden="true" strokeWidth={1.75} className="size-4" />{title}
                </p>
                <h3 className="mt-2 text-h3 font-semibold">{place ?? `Around ${destination}`}</h3>
                {!place && photo && <p className="mt-1 text-micro text-muted-strong">Destination view</p>}
                <p className="mt-3 text-small text-muted-strong">{prompt}</p>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
