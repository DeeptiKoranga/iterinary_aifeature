import { describe, it, expect } from "vitest";
import { normaliseTime, normaliseExtractionTimes } from "../normaliseTimes";

describe("normaliseTime", () => {
  it.each([
    ["10:00 AM", "10:00"],
    ["10:00 am", "10:00"],
    ["10 AM", "10:00"],
    ["3 PM", "15:00"],
    ["3:30 pm", "15:30"],
    ["12 AM", "00:00"],
    ["12 PM", "12:00"],
    ["12:30 AM", "00:30"],
    ["a.m. forms: 9 a.m.", "a.m. forms: 9 a.m."],
    ["9 a.m.", "09:00"],
    ["15:00", "15:00"],
    ["9:05", "09:05"],
  ])("turns %s into %s", (input, expected) => {
    expect(normaliseTime(input)).toBe(expected);
  });

  it("leaves a sentence alone, so it still fails validation", () => {
    const sentence = "Kiran works remotely on Friday from the morning";
    expect(normaliseTime(sentence)).toBe(sentence);
  });

  it("rejects impossible times rather than inventing one", () => {
    expect(normaliseTime("25:00")).toBe("25:00");
    expect(normaliseTime("10:75")).toBe("10:75");
  });

  it("passes non-strings straight through", () => {
    expect(normaliseTime(undefined)).toBeUndefined();
    expect(normaliseTime(42)).toBe(42);
  });
});

describe("normaliseExtractionTimes", () => {
  it("fixes times inside a full response", () => {
    const fixed = normaliseExtractionTimes({
      profiles: [
        {
          participant: "P2",
          items: [
            { category: "availability", structured: { dayOfWeek: "Friday", startTime: "10:00 AM", endTime: "3 PM" } },
          ],
        },
      ],
    }) as { profiles: { items: { structured: { startTime: string; endTime: string } }[] }[] };

    const s = fixed.profiles[0]!.items[0]!.structured;
    expect(s.startTime).toBe("10:00");
    expect(s.endTime).toBe("15:00");
  });

  it("leaves items without structured data untouched", () => {
    const input = { profiles: [{ participant: "P1", items: [{ category: "interest" }] }] };
    expect(normaliseExtractionTimes(input)).toEqual(input);
  });

  it("does not crash on a malformed response", () => {
    expect(normaliseExtractionTimes(null)).toBeNull();
    expect(normaliseExtractionTimes({ profiles: "nope" })).toEqual({ profiles: "nope" });
    expect(normaliseExtractionTimes({})).toEqual({});
  });
});

describe("recoverTimeRange — reading the range out of the quote", () => {
  it("reads the real sample chat's work block", async () => {
    const { recoverTimeRange } = await import("../normaliseTimes");
    expect(
      recoverTimeRange("Important: I have remote work on Friday 10 AM to 3 PM."),
    ).toEqual({ start: "10:00", end: "15:00" });
  });

  it.each([
    ["available 9am - 5pm", { start: "09:00", end: "17:00" }],
    ["busy 14:00–16:30", { start: "14:00", end: "16:30" }],
    ["calls from 11 to 1 PM", { start: "11:00", end: "13:00" }],
    ["working 10 until 4", { start: "10:00", end: "16:00" }],
  ])("reads %s", async (quote, expected) => {
    const { recoverTimeRange } = await import("../normaliseTimes");
    expect(recoverTimeRange(quote)).toEqual(expected);
  });

  it("returns null when there is no range to read", async () => {
    const { recoverTimeRange } = await import("../normaliseTimes");
    expect(recoverTimeRange("I work on Fridays")).toBeNull();
    expect(recoverTimeRange("")).toBeNull();
  });

  it("refuses a range that runs backwards", async () => {
    const { recoverTimeRange } = await import("../normaliseTimes");
    expect(recoverTimeRange("from 5 PM to 9 AM")).toBeNull();
  });
});

describe("completeAvailability", () => {
  it("fills a missing end from the evidence quote", async () => {
    const { completeAvailability } = await import("../normaliseTimes");
    const fixed = completeAvailability({
      profiles: [
        {
          participant: "P2",
          items: [
            {
              category: "availability",
              structured: { dayOfWeek: "Friday", startTime: "10:00" },
              evidence: { messageIndex: 7, quote: "remote work on Friday 10 AM to 3 PM" },
            },
          ],
        },
      ],
    }) as { profiles: { items: { structured: { startTime: string; endTime: string } }[] }[] };

    expect(fixed.profiles[0]!.items[0]!.structured).toEqual({
      dayOfWeek: "Friday",
      startTime: "10:00",
      endTime: "15:00",
    });
  });

  it("leaves a complete window alone", async () => {
    const { completeAvailability } = await import("../normaliseTimes");
    const input = {
      profiles: [
        {
          participant: "P2",
          items: [
            {
              category: "availability",
              structured: { startTime: "09:00", endTime: "17:00" },
              evidence: { quote: "busy 10 AM to 3 PM" },
            },
          ],
        },
      ],
    };
    expect(completeAvailability(input)).toEqual(input);
  });

  it("does not touch other categories", async () => {
    const { completeAvailability } = await import("../normaliseTimes");
    const input = {
      profiles: [
        { participant: "P1", items: [{ category: "interest", evidence: { quote: "9 to 5" } }] },
      ],
    };
    expect(completeAvailability(input)).toEqual(input);
  });
});
