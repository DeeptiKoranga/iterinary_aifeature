import { useEffect, useState } from "react";
import { fetchPhotos, type PlacePhoto } from "./photos";
import { inspirationPlaces } from "./inspiration";

const requests = new Map<string, Promise<Map<string, PlacePhoto>>>();

/** Shared by the discussion cards and waiting gallery, so changing screens reuses photos. */
export function useDestinationPhotos(destination: string): Map<string, PlacePhoto> | undefined {
  const requestKey = JSON.stringify([destination, ...(inspirationPlaces(destination) ?? [])]);
  const [result, setResult] = useState<{ key: string; photos: Map<string, PlacePhoto> }>();
  useEffect(() => {
    let active = true;
    let request = requests.get(requestKey);
    if (!request) {
      request = fetchPhotos(JSON.parse(requestKey) as string[]).catch(() => new Map<string, PlacePhoto>());
      requests.set(requestKey, request);
      void request.then((found) => { if (!found.size) requests.delete(requestKey); });
    }
    void request.then((photos) => { if (active) setResult({ key: requestKey, photos }); });
    return () => { active = false; };
  }, [requestKey]);
  return result?.key === requestKey ? result.photos : undefined;
}
