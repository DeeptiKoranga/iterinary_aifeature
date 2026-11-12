/** Offline destination list.
 *
 *  Milestone 2 has no API key, so destinations resolve against this bundled
 *  list. Milestone 4 adds Geoapify geocoding behind the same interface; this
 *  list then becomes the offline fallback rather than the primary source,
 *  which is also what keeps a live demo working when a quota runs out.
 */

export interface GazetteerEntry {
  name: string;
  label: string;
  lat: number;
  lon: number;
  /** Representative photo for trip cards until place discovery supplies one. */
  imageUrl: string;
}

const PHOTO = {
  hills:
    "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1600&q=70",
  coast:
    "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1600&q=70",
  city: "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1600&q=70",
  desert:
    "https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1600&q=70",
  backwater:
    "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1600&q=70",
} as const;

export const GAZETTEER: readonly GazetteerEntry[] = [
  { name: "Mussoorie", label: "Mussoorie, Uttarakhand", lat: 30.4599, lon: 78.0664, imageUrl: PHOTO.hills },
  { name: "Goa", label: "Goa, India", lat: 15.4909, lon: 73.8278, imageUrl: PHOTO.coast },
  { name: "Hyderabad", label: "Hyderabad, Telangana", lat: 17.385, lon: 78.4867, imageUrl: PHOTO.city },
  { name: "Jaipur", label: "Jaipur, Rajasthan", lat: 26.9124, lon: 75.7873, imageUrl: PHOTO.desert },
  { name: "Manali", label: "Manali, Himachal Pradesh", lat: 32.2432, lon: 77.1892, imageUrl: PHOTO.hills },
  { name: "Rishikesh", label: "Rishikesh, Uttarakhand", lat: 30.0869, lon: 78.2676, imageUrl: PHOTO.hills },
  { name: "Udaipur", label: "Udaipur, Rajasthan", lat: 24.5854, lon: 73.7125, imageUrl: PHOTO.desert },
  { name: "Kochi", label: "Kochi, Kerala", lat: 9.9312, lon: 76.2673, imageUrl: PHOTO.backwater },
  { name: "Munnar", label: "Munnar, Kerala", lat: 10.0889, lon: 77.0595, imageUrl: PHOTO.hills },
  { name: "Darjeeling", label: "Darjeeling, West Bengal", lat: 27.036, lon: 88.2627, imageUrl: PHOTO.hills },
  { name: "Shimla", label: "Shimla, Himachal Pradesh", lat: 31.1048, lon: 77.1734, imageUrl: PHOTO.hills },
  { name: "Puducherry", label: "Puducherry, India", lat: 11.9416, lon: 79.8083, imageUrl: PHOTO.coast },
  { name: "Bengaluru", label: "Bengaluru, Karnataka", lat: 12.9716, lon: 77.5946, imageUrl: PHOTO.city },
  { name: "Mumbai", label: "Mumbai, Maharashtra", lat: 19.076, lon: 72.8777, imageUrl: PHOTO.city },
  { name: "Delhi", label: "New Delhi, India", lat: 28.6139, lon: 77.209, imageUrl: PHOTO.city },
];

export const FALLBACK_IMAGE = PHOTO.hills;

/** Prefix and substring match, ranked so prefix matches come first. */
export function searchGazetteer(query: string, limit = 5): GazetteerEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const prefix: GazetteerEntry[] = [];
  const contains: GazetteerEntry[] = [];

  for (const entry of GAZETTEER) {
    const name = entry.name.toLowerCase();
    if (name.startsWith(q)) prefix.push(entry);
    else if (name.includes(q) || entry.label.toLowerCase().includes(q)) contains.push(entry);
  }

  return [...prefix, ...contains].slice(0, limit);
}
