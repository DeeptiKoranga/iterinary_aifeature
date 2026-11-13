import { afterEach, describe, expect, it, vi } from "vitest";
import { discoverPlaces } from "../discover";
import { placesByCategory } from "../client";
import { route } from "../../../proxy/router";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("map service failures", () => {
  it("reports a missing key instead of rejecting every name as an unknown place", async () => {
    vi.stubEnv("GEOAPIFY_KEY", "");
    const response = await route(new Request("http://localhost/api/resolve", {
      method: "POST",
      body: JSON.stringify({ names: ["Fort Aguada"], lat: 15.49, lon: 73.82 }),
    }));
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ ok: false, reason: "GEOAPIFY_KEY is not configured" });
  });

  it("preserves the map service error for the user", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ ok: false, reason: "GEOAPIFY_KEY is not configured" }), { status: 502 }));
    await expect(placesByCategory("catering.cafe", { lat: 15.49, lon: 73.82 })).rejects.toThrow("GEOAPIFY_KEY is not configured");
  });

  it("fails discovery when every lookup fails rather than returning a successful empty list", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ ok: false, reason: "Geoapify responded 429" }), { status: 502 }));
    await expect(discoverPlaces({ lat: 15.49, lon: 73.82 }, [{ names: ["Fort Aguada"], source: "chat" }])).rejects.toThrow("Geoapify responded 429");
  });

  it("keeps genuine no-match results distinct from service failures", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ ok: true, places: [], rejected: [] })));
    expect(await discoverPlaces({ lat: 15.49, lon: 73.82 })).toEqual({ places: [], rejected: [] });
  });
});


it("keeps a requested name for review when its returned map record is filtered out", async () => {
  vi.stubGlobal("fetch", async (url: string) => new Response(JSON.stringify(url === "/api/resolve"
    ? { ok: true, places: [{ query: "Golghar", name: "Golghar", lat: 25.62, lon: 85.13 }], rejected: [] }
    : { ok: true, places: [] })));
  const result = await discoverPlaces({ lat: 25.6, lon: 85.1 }, [{ names: ["Golghar"], source: "chat" }]);
  expect(result.places).toEqual([]);
  expect(result.rejected).toContainEqual({ name: "Golghar", reason: "map match needs review" });
});
