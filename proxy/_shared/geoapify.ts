/** Geoapify request building. Runs server-side only — the API key never
 *  leaves this process. */

const BASE = "https://api.geoapify.com";

export interface GeoapifyFeature {
  properties?: {
    name?: string;
    address_line1?: string;
    address_line2?: string;
    formatted?: string;
    lat?: number;
    lon?: number;
    categories?: string[];
    opening_hours?: string;
    website?: string;
    place_id?: string;
    distance?: number;
  };
}

export interface GeoapifyResponse {
  features?: GeoapifyFeature[];
}

function url(path: string, params: Record<string, string>, key: string): string {
  const u = new URL(path, BASE);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("apiKey", key);
  return u.toString();
}

async function call(target: string): Promise<GeoapifyResponse> {
  const res = await fetch(target);
  if (!res.ok) {
    // Never echo the URL — it carries the key.
    throw new Error(`Geoapify responded ${res.status}`);
  }
  return (await res.json()) as GeoapifyResponse;
}

export function geocodeUrl(
  text: string,
  key: string,
  near?: { lat: number; lon: number },
  limit = 1,
): string {
  const params: Record<string, string> = { text, limit: String(limit), format: "geojson" };
  if (near) {
    params["filter"] = `circle:${near.lon},${near.lat},60000`;
    params["bias"] = `proximity:${near.lon},${near.lat}`;
  }
  return url("/v1/geocode/search", params, key);
}

export function placesUrl(
  categories: string,
  centre: { lat: number; lon: number },
  radiusM: number,
  limit: number,
  key: string,
): string {
  return url(
    "/v2/places",
    {
      categories,
      filter: `circle:${centre.lon},${centre.lat},${radiusM}`,
      bias: `proximity:${centre.lon},${centre.lat}`,
      limit: String(limit),
    },
    key,
  );
}

export { call as callGeoapify };
