import { describe, it, expect } from "vitest";
import { aiCacheKey, hashInput } from "../cache";

describe("hashInput", () => {
  it("ignores key order", () => {
    expect(hashInput({ a: 1, b: 2 })).toBe(hashInput({ b: 2, a: 1 }));
  });

  it("ignores undefined fields", () => {
    expect(hashInput({ a: 1, b: undefined })).toBe(hashInput({ a: 1 }));
  });

  it("respects array order, which is meaningful", () => {
    expect(hashInput([1, 2])).not.toBe(hashInput([2, 1]));
  });

  it("changes when any value changes", () => {
    expect(hashInput({ a: 1 })).not.toBe(hashInput({ a: 2 }));
  });

  it("distinguishes nested shapes", () => {
    expect(hashInput({ a: { b: 1 } })).not.toBe(hashInput({ a: { b: 2 } }));
  });
});

describe("aiCacheKey", () => {
  it("changes when the prompt version changes, so old results are not reused", () => {
    const input = { destination: "Mussoorie" };
    expect(aiCacheKey("extraction.v1", input)).not.toBe(aiCacheKey("extraction.v2", input));
  });

  it("is stable for the same prompt and input", () => {
    const input = { destination: "Goa", participants: ["P1", "P2"] };
    expect(aiCacheKey("extraction.v1", input)).toBe(aiCacheKey("extraction.v1", input));
  });
});
