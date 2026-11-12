import { describe, it, expect } from "vitest";
import { haversineKm, roadKm } from "../haversine";
import { estimateMatrix, legBetween, fetchMatrix, type MatrixNode } from "../matrix";

const MUSSOORIE = { lat: 30.4599, lon: 78.0664 };
const KEMPTY = { lat: 30.4904, lon: 78.0396 };

describe("haversineKm", () => {
  it("measures a known short hop", () => {
    // Mussoorie to Kempty Falls is roughly 4 km as the crow flies.
    expect(haversineKm(MUSSOORIE, KEMPTY)).toBeGreaterThan(3);
    expect(haversineKm(MUSSOORIE, KEMPTY)).toBeLessThan(6);
  });

  it("is zero for the same point and symmetric", () => {
    expect(haversineKm(MUSSOORIE, MUSSOORIE)).toBe(0);
    expect(haversineKm(MUSSOORIE, KEMPTY)).toBeCloseTo(haversineKm(KEMPTY, MUSSOORIE));
  });

  it("adds a road factor on top of straight line", () => {
    expect(roadKm(MUSSOORIE, KEMPTY)).toBeGreaterThan(haversineKm(MUSSOORIE, KEMPTY));
  });
});

describe("estimateMatrix", () => {
  const nodes: MatrixNode[] = [
    { id: "a", ...MUSSOORIE },
    { id: "b", ...KEMPTY },
  ];

  it("is zero on the diagonal", () => {
    const m = estimateMatrix(nodes, "cab");
    expect(legBetween(m, "a", "a")).toEqual({ min: 0, km: 0, source: "estimated" });
  });

  it("never reports a zero-minute journey between different places", () => {
    const m = estimateMatrix(nodes, "cab");
    expect(legBetween(m, "a", "b").min).toBeGreaterThan(0);
  });

  it("marks estimates as estimates", () => {
    expect(legBetween(estimateMatrix(nodes, "cab"), "a", "b").source).toBe("estimated");
  });

  it("takes longer by public transport than by cab", () => {
    const cab = legBetween(estimateMatrix(nodes, "cab"), "a", "b").min;
    const bus = legBetween(estimateMatrix(nodes, "public"), "a", "b").min;
    expect(bus).toBeGreaterThanOrEqual(cab);
  });
});

describe("fetchMatrix", () => {
  const nodes: MatrixNode[] = [
    { id: "a", ...MUSSOORIE },
    { id: "b", ...KEMPTY },
  ];

  it("falls back to estimates when the network fails", async () => {
    const failing = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;

    const m = await fetchMatrix(nodes, "cab", failing);
    expect(legBetween(m, "a", "b").source).toBe("estimated");
    expect(legBetween(m, "a", "b").min).toBeGreaterThan(0);
  });

  it("uses the real matrix when one comes back", async () => {
    const ok = (async () =>
      new Response(
        JSON.stringify({
          ok: true,
          matrix: { a: { b: { min: 17, km: 6.2, source: "api" } } },
        }),
      )) as unknown as typeof fetch;

    const m = await fetchMatrix(nodes, "cab", ok);
    expect(legBetween(m, "a", "b")).toEqual({ min: 17, km: 6.2, source: "api" });
  });

  it("does not call the network for a single node", async () => {
    let called = false;
    const spy = (async () => {
      called = true;
      return new Response("{}");
    }) as unknown as typeof fetch;

    await fetchMatrix([{ id: "a", ...MUSSOORIE }], "cab", spy);
    expect(called).toBe(false);
  });
});
