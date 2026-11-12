import { describe, it, expect } from "vitest";
import { looksLikeSampleChat, SAMPLE_EXTRACTION } from "../fixtures/sampleExtraction";
import { validateExtraction } from "../extraction";
import { constraintsFor } from "../../optimizer/build";

describe("looksLikeSampleChat", () => {
  it("recognises the bundled sample, whatever order the names come in", () => {
    expect(looksLikeSampleChat(["Vijay", "Aman", "Diksha", "Kiran"])).toBe(true);
  });

  it("does not match a different group", () => {
    expect(looksLikeSampleChat(["Alice", "Bob", "Carol", "Dave"])).toBe(false);
  });

  it("does not match a subset or a superset", () => {
    expect(looksLikeSampleChat(["Aman", "Kiran"])).toBe(false);
    expect(looksLikeSampleChat(["Aman", "Diksha", "Kiran", "Vijay", "Sam"])).toBe(false);
  });
});

describe("the bundled fallback is a valid extraction", () => {
  it("passes the same validation a live response must pass", () => {
    const r = validateExtraction(SAMPLE_EXTRACTION, ["Aman", "Kiran", "Vijay", "Diksha"]);
    expect(r.ok).toBe(true);
  });

  it("carries both ends of the work block, so it is actually schedulable", () => {
    const kiran = SAMPLE_EXTRACTION.profiles.find((p) => p.participant === "Kiran");
    const work = kiran?.items.find((i) => i.category === "availability");
    expect(work?.structured?.startTime).toBe("10:00");
    expect(work?.structured?.endTime).toBe("15:00");
  });

  it("produces real constraints when fed to the optimizer", () => {
    const c = constraintsFor(SAMPLE_EXTRACTION, "Kiran");
    expect(c.some((x) => x.kind === "unavailable")).toBe(true);
    expect(c.some((x) => x.kind === "excludes")).toBe(true);
  });

  it("keeps Kiran's refusal personal, not a group ban", () => {
    const all = SAMPLE_EXTRACTION.profiles.flatMap((p) => p.items);
    expect(all.some((i) => i.scope === "group" && /adventur/i.test(i.value))).toBe(false);
  });

  it("records Vijay's adventure as a want, not a limit", () => {
    const vijay = SAMPLE_EXTRACTION.profiles.find((p) => p.participant === "Vijay");
    expect(vijay?.items.some((i) => i.strength === "must_do" && /adventure/i.test(i.value))).toBe(true);
  });

  it("cites a real message index on every item", () => {
    for (const p of SAMPLE_EXTRACTION.profiles) {
      for (const i of p.items) {
        expect(i.evidence.messageIndex).toBeGreaterThanOrEqual(0);
        expect(i.evidence.messageIndex).toBeLessThanOrEqual(27);
      }
    }
  });
});
