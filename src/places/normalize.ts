import { isSamePlace } from "../../proxy/_shared/placeName";
import type { Place, PlaceCategory, PlaceSource } from "../types/place";

export interface RawPlace {
  /** The name originally asked for, when this came from a batch resolve. */
  query?: string;
  name: string;
  lat: number;
  lon: number;
  address?: string;
  categories?: string[];
  openingHours?: string;
  website?: string;
  sourceId?: string;
}

/** Stable id from coordinates and name, so the same place from two sources
 *  collapses to one entry rather than appearing twice. */
export function placeId(name: string, lat: number, lon: number): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${slug}@${lat.toFixed(4)},${lon.toFixed(4)}`;
}

/**
 * OSM tagging in India puts statues, memorials and administrative buildings
 * under tourism categories. The M4 benchmark found a district jail returned as
 * an attraction. These patterns drop the worst of it — the filter is
 * deliberately conservative, since over-filtering loses real places.
 */
const JUNK_NAME =
  /\b(statue|memorial|martyr|jail|karagar|prison|police|inspectorate|municipal|corporation office|railway station|bus (stand|station)|depot|office of|sub ?division|tehsil|court|hospital|clinic|school|college|university|bank|atm|petrol|filling station)\b/i;

/** Words that make something a destination rather than a person or an office. */
const PLACE_NOUN =
  /\b(falls?|park|garden|temple|fort|beach|lake|road|market|bazaar|museum|sanctuary|bridge|tower|hill|point|view|church|basilica|palace|gate|ghat|cafe|caf\u00e9|bakehouse|house|peak|valley|trail|dam|zoo|stadium|gallery|mall|square|island|cave|spring|reserve|forest|estate|club|resort|bakery|restaurant|brewery|roasters)\b/i;

/** Statues are frequently tagged as attractions and named after the person
 *  rather than the monument — "Dr B.R Ambedhkar", "Jhansi rani Laxmi Bhai".
 *  An honorific with no place noun is a person, not somewhere to visit. */
const HONORIFIC =
  /^(dr|dr\.|shri|sri|smt|mahatma|netaji|pandit|rani|raja|maharaja|maharana|swami|sardar|guru|sant|lord|sir)\b/i;

/** Names that are clearly not places: single words like "Children", "Ghandi". */
function isPlausibleName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 3 || trimmed.length > 80) return false;
  if (!/[a-z]/i.test(trimmed)) return false;
  // A bare personal name with no place word is almost always a statue.
  if (/^[A-Z][a-z]+$/.test(trimmed) && trimmed.length < 9) return false;
  // An honorific without a place noun is a person, not a destination.
  if (HONORIFIC.test(trimmed) && !PLACE_NOUN.test(trimmed)) return false;
  return true;
}

export function isUsablePlace(raw: RawPlace): boolean {
  return isPlausibleName(raw.name) && !JUNK_NAME.test(raw.name);
}

/** Tags and explicit venue names take precedence over a search bucket or AI kind. */
export function categoryFor(name: string, tags: string[] = [], fallback: PlaceCategory = "place"): PlaceCategory {
  if (tags.some((t) => t === "catering" || t.startsWith("catering."))) return "cafe";
  if (/\b(caf[e\u00e9]|coffee|bakehouse|bakery|restaurant|roasters|brewery)\b/i.test(name)) return "cafe";
  if (/\b(ropeway|trek|trail|cruise|safari|zipline|rafting|tour|kayaking|parasailing)\b/i.test(name)) return "activity";
  if (tags.some((t) => /^(entertainment|sport|leisure)(\.|$)/.test(t))) return "activity";
  if (/\b(falls?|waterfall|fort|beach|temple|church|basilica|museum|palace|lake|viewpoint|garden)\b/i.test(name)) return "place";
  if (tags.some((t) => /^(tourism|natural|heritage|religion)(\.|$)/.test(t))) return "place";
  return fallback;
}

export function normalise(
  raw: RawPlace,
  category: PlaceCategory,
  source: PlaceSource,
): Place {
  return {
    id: placeId(raw.name, raw.lat, raw.lon),
    name: raw.name.trim(),
    lat: raw.lat,
    lon: raw.lon,
    category: categoryFor(raw.name, raw.categories, category),
    source,
    ...(raw.address ? { address: raw.address } : {}),
    ...(raw.openingHours ? { openingHours: raw.openingHours } : {}),
    ...(raw.website ? { website: raw.website } : {}),
    ...(raw.categories ? { rawCategories: raw.categories } : {}),
  };
}

/** Merges sources, keeping the highest-trust origin for any duplicate. */
const SOURCE_RANK: Record<PlaceSource, number> = { chat: 3, category: 2, proposed: 1 };

export function mergePlaces(...groups: Place[][]): Place[] {
  const byId = new Map<string, Place>();

  for (const group of groups) {
    for (const place of group) {
      const existing = [...byId.values()].find((p) => p.id === place.id || isSamePlace(p, place));
      if (!existing || SOURCE_RANK[place.source] > SOURCE_RANK[existing.source]) {
        if (existing) byId.delete(existing.id);
        byId.set(place.id, existing ? { ...place, ...pickRicher(existing, place) } : place);
      }
    }
  }

  return [...byId.values()];
}

/** Keeps whichever record carries more detail, regardless of which won on rank. */
function pickRicher(a: Place, b: Place): Partial<Place> {
  return {
    ...(a.openingHours && !b.openingHours ? { openingHours: a.openingHours } : {}),
    ...(a.website && !b.website ? { website: a.website } : {}),
    ...(a.address && !b.address ? { address: a.address } : {}),
  };
}
