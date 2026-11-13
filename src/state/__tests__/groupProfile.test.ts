import { describe, it, expect } from "vitest";
import {
  hardConstraints,
  mustDos,
  sharedInterests,
  differences,
  groupBudgetInr,
  itemKey,
  compactProfile,
} from "../groupProfile";
import type { ExtractionResult, PreferenceItem } from "../../types/extraction";

function item(p: Partial<PreferenceItem>): PreferenceItem {
  return {
    category: "interest",
    value: "something",
    strength: "soft",
    scope: "person",
    evidence: { messageIndex: 0, quote: "q" },
    confidence: 1,
    ...p,
  };
}

/** Built from the real sample chat's extraction, so these tests describe the
 *  actual demo rather than invented data. */
const SAMPLE: ExtractionResult = {
  profiles: [
    {
      participant: "Kiran",
      items: [
        item({ category: "availability", value: "Remote work on Friday", strength: "hard", structured: { dayOfWeek: "Friday", startTime: "10:00", endTime: "15:00" } }),
        item({ category: "avoidance", value: "Adventure activities like ziplining", strength: "hard" }),
        item({ category: "interest", value: "Nice cafés with mountain views" }),
        item({ category: "interest", value: "Landour", strength: "must_do" }),
      ],
    },
    {
      participant: "Vijay",
      items: [
        item({ category: "interest", value: "Adventure activities like trekking", strength: "must_do" }),
        item({ category: "interest", value: "Kempty Falls" }),
      ],
    },
    {
      participant: "Diksha",
      items: [
        item({ category: "dietary", value: "Vegetarian", strength: "hard" }),
        item({ category: "interest", value: "Chill cafés" }),
      ],
    },
    {
      participant: "Aman",
      items: [item({ category: "budget", value: "₹4,000 each", structured: { amountInr: 4000 } })],
    },
  ],
  groupSignals: { budgetPerPersonInr: 4000, statedMustDos: [] },
  conflicts: [],
  mentionedPlaces: ["Kempty Falls", "Landour"],
};

describe("hardConstraints", () => {
  it("collects every hard item with its owner", () => {
    const hard = hardConstraints(SAMPLE);
    expect(hard).toHaveLength(3);
    expect(hard.map((h) => h.participant).sort()).toEqual(["Diksha", "Kiran", "Kiran"]);
  });

  it("does not promote a must-do to a hard constraint", () => {
    expect(hardConstraints(SAMPLE).some((h) => h.value === "Landour")).toBe(false);
  });
});

describe("mustDos", () => {
  it("finds personal must-dos without mixing in hard constraints", () => {
    const musts = mustDos(SAMPLE);
    expect(musts).toHaveLength(2);
    expect(musts.every((m) => m.strength === "must_do")).toBe(true);
  });
});

describe("sharedInterests", () => {
  it("groups two people who want the same kind of thing", () => {
    const shared = sharedInterests(SAMPLE);
    const cafes = shared.find((s) => /caf/i.test(s.value));
    expect(cafes?.participants).toEqual(["Diksha", "Kiran"]);
  });

  it("does not report something only one person wants", () => {
    expect(sharedInterests(SAMPLE).some((s) => /kempty/i.test(s.value))).toBe(false);
  });
});

describe("differences", () => {
  it("spots that Kiran's refusal blocks what Vijay wants", () => {
    const diffs = differences(SAMPLE);
    const adventure = diffs.find((d) => /adventure/i.test(d.topic));
    expect(adventure?.blockedBy).toBe("Kiran");
    expect(adventure?.wantedBy).toEqual(["Vijay"]);
  });

  it("does not list the person who holds the constraint as wanting it", () => {
    for (const d of differences(SAMPLE)) expect(d.wantedBy).not.toContain(d.blockedBy);
  });
});

describe("groupBudgetInr", () => {
  it("prefers the agreed group budget", () => {
    expect(groupBudgetInr(SAMPLE)).toBe(4000);
  });

  it("falls back to the lowest stated amount when no group budget exists", () => {
    const noGroup: ExtractionResult = { ...SAMPLE, groupSignals: { statedMustDos: [] } };
    expect(groupBudgetInr(noGroup)).toBe(4000);
  });

  it("returns null when nobody mentioned money", () => {
    const empty: ExtractionResult = {
      profiles: [],
      groupSignals: { statedMustDos: [] },
      conflicts: [],
      mentionedPlaces: [],
    };
    expect(groupBudgetInr(empty)).toBeNull();
  });
});

describe("itemKey", () => {
  it("is stable and case-insensitive on the value", () => {
    const a = item({ value: "Chill Cafés" });
    const b = item({ value: "chill cafés" });
    expect(itemKey("Diksha", a)).toBe(itemKey("Diksha", b));
  });

  it("differs between people", () => {
    const i = item({ value: "Cafés" });
    expect(itemKey("Kiran", i)).not.toBe(itemKey("Diksha", i));
  });
});

describe("compactProfile", () => {
  it("does not reuse the extracted group budget after its preference is removed", () => {
    const profile = compactProfile(SAMPLE, ["Aman|budget|₹4,000 each"]) as { budgetPerPersonInr: number | null };
    expect(profile.budgetPerPersonInr).toBeNull();
  });
  it("excludes preferences removed during review from personalization", () => {
    const profile = compactProfile(SAMPLE, ["Kiran|avoidance|adventure activities like ziplining"]);
    expect(JSON.stringify(profile)).not.toContain("ziplining");
    expect(JSON.stringify(profile)).toContain("Remote work on Friday");
  });
  it("carries hard constraints and must-dos through to Task 2", () => {
    const p = compactProfile(SAMPLE) as Record<string, unknown[]>;
    expect(p["hardConstraints"]).toHaveLength(3);
    expect(p["mustDos"]).toHaveLength(2);
  });

  it("leaves out evidence quotes, which Task 2 does not need", () => {
    expect(JSON.stringify(compactProfile(SAMPLE))).not.toContain("quote");
  });
});

describe("duplicate items", () => {
  const withDupes: ExtractionResult = {
    ...SAMPLE,
    profiles: [
      {
        participant: "Diksha",
        items: [
          item({ value: "Shopping at Mall Road", strength: "must_do" }),
          item({ value: "Shopping at Mall Road", strength: "must_do" }),
          item({ value: "shopping at mall road", strength: "must_do" }),
        ],
      },
    ],
  };

  it("shows a repeated item once, however the model phrased it", () => {
    expect(mustDos(withDupes)).toHaveLength(1);
  });

  it("keeps the same item for two different people", () => {
    const twoPeople: ExtractionResult = {
      ...SAMPLE,
      profiles: [
        { participant: "Diksha", items: [item({ value: "Mall Road", strength: "must_do" })] },
        { participant: "Aman", items: [item({ value: "Mall Road", strength: "must_do" })] },
      ],
    };
    expect(mustDos(twoPeople)).toHaveLength(2);
  });
});
