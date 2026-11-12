import { describe, it, expect } from "vitest";
import { constraintsFor } from "../build";
import type { ExtractionResult, PreferenceItem } from "../../types/extraction";

function item(p: Partial<PreferenceItem>): PreferenceItem {
  return {
    category: "interest",
    value: "x",
    strength: "soft",
    scope: "person",
    evidence: { messageIndex: 0, quote: "q" },
    confidence: 1,
    ...p,
  };
}

function extraction(items: PreferenceItem[]): ExtractionResult {
  return {
    profiles: [{ participant: "Kiran", items }],
    groupSignals: { statedMustDos: [] },
    conflicts: [],
    mentionedPlaces: [],
  };
}

describe("constraintsFor", () => {
  it("turns a hard work block into an unavailable window", () => {
    const c = constraintsFor(
      extraction([
        item({
          category: "availability",
          strength: "hard",
          value: "Remote work on Friday",
          structured: { dayOfWeek: "Friday", startTime: "10:00", endTime: "15:00" },
        }),
      ]),
      "Kiran",
    );
    expect(c).toEqual([
      { kind: "unavailable", dayOfWeek: "Friday", start: "10:00", end: "15:00", reason: "Remote work on Friday" },
    ]);
  });

  it("ignores a work block missing one end, rather than half-protecting it", () => {
    const c = constraintsFor(
      extraction([
        item({
          category: "availability",
          strength: "hard",
          value: "Remote work on Friday",
          structured: { dayOfWeek: "Friday", startTime: "10:00" },
        }),
      ]),
      "Kiran",
    );
    expect(c).toEqual([]);
  });

  it("turns a hard avoidance into exclusion keywords", () => {
    const c = constraintsFor(
      extraction([
        item({ category: "avoidance", strength: "hard", value: "No adventure activities like ziplining" }),
      ]),
      "Kiran",
    );
    expect(c[0]?.kind).toBe("excludes");
    if (c[0]?.kind === "excludes") {
      expect(c[0].keywords).toContain("adventure");
      expect(c[0].keywords).toContain("ziplining");
      // Filler words must not become exclusions, or everything matches.
      expect(c[0].keywords).not.toContain("like");
      expect(c[0].keywords).not.toContain("activities");
    }
  });

  it("does not turn a soft preference into a constraint", () => {
    const c = constraintsFor(
      extraction([
        item({ category: "avoidance", strength: "soft", value: "Avoid long cab rides" }),
      ]),
      "Kiran",
    );
    expect(c).toEqual([]);
  });

  it("only returns constraints belonging to the person asked about", () => {
    const e: ExtractionResult = {
      profiles: [
        {
          participant: "Kiran",
          items: [item({ category: "avoidance", strength: "hard", value: "No ziplining" })],
        },
        { participant: "Vijay", items: [] },
      ],
      groupSignals: { statedMustDos: [] },
      conflicts: [],
      mentionedPlaces: [],
    };
    expect(constraintsFor(e, "Vijay")).toEqual([]);
    expect(constraintsFor(e, "Kiran")).toHaveLength(1);
  });
});
