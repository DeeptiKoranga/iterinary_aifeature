import { describe, it, expect } from "vitest";
import { makePseudonymiser, encodeMessages } from "../pseudonymise";

const ROSTER = ["Aman", "Kiran", "Vijay", "Diksha"];

describe("pseudonymise", () => {
  it("maps each participant to a stable placeholder", () => {
    const p = makePseudonymiser(ROSTER);
    expect(p.encode("Aman")).toBe("P1");
    expect(p.encode("Diksha")).toBe("P4");
    expect(p.decode("P1")).toBe("Aman");
  });

  it("round-trips every name", () => {
    const p = makePseudonymiser(ROSTER);
    for (const name of ROSTER) expect(p.decode(p.encode(name))).toBe(name);
  });

  it("passes unknown names through unchanged", () => {
    const p = makePseudonymiser(ROSTER);
    expect(p.encode("Stranger")).toBe("Stranger");
    expect(p.decode("P99")).toBe("P99");
  });

  it("removes names from message text, not just the author field", () => {
    const p = makePseudonymiser(ROSTER);
    const encoded = encodeMessages(
      [{ author: "Aman", text: "Kiran has work on Friday, Vijay wants adventure" }],
      p,
      ROSTER,
    );
    expect(encoded[0]?.author).toBe("P1");
    expect(encoded[0]?.text).toBe("P2 has work on Friday, P3 wants adventure");
    for (const name of ROSTER) expect(encoded[0]?.text).not.toContain(name);
  });

  it("is case-insensitive when scrubbing text", () => {
    const p = makePseudonymiser(ROSTER);
    const encoded = encodeMessages([{ author: "Aman", text: "kiran and DIKSHA" }], p, ROSTER);
    expect(encoded[0]?.text).toBe("P2 and P4");
  });

  it("does not corrupt words that merely contain a name", () => {
    const p = makePseudonymiser(["Ana"]);
    const encoded = encodeMessages([{ author: "Ana", text: "Analysis of Ana" }], p, ["Ana"]);
    expect(encoded[0]?.text).toBe("Analysis of P1");
  });

  it("restores placeholders inside free text without touching lookalikes", () => {
    const p = makePseudonymiser(ROSTER);
    expect(p.decodeText("P1 and P2 agreed")).toBe("Aman and Kiran agreed");
    expect(p.decodeText("P99 is unknown")).toBe("P99 is unknown");
    expect(p.decodeText("SP1 is not a person")).toBe("SP1 is not a person");
  });

  it("replaces longer names first, so a surname is not half-scrubbed", () => {
    const roster = ["Ravi", "Ravi Kumar"];
    const p = makePseudonymiser(roster);
    const encoded = encodeMessages([{ author: "Ravi", text: "Ravi Kumar said" }], p, roster);
    expect(encoded[0]?.text).toBe("P2 said");
  });
});
