import { describe, it, expect, vi } from "vitest";
import { verifyRecommendations, recommendPlaces } from "../recommendation";
import { RecommendationResult, RECOMMENDATION_JSON_SCHEMA } from "../../types/recommendation";
import { makePseudonymiser } from "../pseudonymise";
import type { Place } from "../../types/place";
import type { RawPlace } from "../../places/normalize";

const CENTRE = { lat: 30.4599, lon: 78.0664 };
const PARTICIPANTS = ["Aman", "Kiran", "Vijay", "Diksha"];

const cafe: Place = {
  id: "landour-bakehouse@30.4590,78.0951",
  name: "Landour Bakehouse",
  lat: 30.459,
  lon: 78.0951,
  category: "cafe",
  source: "category",
};

function pseudo() {
  return makePseudonymiser(PARTICIPANTS);
}

function noResolve() {
  return async () => ({ places: [] as RawPlace[], rejected: [] });
}

describe("verifyRecommendations — ranked entries", () => {
  it("keeps a ranked place whose id was supplied", async () => {
    const r = await verifyRecommendations(
      {
        ranked: [
          { placeId: cafe.id, matchPercent: 88, reason: "Quiet, mountain views", bestFor: ["P2"], flags: [] },
        ],
        suggested: [],
      },
      { candidates: [cafe], centre: CENTRE },
      pseudo(),
      noResolve(),
    );

    expect(r.recommendations).toHaveLength(1);
    expect(r.recommendations[0]?.place.name).toBe("Landour Bakehouse");
    expect(r.unknownIds).toEqual([]);
  });

  it("drops a ranked id that was never supplied, and reports it", async () => {
    const r = await verifyRecommendations(
      {
        ranked: [
          { placeId: "invented@0,0", matchPercent: 99, reason: "Amazing", bestFor: [], flags: [] },
        ],
        suggested: [],
      },
      { candidates: [cafe], centre: CENTRE },
      pseudo(),
      noResolve(),
    );

    // The invented id is dropped and reported. The real candidate still
    // appears — unranked, but it exists and the group can vote for it.
    expect(r.unknownIds).toEqual(["invented@0,0"]);
    expect(r.recommendations.map((x) => x.place.id)).toEqual([cafe.id]);
    expect(r.recommendations.map((x) => x.place.id)).not.toContain("invented@0,0");
  });

  it("restores real names in bestFor, reasons and flags", async () => {
    const r = await verifyRecommendations(
      {
        ranked: [
          {
            placeId: cafe.id,
            matchPercent: 70,
            reason: "P2 wanted Landour cafés",
            bestFor: ["P2", "P4"],
            flags: [{ participant: "P2", constraint: "steep walk" }],
          },
        ],
        suggested: [],
      },
      { candidates: [cafe], centre: CENTRE },
      pseudo(),
      noResolve(),
    );

    const rec = r.recommendations[0];
    expect(rec?.bestFor).toEqual(["Kiran", "Diksha"]);
    expect(rec?.reason).toBe("Kiran wanted Landour cafés");
    expect(rec?.flags[0]?.participant).toBe("Kiran");
  });

  it("keeps a flagged place rather than dropping it, so the group can split up", async () => {
    const r = await verifyRecommendations(
      {
        ranked: [
          {
            placeId: cafe.id,
            matchPercent: 60,
            reason: "Steep approach",
            bestFor: ["P3"],
            flags: [{ participant: "P2", constraint: "no steep uphill walks" }],
          },
        ],
        suggested: [],
      },
      { candidates: [cafe], centre: CENTRE },
      pseudo(),
      noResolve(),
    );

    expect(r.recommendations).toHaveLength(1);
    expect(r.recommendations[0]?.flags).toHaveLength(1);
  });
});

describe("verifyRecommendations — suggested names", () => {
  it("accepts a suggestion the geocoder confirms, keeping its reason", async () => {
    const resolve = async () => ({
      places: [
        { query: "Kempty Falls", name: "Kempty waterfall", lat: 30.4904, lon: 78.0396 },
      ] as RawPlace[],
      rejected: [],
    });

    const r = await verifyRecommendations(
      { ranked: [], suggested: [{ name: "Kempty Falls", why: "P3 wanted a waterfall", kind: "place" as const }] },
      { candidates: [], centre: CENTRE },
      pseudo(),
      resolve,
    );

    expect(r.recommendations).toHaveLength(1);
    expect(r.recommendations[0]?.place.name).toBe("Kempty waterfall");
    expect(r.recommendations[0]?.place.source).toBe("proposed");
    // The reason must survive even though the resolved name differs.
    expect(r.recommendations[0]?.reason).toBe("Vijay wanted a waterfall");
  });

  it("drops a suggestion the geocoder cannot confirm", async () => {
    const resolve = async () => ({
      places: [] as RawPlace[],
      rejected: [{ name: "Invented Falls", reason: "no confident match" }],
    });

    const r = await verifyRecommendations(
      { ranked: [], suggested: [{ name: "Invented Falls", why: "Sounds lovely", kind: "place" as const }] },
      { candidates: [], centre: CENTRE },
      pseudo(),
      resolve,
    );

    expect(r.recommendations).toHaveLength(0);
    expect(r.rejectedSuggestions[0]?.name).toBe("Invented Falls");
  });

  it("drops every suggestion when the lookup itself fails, rather than trusting them", async () => {
    const resolve = async () => {
      throw new Error("network down");
    };

    const r = await verifyRecommendations(
      { ranked: [], suggested: [{ name: "Gun Hill", why: "Viewpoint", kind: "place" as const }] },
      { candidates: [], centre: CENTRE },
      pseudo(),
      resolve,
    );

    expect(r.recommendations).toHaveLength(0);
    expect(r.rejectedSuggestions[0]?.reason).toBe("lookup failed");
  });

  it("filters a confirmed suggestion that is still junk", async () => {
    const resolve = async () => ({
      places: [{ query: "Zila karagar", name: "Zila karagar", lat: 30.46, lon: 78.07 }] as RawPlace[],
      rejected: [],
    });

    const r = await verifyRecommendations(
      { ranked: [], suggested: [{ name: "Zila karagar", why: "Historic", kind: "place" as const }] },
      { candidates: [], centre: CENTRE },
      pseudo(),
      resolve,
    );

    expect(r.recommendations).toHaveLength(0);
  });

  it("does not re-suggest a place already in the candidate set", async () => {
    let called = false;
    const resolve = async () => {
      called = true;
      return { places: [] as RawPlace[], rejected: [] };
    };

    await verifyRecommendations(
      { ranked: [], suggested: [{ name: "Landour Bakehouse", why: "Nice", kind: "place" as const }] },
      { candidates: [cafe], centre: CENTRE },
      pseudo(),
      resolve,
    );

    expect(called).toBe(false);
  });
});

describe("recommendation schema", () => {
  it("has no price or opening-hours field anywhere", () => {
    const serialised = JSON.stringify(RECOMMENDATION_JSON_SCHEMA).toLowerCase();
    for (const forbidden of ["price", "cost", "fare", "fee", "hours", "opening", "duration", "distance"]) {
      expect(serialised).not.toContain(forbidden);
    }
  });

  it("rejects a response carrying an invented price field", () => {
    const parsed = RecommendationResult.safeParse({
      ranked: [
        { placeId: "a", matchPercent: 50, reason: "x", bestFor: [], flags: [], priceInr: 500 },
      ],
      suggested: [],
    });
    // Unknown keys are stripped rather than rejected, so assert the value
    // cannot survive into the typed result.
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(JSON.stringify(parsed.data)).not.toContain("priceInr");
    }
  });

  it("rejects a match percentage outside 0-100", () => {
    const parsed = RecommendationResult.safeParse({
      ranked: [{ placeId: "a", matchPercent: 150, reason: "x", bestFor: [], flags: [] }],
      suggested: [],
    });
    expect(parsed.success).toBe(false);
  });

  it("caps how many places can be suggested in one call", () => {
    const parsed = RecommendationResult.safeParse({
      ranked: [],
      suggested: Array.from({ length: 40 }, (_, i) => ({ name: `Place ${i}`, why: "x" })),
    });
    expect(parsed.success).toBe(false);
  });
});

describe("recommendPlaces request", () => {
  it("does not save an empty result as successful personalization", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ ok: true, result: { ranked: [], suggested: [] } })));
    const put = vi.fn();
    try {
      const outcome = await recommendPlaces({ destination: "Goa", centre: CENTRE, candidates: [], groupProfile: {}, participants: [], cache: { get: async () => null, put } });
      expect(outcome.ok).toBe(false);
      expect(put).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });
  it("masks participant names in the group profile sent to the model", async () => {
    let sent = "";
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      sent = init.body;
      return new Response(JSON.stringify({ ok: false, reason: "stub" }));
    });
    await recommendPlaces({
      destination: "Mussoorie",
      centre: { lat: 30.45, lon: 78.07 },
      candidates: [],
      groupProfile: { hardConstraints: [{ participant: "Kiran", value: "Kiran works Friday" }] },
      participants: ["Diksha", "Kiran"],
    });
    vi.unstubAllGlobals();
    expect(sent).not.toContain("Kiran");
    expect(sent).toContain("P2 works Friday");
  });
});

describe("suggestions keep their kind", () => {
  /** Everything suggested used to be filed as a "place", so the Things to do
   *  tab was always empty — a geocoded name rarely carries category tags of
   *  its own, so the model has to say. */
  it("files an activity under activities, not places", async () => {
    const resolve = async () => ({
      places: [{ query: "Zipline Mussoorie", name: "Zipline Mussoorie", lat: 30.45, lon: 78.06 }] as RawPlace[],
      rejected: [],
    });

    const r = await verifyRecommendations(
      { ranked: [], suggested: [{ name: "Zipline Mussoorie", why: "P3 wants adventure", kind: "activity" }] },
      { candidates: [], centre: CENTRE },
      pseudo(),
      resolve,
    );

    expect(r.recommendations[0]?.place.category).toBe("activity");
  });

  it("files a café under cafés", async () => {
    const resolve = async () => ({
      places: [{ query: "Landour Bakehouse", name: "Landour Bakehouse", lat: 30.459, lon: 78.095 }] as RawPlace[],
      rejected: [],
    });

    const r = await verifyRecommendations(
      { ranked: [], suggested: [{ name: "Landour Bakehouse", why: "Quiet", kind: "cafe" }] },
      { candidates: [], centre: CENTRE },
      pseudo(),
      resolve,
    );

    expect(r.recommendations[0]?.place.category).toBe("cafe");
  });

  it("defaults to place when the model omits the kind", () => {
    const parsed = RecommendationResult.safeParse({
      ranked: [],
      suggested: [{ name: "Somewhere", why: "Nice" }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.suggested[0]?.kind).toBe("place");
  });

  it("rejects a kind that is not one of the three", () => {
    const parsed = RecommendationResult.safeParse({
      ranked: [],
      suggested: [{ name: "Somewhere", why: "Nice", kind: "restaurant" }],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("candidates never silently disappear", () => {
  const second: Place = { ...cafe, id: "midway@30.4580,78.0700", name: "Midway Cafe" };
  const third: Place = { ...cafe, id: "snow-view@30.4571,78.0718", name: "Snow View" };

  /** A live run returned 9 ranked entries for 20 candidates and the other 11
   *  vanished from the screen. They are verified places; the model simply
   *  did not get to them. */
  it("keeps a verified candidate the model did not rank", async () => {
    const r = await verifyRecommendations(
      {
        ranked: [{ placeId: cafe.id, matchPercent: 80, reason: "Quiet", bestFor: [], flags: [] }],
        suggested: [],
      },
      { candidates: [cafe, second, third], centre: CENTRE },
      pseudo(),
      noResolve(),
    );

    expect(r.recommendations).toHaveLength(3);
    expect(r.recommendations.map((x) => x.place.name).sort()).toEqual([
      "Landour Bakehouse",
      "Midway Cafe",
      "Snow View",
    ]);
  });

  it("reports which ones went unranked, so it is visible not silent", async () => {
    const r = await verifyRecommendations(
      {
        ranked: [{ placeId: cafe.id, matchPercent: 80, reason: "Quiet", bestFor: [], flags: [] }],
        suggested: [],
      },
      { candidates: [cafe, second], centre: CENTRE },
      pseudo(),
      noResolve(),
    );

    expect(r.unranked).toEqual(["Midway Cafe"]);
  });

  it("gives an unranked place no score, so it sorts below the ranked ones", async () => {
    const r = await verifyRecommendations(
      { ranked: [], suggested: [] },
      { candidates: [cafe], centre: CENTRE },
      pseudo(),
      noResolve(),
    );

    expect(r.recommendations[0]?.matchPercent).toBe(0);
    expect(r.recommendations[0]?.reason).toBe("");
  });

  it("reports nothing unranked when the model covered everything", async () => {
    const r = await verifyRecommendations(
      {
        ranked: [{ placeId: cafe.id, matchPercent: 80, reason: "Quiet", bestFor: [], flags: [] }],
        suggested: [],
      },
      { candidates: [cafe], centre: CENTRE },
      pseudo(),
      noResolve(),
    );

    expect(r.unranked).toEqual([]);
  });

  it("does not duplicate a place that was ranked", async () => {
    const r = await verifyRecommendations(
      {
        ranked: [{ placeId: cafe.id, matchPercent: 80, reason: "Quiet", bestFor: [], flags: [] }],
        suggested: [],
      },
      { candidates: [cafe], centre: CENTRE },
      pseudo(),
      noResolve(),
    );

    expect(r.recommendations).toHaveLength(1);
  });
});


describe("duplicate recommendations", () => {
  it("shows a repeated model ranking only once", async () => {
    const entry = { placeId: cafe.id, matchPercent: 88, reason: "Quiet", bestFor: [], flags: [] };
    const result = await verifyRecommendations({ ranked: [entry, entry], suggested: [] }, { candidates: [cafe], centre: CENTRE }, pseudo(), noResolve());
    expect(result.recommendations).toHaveLength(1);
  });
  it("merges a suggestion resolving near an existing candidate", async () => {
    const result = await verifyRecommendations(
      { ranked: [], suggested: [{ name: "Landour Bakery", why: "Quiet", kind: "cafe" }] },
      { candidates: [cafe], centre: CENTRE }, pseudo(),
      async () => ({ places: [{ query: "Landour Bakery", name: cafe.name, lat: cafe.lat + 0.0001, lon: cafe.lon }], rejected: [] }),
    );
    expect(result.recommendations).toHaveLength(1);
  });
});


describe("unlocated places stay available to explore", () => {
  it("retains chat requests and AI suggestions with their origin and no invented coordinates", async () => {
    const result = await verifyRecommendations(
      { ranked: [], suggested: [{ name: "Patna Central Cafe", why: "P2 wants a quiet break", kind: "cafe" }] },
      { candidates: [cafe], centre: CENTRE, unresolvedPlaces: [{ name: "Golghar", reason: "no confident match" }] },
      pseudo(), async () => ({ places: [], rejected: [{ name: "Patna Central Cafe", reason: "no confident match" }] }),
    );
    expect(result.rejectedSuggestions).toEqual([
      { name: "Golghar", reason: "no confident match", source: "chat", category: "place" },
      { name: "Patna Central Cafe", reason: "no confident match", source: "proposed", category: "cafe", why: "Kiran wants a quiet break" },
    ]);
    for (const suggestion of result.rejectedSuggestions) {
      expect(suggestion).not.toHaveProperty("lat");
      expect(suggestion).not.toHaveProperty("lon");
    }
  });

  it("returns an explorable result even when no suggestion has map coordinates", async () => {
    vi.stubGlobal("fetch", async (url: string) => new Response(JSON.stringify(url === "/api/ai"
      ? { ok: true, result: { ranked: [], suggested: [{ name: "Golghar", why: "Architecture", kind: "place" }] } }
      : { ok: true, places: [], rejected: [{ name: "Golghar", reason: "no confident match" }] })));
    try {
      const result = await recommendPlaces({ destination: "Patna", centre: CENTRE, candidates: [], participants: [], groupProfile: {} });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.result.recommendations).toEqual([]);
        expect(result.result.rejectedSuggestions.map((s) => s.name)).toEqual(["Golghar"]);
      }
    } finally { vi.unstubAllGlobals(); }
  });
});


it("keeps an AI idea for review when its returned map record is filtered out", async () => {
  const result = await verifyRecommendations(
    { ranked: [], suggested: [{ name: "Golghar", why: "Architecture", kind: "place" }] },
    { candidates: [], centre: CENTRE }, pseudo(),
    async () => ({ places: [{ query: "Golghar", name: "Golghar", lat: 25.62, lon: 85.13 }], rejected: [] }),
  );
  expect(result.recommendations).toEqual([]);
  expect(result.rejectedSuggestions).toContainEqual({ name: "Golghar", reason: "map match needs review", category: "place", source: "proposed", why: "Architecture" });
});
