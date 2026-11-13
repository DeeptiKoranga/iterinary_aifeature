import type { RawPlace } from "./normalize";

/** Calls the proxy. The browser has no API key and never builds a Geoapify
 *  URL — every request goes through /api. */

const API = "/api";

interface GeocodeResponse {
  ok: boolean;
  place?: RawPlace;
  reason?: string;
}

interface PlacesResponse {
  ok: boolean;
  places?: RawPlace[];
  reason?: string;
}

interface ResolveResponse {
  ok: boolean;
  places?: RawPlace[];
  rejected?: { name: string; reason: string }[];
  reason?: string;
}

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init);
  if (!res.ok && res.status !== 400 && res.status !== 404) {
    const body = await res.json().catch(() => null) as { reason?: unknown } | null;
    throw new Error(typeof body?.reason === "string" ? body.reason : `Proxy responded ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function geocode(text: string): Promise<RawPlace | null> {
  const body = await getJson<GeocodeResponse>(`/geocode?text=${encodeURIComponent(text)}`);
  return body.ok && body.place ? body.place : null;
}

export async function placesByCategory(
  categories: string,
  centre: { lat: number; lon: number },
  radiusM = 12000,
  limit = 20,
): Promise<RawPlace[]> {
  const params = new URLSearchParams({
    categories,
    lat: String(centre.lat),
    lon: String(centre.lon),
    radius: String(radiusM),
    limit: String(limit),
  });
  const body = await getJson<PlacesResponse>(`/places?${params.toString()}`);
  return body.places ?? [];
}

export async function resolveNames(
  names: string[],
  centre: { lat: number; lon: number },
): Promise<{ places: RawPlace[]; rejected: { name: string; reason: string }[] }> {
  const body = await getJson<ResolveResponse>("/resolve", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ names, lat: centre.lat, lon: centre.lon }),
  });
  return { places: body.places ?? [], rejected: body.rejected ?? [] };
}
