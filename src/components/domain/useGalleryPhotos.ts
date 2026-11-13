import { useEffect, useState } from "react";
import { fetchPhotos, type PlacePhoto } from "../../places/photos";

const saved = new Map<string, PlacePhoto>();
const pending = new Map<string, Promise<void>>();
let queue = Promise.resolve();

/** Share successful and in-flight lookups across gallery screens in this session. */
export function useGalleryPhotos(names: string[]): Map<string, PlacePhoto> {
  const key = JSON.stringify(names);
  const [result, setResult] = useState<{ key: string; photos: Map<string, PlacePhoto> }>();
  const snapshot = () => new Map(names.flatMap((name) => {
    const photo = saved.get(name.toLowerCase());
    return photo ? [[name.toLowerCase(), photo] as const] : [];
  }));

  useEffect(() => {
    let active = true;
    const missing = names.filter((name) => !saved.has(name.toLowerCase()) && !pending.has(name.toLowerCase()));
    // The existing photo endpoint accepts at most twelve names per request.
    for (let start = 0; start < missing.length; start += 12) {
      const batch = missing.slice(start, start + 12);
      const request = queue.then(() => fetchPhotos(batch)).catch(() => new Map<string, PlacePhoto>()).then((photos) => {
        for (const name of batch) {
          const photo = photos.get(name.toLowerCase());
          if (photo) saved.set(name.toLowerCase(), photo);
          pending.delete(name.toLowerCase());
        }
      });
      queue = request.catch(() => {});
      for (const name of batch) pending.set(name.toLowerCase(), request);
    }
    const publish = () => { if (active) setResult({ key, photos: snapshot() }); };
    publish();
    for (const request of new Set(names.map((name) => pending.get(name.toLowerCase())).filter((request) => request !== undefined))) {
      void request.then(publish);
    }
    return () => { active = false; };
  }, [key]);

  return result?.key === key ? result.photos : snapshot();
}
