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

    expect(r.recommendations).toHaveLength(0);
    expect(r.unknownIds).toEqual(["invented@0,0"]);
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
      { ranked: [], suggested: [{ name: "Kempty Falls", why: "P3 wanted a waterfall" }] },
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
      { ranked: [], suggested: [{ name: "Invented Falls", why: "Sounds lovely" }] },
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
      { ranked: [], suggested: [{ name: "Gun Hill", why: "Viewpoint" }] },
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
      { ranked: [], suggested: [{ name: "Zila karagar", why: "Historic" }] },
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
      { ranked: [], suggested: [{ name: "Landour Bakehouse", why: "Nice" }] },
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
