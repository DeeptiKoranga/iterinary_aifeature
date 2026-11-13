import { attendeesFor, unavailableWindows, type Unavailability } from "./constraints";
import { clusterActivities, orderStops } from "./cluster";
import { DEFAULT_WEIGHTS, makeRng, scoreActivity, voteStrength } from "./score";
import { datesBetween, toClock, toMinutes } from "./time";
import { legBetween } from "../routing/matrix";
import { TRANSPORT_RATE_INR_PER_KM } from "../types/logistics";
import type { CandidateActivity, OptimizerInput } from "./types";
import type { Itinerary, ItineraryDay, ScheduledItem } from "../types/itinerary";

/** More than this in a day stops being a holiday and starts being a march. */
const MAX_PER_DAY = 4;

const DAY_START = toMinutes("08:30");
const DAY_END = toMinutes("20:30");
const LUNCH_START = toMinutes("13:00");
const LUNCH_MIN = 60;
const BREAK_MIN = 15;

/**
 * Builds one itinerary.
 *
 * Four stages, in order, and the order is the design:
 *   1. remove anything that violates a hard constraint
 *   2. find the legal time slots that remain
 *   3. group what is left geographically and order each day's stops
 *   4. score the feasible options and take the best
 *
 * Nothing here calls a model. Scoring never sees an infeasible plan, so no
 * weight can trade away someone's work block or dietary limit.
 */
export function buildItinerary(input: OptimizerInput): Itinerary {
  const { logistics, participants, activities, matrix } = input;
  const rng = makeRng(input.seed);

  const dates = datesBetween(logistics.arrivalDate, logistics.departureDate);
  const windows = unavailableWindows(participants, dates);
  const unscheduled: Itinerary["unscheduled"] = [];

  const homeId = "accommodation";
  const arrival = toMinutes(logistics.arrivalTime);
  const departure = toMinutes(logistics.departureTime);

  // Stage 1 — drop anything nobody can do at all.
  const feasible = activities.filter((a) => {
    const anyone = participants.some((p) =>
      attendeesFor(participants, [], a, dates[0] ?? "", DAY_START, DAY_START + a.durationMin).includes(
        p.name,
      ),
    );
    if (!anyone) {
      unscheduled.push({
        placeId: a.place.id,
        name: a.place.name,
        reason: "Nobody in the group can do this one",
      });
    }
    return anyone;
  });

  // Stage 3 (early) — cluster, so each day stays in one area.
  const clusters = clusterActivities(feasible);
  const clusterForDay = assignClustersToDays(clusters, dates.length);

  const maxTravelMin = Math.max(
    1,
    ...feasible.map((a) => legBetween(matrix, homeId, a.place.id).min),
  );

  const placed = new Set<string>();
  const days: ItineraryDay[] = [];

  dates.forEach((date, index) => {
    const isFirst = index === 0;
    const isLast = index === dates.length - 1;
    const dayStart = isFirst ? Math.max(DAY_START, arrival + 60) : DAY_START;
    const dayEnd = isLast ? Math.min(DAY_END, departure - 90) : DAY_END;

    const pool = (clusterForDay[index] ?? [])
      .filter((a) => !placed.has(a.place.id))
      .concat(
        // Later days may pull from anything still unplaced.
        feasible.filter(
          (a) => !placed.has(a.place.id) && !(clusterForDay[index] ?? []).includes(a),
        ),
      );

    /** Spread what is left over the days that remain, rather than filling
     *  each day to capacity in turn. Seven activities over three days is
     *  3/2/2, not 4/3/0 — a trip whose last day is empty is not optimised,
     *  it is merely feasible. */
    const unplaced = feasible.filter((a) => !placed.has(a.place.id)).length;
    const daysLeft = dates.length - index;
    const target = Math.max(1, Math.min(MAX_PER_DAY, Math.ceil(unplaced / Math.max(1, daysLeft))));

    const day = buildDay({
      date,
      dayNumber: index + 1,
      dayStart,
      dayEnd,
      pool,
      input,
      windows,
      homeId,
      maxTravelMin,
      rng,
      placed,
      target,
    });

    days.push(day);
  });

  for (const a of feasible) {
    if (!placed.has(a.place.id)) {
      unscheduled.push({
        placeId: a.place.id,
        name: a.place.name,
        reason: "No time left that worked for the group",
      });
    }
  }

  return {
    days,
    summary: summarise(days, input, feasible, clusters.length),
    unscheduled,
    seed: input.seed,
  };

  function assignClustersToDays(
    list: ReturnType<typeof clusterActivities>,
    dayCount: number,
  ): CandidateActivity[][] {
    const buckets: CandidateActivity[][] = Array.from({ length: Math.max(1, dayCount) }, () => []);
    const ranked = [...list].sort((a, b) => b.activities.length - a.activities.length);
    ranked.forEach((cluster, i) => {
      const bucket = buckets[i % buckets.length];
      if (bucket) bucket.push(...cluster.activities);
    });
    return buckets;
  }
}

interface DayArgs {
  date: string;
  dayNumber: number;
  dayStart: number;
  dayEnd: number;
  pool: CandidateActivity[];
  input: OptimizerInput;
  windows: Unavailability[];
  homeId: string;
  maxTravelMin: number;
  rng: () => number;
  placed: Set<string>;
  /** How many activities this day should aim for. */
  target: number;
}

/** Stage 2 — fit the day. Fixed bookings are placed first and never moved. */
function buildDay(args: DayArgs): ItineraryDay {
  const { date, dayNumber, dayStart, dayEnd, pool, input, windows, homeId, maxTravelMin, placed, target } =
    args;
  const { participants, matrix, logistics, fixedBookings, locked } = input;

  const items: ScheduledItem[] = [];
  let cursor = dayStart;
  let at = homeId;
  let distanceKm = 0;
  let travelMin = 0;

  const bookingsToday = fixedBookings
    .filter((b) => b.date === date)
    .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));

  const chosen: CandidateActivity[] = [];
  const budget = logistics.budgetPerPersonInr;

  /** Greedy by score, then re-ordered geographically. Candidates are
   *  evaluated against the time actually left, so a long activity late in the
   *  day loses to a short one that fits. */
  const sorted = [...pool].sort((a, b) => {
    const sa = scoreActivity(
      a,
      participants.map((p) => p.name),
      {
        participantCount: participants.length,
        budgetPerPersonInr: budget,
        travelMin: legBetween(matrix, homeId, a.place.id).min,
        maxTravelMin,
      },
      DEFAULT_WEIGHTS,
    );
    const sb = scoreActivity(
      b,
      participants.map((p) => p.name),
      {
        participantCount: participants.length,
        budgetPerPersonInr: budget,
        travelMin: legBetween(matrix, homeId, b.place.id).min,
        maxTravelMin,
      },
      DEFAULT_WEIGHTS,
    );
    if (sb !== sa) return sb - sa;
    return a.place.id < b.place.id ? -1 : 1;
  });

  // Locked items first, so re-optimization cannot drop them.
  const lockedFirst = [
    ...sorted.filter((a) => locked.includes(a.place.id)),
    ...sorted.filter((a) => !locked.includes(a.place.id)),
  ];

  let budgetUsed = 0;
  for (const activity of lockedFirst) {
    if (placed.has(activity.place.id)) continue;
    if (chosen.length >= target) break;

    const isLocked = locked.includes(activity.place.id);
    if (!isLocked && budgetUsed + activity.estCostInr > budget * 1.15) continue;

    chosen.push(activity);
    budgetUsed += activity.estCostInr;
  }

  const order = orderStops(
    homeId,
    chosen.map((a) => a.place.id),
    matrix,
  );
  const byId = new Map(chosen.map((a) => [a.place.id, a]));

  let lunchPlaced = false;

  for (const id of order) {
    const activity = byId.get(id);
    if (!activity) continue;

    const leg = legBetween(matrix, at, id);

    // Lunch, if we are about to run past it.
    if (!lunchPlaced && cursor + leg.min >= LUNCH_START) {
      const lunchEnd = Math.min(dayEnd, cursor + LUNCH_MIN);
      if (lunchEnd > cursor) {
        items.push({
          id: `${date}-lunch`,
          kind: "meal",
          start: toClock(cursor),
          end: toClock(lunchEnd),
          title: "Lunch",
          participants: participants.map((p) => p.name),
          why: ["Kept clear so the day has a proper break"],
        });
        cursor = lunchEnd;
      }
      lunchPlaced = true;
    }

    // Any fixed booking starting before this activity is placed first and
    // treated as immovable.
    for (const booking of bookingsToday) {
      const bStart = toMinutes(booking.startTime);
      if (bStart < cursor || items.some((i) => i.id === booking.id)) continue;
      if (bStart > cursor + leg.min + activity.durationMin) continue;

      items.push({
        id: booking.id,
        kind: "booking",
        start: booking.startTime,
        end: toClock(bStart + booking.durationMin),
        title: booking.name,
        participants: booking.participants,
        locked: true,
        why: ["A booking that is already made, so everything else works around it"],
      });
      cursor = bStart + booking.durationMin;
      at = homeId;
    }

    const travelStart = cursor;
    const arriveAt = travelStart + leg.min;
    const finishAt = arriveAt + activity.durationMin;
    if (finishAt > dayEnd) continue;

    const attendees = attendeesFor(
      participants,
      windows,
      activity,
      date,
      arriveAt,
      finishAt,
    );
    if (attendees.length === 0) continue;

    if (leg.min > 0) {
      items.push({
        id: `${date}-travel-${id}`,
        kind: "travel",
        start: toClock(travelStart),
        end: toClock(arriveAt),
        title: `To ${activity.place.name}`,
        participants: attendees,
        distanceKm: leg.km,
        estCostInr: Math.round(
          (leg.km * TRANSPORT_RATE_INR_PER_KM[logistics.transport]) /
            Math.max(1, attendees.length),
        ),
        why: [
          leg.source === "api"
            ? "Travel time from live route data"
            : "Travel time estimated from distance",
        ],
      });
      distanceKm += leg.km;
      travelMin += leg.min;
    }

    items.push({
      id: activity.place.id,
      kind: "activity",
      start: toClock(arriveAt),
      end: toClock(finishAt),
      title: activity.place.name,
      place: activity.place,
      participants: attendees,
      estCostInr: activity.estCostInr,
      locked: locked.includes(activity.place.id),
      why: explain(activity, attendees, participants.length, windows, date, arriveAt, finishAt),
    });

    placed.add(activity.place.id);
    cursor = finishAt + BREAK_MIN;
    at = id;
  }

  // Anything booked today that nothing scheduled around still belongs on the day.
  for (const booking of bookingsToday) {
    if (items.some((i) => i.id === booking.id)) continue;
    const bStart = toMinutes(booking.startTime);
    items.push({
      id: booking.id,
      kind: "booking",
      start: booking.startTime,
      end: toClock(bStart + booking.durationMin),
      title: booking.name,
      participants: booking.participants,
      locked: true,
      why: ["A booking that is already made, so everything else works around it"],
    });
  }

  // Work blocks appear on the day so the Everyone view can show them.
  for (const w of windows.filter((x) => x.date === date)) {
    items.push({
      id: `${date}-block-${w.participant}`,
      kind: "work",
      start: toClock(w.start),
      end: toClock(w.end),
      title: w.reason,
      participants: [w.participant],
      why: ["Blocked out, so nothing is scheduled over it"],
    });
  }

  items.sort((a, b) => toMinutes(a.start) - toMinutes(b.start));

  return {
    date,
    dayNumber,
    items,
    distanceKm: Math.round(distanceKm * 10) / 10,
    travelMin,
  };
}

function explain(
  activity: CandidateActivity,
  attendees: string[],
  groupSize: number,
  windows: Unavailability[],
  date: string,
  start: number,
  end: number,
): string[] {
  const why: string[] = [];

  if (activity.votesIn.length > 0) {
    why.push(
      `${activity.votesIn.length} of ${groupSize} voted for this`,
    );
  }
  if (activity.mustDoBy.length > 0) {
    why.push(`A must-do for ${activity.mustDoBy.join(" and ")}`);
  }
  if (attendees.length < groupSize) {
    const away = windows
      .filter((w) => w.date === date && w.start < end && start < w.end)
      .map((w) => w.participant);
    why.push(
      away.length > 0
        ? `Timed while ${[...new Set(away)].join(" and ")} is busy anyway`
        : `Only some of the group — the others sit this one out`,
    );
  }
  if (why.length === 0) why.push("Fits the time and the route");

  return why;
}

function summarise(
  days: ItineraryDay[],
  input: OptimizerInput,
  feasible: CandidateActivity[],
  clusters: number,
): Itinerary["summary"] {
  const travelMin = days.reduce((n, d) => n + d.travelMin, 0);
  const distanceKm = Math.round(days.reduce((n, d) => n + d.distanceKm, 0) * 10) / 10;

  const costPerPersonInr = Math.round(
    days.reduce(
      (n, d) => n + d.items.reduce((m, i) => m + (i.estCostInr ?? 0), 0),
      0,
    ),
  );

  const scheduled = new Set(
    days.flatMap((d) => d.items.filter((i) => i.kind === "activity").map((i) => i.id)),
  );
  const topVoted = feasible.filter(
    (a) => voteStrength(a, input.participants.length) > 0,
  );

  /** What a naive plan would have cost: every stop reached from the hotel and
   *  returned to, with no clustering. The difference is what ordering saved. */
  const naiveMin = [...scheduled].reduce((n, id) => {
    const leg = input.matrix["accommodation"]?.[id];
    return n + (leg ? leg.min * 2 : 0);
  }, 0);

  return {
    costPerPersonInr,
    travelMin,
    travelSavedMin: Math.max(0, naiveMin - travelMin),
    distanceKm,
    clusters,
    topVotedCovered: topVoted.filter((a) => scheduled.has(a.place.id)).length,
    topVotedTotal: topVoted.length,
  };
}

export { DAY_START, DAY_END, MAX_PER_DAY };
