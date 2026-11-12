import { describe, it, expect } from "vitest";
import { dropNullKeys } from "../ai";

describe("dropNullKeys", () => {
  it("removes null keys at any depth, keeps everything else", () => {
    expect(
      dropNullKeys({
        groupSignals: { budgetPerPersonInr: null, statedMustDos: [] },
        profiles: [{ items: [{ structured: null, confidence: 0, value: "" }] }],
      }),
    ).toEqual({
      groupSignals: { statedMustDos: [] },
      profiles: [{ items: [{ confidence: 0, value: "" }] }],
    });
  });
});
