import { GAZETTEER, FALLBACK_IMAGE, type GazetteerEntry } from "./gazetteer";
import type { Destination } from "../types/domain";

/** Resolving free text to a place.
 *
 *  Milestone 4 adds a Geoapify-backed implementation of this interface behind
 *  the proxy. Until then `offlineGeocoder` answers from the bundled list, and
 *  anything it does not recognise is accepted with `source: "pending"` rather
 *  than rejected — open destination input is a product requirement, so an
 *  unknown name must not block trip creation.
 */
export interface Geocoder {
  resolve(query: string): Promise<GeocodeResult>;
}

export interface GeocodeResult {
  destination: Destination;
  imageUrl: string;
}

function fromEntry(entry: GazetteerEntry): GeocodeResult {
  return {
    destination: {
      name: entry.name,
      label: entry.label,
      lat: entry.lat,
      lon: entry.lon,
      source: "offline",
    },
    imageUrl: entry.imageUrl,
  };
}

function unresolved(query: string): GeocodeResult {
  return {
    destination: { name: query.trim(), source: "pending" },
    imageUrl: FALLBACK_IMAGE,
  };
}

export const offlineGeocoder: Geocoder = {
  async resolve(query: string): Promise<GeocodeResult> {
    const q = query.trim().toLowerCase();
    if (!q) return unresolved(query);

    const exact = GAZETTEER.find(
      (e) => e.name.toLowerCase() === q || e.label.toLowerCase() === q,
    );
    if (exact) return fromEntry(exact);

    const partial = GAZETTEER.find(
      (e) => e.name.toLowerCase().startsWith(q) || e.label.toLowerCase().includes(q),
    );
    if (partial) return fromEntry(partial);

    return unresolved(query);
  },
};
