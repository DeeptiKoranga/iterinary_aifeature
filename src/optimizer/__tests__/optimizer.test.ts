import { describe, it, expect } from "vitest";
import { buildItinerary } from "../index";
import { estimateMatrix, type MatrixNode } from "../../routing/matrix";
import type { CandidateActivity, OptimizerInput, OptimizerParticipant } from "../types";
import type { Place } from "../../types/place";

/**
 * The M7 gate.
 *
 * Every assertion here comes from the real sample chat. These are the
 * guarantees that justify a deterministic optimizer over a model: a hard
 * constraint must hold every time, not usually.
 */

function place(id: string, name: string, lat: number, lon: number): Place {
  return { id, name, lat, lon, category: "place", source: "chat" };
}

function activity(
  id: string,
  name: string,
  lat: number,
  lon: number,
  extra: Partial<CandidateActivity> = {},
): CandidateActivity {
  return {
    place: place(id, name, lat, lon),
    durationMin: 90,
    estCostInr: 300,
    tags: [],
    votesIn: ["Aman", "Kiran", "Vijay", "Diksha"],
    votesMaybe: [],
    mustDoBy: [],
    ...extra,
  };
}

const HOTEL = { lat: 30.4599, lon: 78.0664 };

const ACTIVITIES: CandidateActivity[] = [
  activity("kempty", "Kempty Falls", 30.4904, 78.0396),
  activity("mall", "Mall Road", 30.4575, 78.0712),
  activity("landour", "Landour Bakehouse", 30.459, 78.0951, { estCostInr: 400 }),
  activity("zipline", "Zipline Adventure Park", 30.4521, 78.0623, {
    tags: ["adventure", "zipline"],
    durationMin: 120,
    estCostInr: 1200,
    mustDoBy: ["Vijay"],
    votesIn: ["Vijay", "Aman"],
  }),
  activity("everest", "George Everest Peak", 30.4562, 78.0284),
];

const PARTICIPANTS: OptimizerParticipant[] = [
  { name: "Aman", hard: [], mustDoKeywords: [] },
  {
    name: "Kiran",
    hard: [
      {
        kind: "unavailable",
        dayOfWeek: "Friday",
        start: "10:00",
        end: "15:00",
        reason: "Remote work",
      },
      {
        kind: "excludes",
        keywords: ["adventure", "zipline"],
        reason: "No adventure activities",
      },
    ],
    mustDoKeywords: [],
  },
  { name: "Vijay", hard: [], mustDoKeywords: ["adventure"] },
  { name: "Diksha", hard: [], mustDoKeywords: [] },
];

function makeInput(over: Partial<OptimizerInput> = {}): OptimizerInput {
  const nodes: MatrixNode[] = [
    { id: "accommodation", ...HOTEL },
    ...ACTIVITIES.map((a) => ({ id: a.place.id, lat: a.place.lat, lon: a.place.lon })),
  ];

  return {
    // 10–13 July 2026: the 10th is a Friday, so Kiran's block is in range.
    logistics: {
      arrivalDate: "2026-07-10",
      arrivalTime: "08:00",
      departureDate: "2026-07-12",
      departureTime: "20:00",
      accommodation: { name: "Hotel", ...HOTEL },
      transport: "cab",
      budgetPerPersonInr: 4000,
    },
    fixedBookings: [],
    participants: PARTICIPANTS,
    activities: ACTIVITIES,
    matrix: estimateMatrix(nodes, "cab"),
    locked: [],
    seed: 42,
    ...over,
  };
}

function allItems(it: ReturnType<typeof buildItinerary>) {
  return it.days.flatMap((d) => d.items.map((i) => ({ ...i, date: d.date })));
}

function toMin(hhmm: string) {
  const [h, m] = hhmm.split(":");
  return Number(h) * 60 + Number(m);
}

describe("hard constraints are absolute", () => {
  const it0 = buildItinerary(makeInput());

  it("never schedules Kiran into her Friday work block", () => {
    const friday = "2026-07-10";
    const clashes = allItems(it0).filter(
      (i) =>
        i.date === friday &&
        i.kind === "activity" &&
        i.participants.includes("Kiran") &&
        toMin(i.start) < 15 * 60 &&
        10 * 60 < toMin(i.end),
    );
    expect(clashes).toEqual([]);
  });

  it("never puts Kiran on an adventure activity, on any day", () => {
    const bad = allItems(it0).filter(
      (i) => i.kind === "activity" && /zipline/i.test(i.title) && i.participants.includes("Kiran"),
    );
    expect(bad).toEqual([]);
  });

  it("still lets Vijay have his adventure activity", () => {
    const zip = allItems(it0).find((i) => i.kind === "activity" && /zipline/i.test(i.title));
    expect(zip).toBeDefined();
    expect(zip?.participants).toContain("Vijay");
  });

  it("shows the work block on the day so it is visible, not hidden", () => {
    const block = allItems(it0).find((i) => i.kind === "work" && i.participants.includes("Kiran"));
    expect(block?.start).toBe("10:00");
    expect(block?.end).toBe("15:00");
  });
});

describe("trip boundaries", () => {
  it("schedules nothing before arrival", () => {
    const late = buildItinerary(makeInput({
      logistics: { ...makeInput().logistics, arrivalTime: "14:00" },
    }));
    const firstDay = late.days[0];
    const activities = firstDay?.items.filter((i) => i.kind === "activity") ?? [];
    for (const a of activities) expect(toMin(a.start)).toBeGreaterThanOrEqual(15 * 60);
  });

  it("schedules nothing after departure", () => {
    const early = buildItinerary(makeInput({
      logistics: { ...makeInput().logistics, departureTime: "12:00" },
    }));
    const lastDay = early.days[early.days.length - 1];
    const activities = lastDay?.items.filter((i) => i.kind === "activity") ?? [];
    for (const a of activities) expect(toMin(a.end)).toBeLessThanOrEqual(12 * 60 - 90);
  });

  it("covers every day of the trip", () => {
    expect(buildItinerary(makeInput()).days.map((d) => d.date)).toEqual([
      "2026-07-10",
      "2026-07-11",
      "2026-07-12",
    ]);
  });
});

describe("fixed bookings", () => {
  const withBooking = buildItinerary(
    makeInput({
      fixedBookings: [
        {
          id: "rokeby",
          name: "Lunch at Rokeby Manor",
          date: "2026-07-11",
          startTime: "13:00",
          durationMin: 90,
          participants: ["Aman", "Kiran", "Vijay", "Diksha"],
        },
      ],
    }),
  );

  it("keeps the booking at exactly its stated time", () => {
    const booking = allItems(withBooking).find((i) => i.id === "rokeby");
    expect(booking?.start).toBe("13:00");
    expect(booking?.end).toBe("14:30");
    expect(booking?.date).toBe("2026-07-11");
  });

  it("marks it locked so nothing can move it", () => {
    expect(allItems(withBooking).find((i) => i.id === "rokeby")?.locked).toBe(true);
  });

  it("does not schedule an activity across it", () => {
    const clashes = allItems(withBooking).filter(
      (i) =>
        i.date === "2026-07-11" &&
        i.kind === "activity" &&
        toMin(i.start) < toMin("14:30") &&
        toMin("13:00") < toMin(i.end),
    );
    expect(clashes).toEqual([]);
  });
});

describe("determinism", () => {
  it("gives an identical itinerary for the same input and seed", () => {
    const a = buildItinerary(makeInput());
    const b = buildItinerary(makeInput());
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("records the seed it used, so a result can be reproduced", () => {
    expect(buildItinerary(makeInput({ seed: 7 })).seed).toBe(7);
  });
});

describe("locked activities", () => {
  it("keeps a locked activity in the plan", () => {
    const it1 = buildItinerary(makeInput({ locked: ["everest"] }));
    const scheduled = allItems(it1).filter((i) => i.kind === "activity").map((i) => i.id);
    expect(scheduled).toContain("everest");
  });

  it("marks it as locked in the output", () => {
    const it1 = buildItinerary(makeInput({ locked: ["everest"] }));
    expect(allItems(it1).find((i) => i.id === "everest")?.locked).toBe(true);
  });
});

describe("the plan it produces", () => {
  const it0 = buildItinerary(makeInput());

  it("explains why each activity sits where it does", () => {
    const activities = allItems(it0).filter((i) => i.kind === "activity");
    expect(activities.length).toBeGreaterThan(0);
    for (const a of activities) expect(a.why?.length).toBeGreaterThan(0);
  });

  it("puts a travel block before an activity away from the last stop", () => {
    const travel = allItems(it0).filter((i) => i.kind === "travel");
    expect(travel.length).toBeGreaterThan(0);
    for (const t of travel) expect(t.distanceKm).toBeGreaterThan(0);
  });

  it("reports what it could not fit rather than dropping it silently", () => {
    const tiny = buildItinerary(
      makeInput({ logistics: { ...makeInput().logistics, departureDate: "2026-07-10", departureTime: "11:00" } }),
    );
    expect(tiny.unscheduled.length).toBeGreaterThan(0);
    for (const u of tiny.unscheduled) expect(u.reason).toBeTruthy();
  });

  it("counts how many voted-for activities made it in", () => {
    expect(it0.summary.topVotedTotal).toBeGreaterThan(0);
    expect(it0.summary.topVotedCovered).toBeLessThanOrEqual(it0.summary.topVotedTotal);
  });
});

describe("spreading across the trip", () => {
  /** Seven activities over three days used to come out 4/3/0: each day was
   *  filled to capacity in turn, so the last day was left empty. */
  const manyActivities: CandidateActivity[] = [
    ...ACTIVITIES,
    activity("camels-back", "Camels Back Road", 30.4585, 78.0702),
    activity("gun-hill", "Gun Hill", 30.4568, 78.0689),
  ];

  const spread = buildItinerary(makeInput({ activities: manyActivities }));

  it("puts something on every day", () => {
    for (const day of spread.days) {
      const count = day.items.filter((i) => i.kind === "activity").length;
      expect(`day ${day.dayNumber}: ${count}`).not.toBe(`day ${day.dayNumber}: 0`);
    }
  });

  it("balances the days rather than front-loading", () => {
    const counts = spread.days.map((d) => d.items.filter((i) => i.kind === "activity").length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it("still never exceeds a sensible day", () => {
    for (const day of spread.days) {
      expect(day.items.filter((i) => i.kind === "activity").length).toBeLessThanOrEqual(4);
    }
  });

  it("leaves a short trip alone rather than padding it", () => {
    const oneDay = buildItinerary(
      makeInput({
        activities: ACTIVITIES.slice(0, 2),
        logistics: { ...makeInput().logistics, departureDate: "2026-07-10", departureTime: "20:00" },
      }),
    );
    expect(oneDay.days).toHaveLength(1);
    expect(oneDay.days[0]!.items.filter((i) => i.kind === "activity").length).toBeGreaterThan(0);
  });
});
