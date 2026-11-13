/** A candidate place, normalised from whatever source produced it. */
export interface Place {
  id: string;
  name: string;
  lat: number;
  lon: number;
  category: PlaceCategory;
  address?: string;
  openingHours?: string;
  website?: string;
  /** Where this candidate came from. Shown in the UI so a bad match is
   *  visible rather than silent, and used when deciding how much to trust it. */
  source: PlaceSource;
  /** Raw Geoapify categories, kept for later filtering. */
  rawCategories?: string[];
  /** A photograph of this place, when one exists. Most places have none —
   *  Geoapify supplies no imagery and Wikimedia covers landmarks only. */
  photoUrl?: string;
  /** Credit required by the photo's licence. */
  photoAttribution?: string;
}

export type PlaceCategory = "place" | "activity" | "cafe";

export type PlaceSource =
  /** Named by the group in their WhatsApp chat, then geocoded. Highest signal. */
  | "chat"
  /** Geoapify category search. Reliable for commercial POIs. */
  | "category"
  /** Proposed by the model, then verified by the geocoder. */
  | "proposed";

export interface RejectedName {
  name: string;
  reason: string;
}

export interface DiscoveryResult {
  places: Place[];
  rejected: RejectedName[];
}
