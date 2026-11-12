import { dayOfWeek, overlaps, toMinutes } from "./time";
import type { CandidateActivity, OptimizerParticipant } from "./types";

/** Stage 1 — feasibility.
 *
 *  Nothing here is weighed against anything. An activity either can be done
 *  by a person at a time, or it cannot. Scoring only ever ranks plans that
 *  already passed through here, which is what makes a hard constraint hard
 *  rather than merely important.
 */

export interface Unavailability {
  participant: string;
  date: string;
  start: number;
  end: number;
  reason: string;
}

/** Turns per-person constraints into concrete blocked windows on real dates. */
export function unavailableWindows(
  participants: OptimizerParticipant[],
  dates: string[],
): Unavailability[] {
  const out: Unavailability[] = [];

  for (const p of participants) {
    for (const c of p.hard) {
      if (c.kind !== "unavailable") continue;
      const start = toMinutes(c.start);
      const end = toMinutes(c.end);
      if (Number.isNaN(start) || Number.isNaN(end) || end <= start) continue;

      for (const date of dates) {
        if (dayOfWeek(date).toLowerCase() !== c.dayOfWeek.trim().toLowerCase()) continue;
        out.push({ participant: p.name, date, start, end, reason: c.reason });
      }
    }
  }

  return out;
}

/** Whether a person's own exclusions rule an activity out entirely. */
export function excludedFor(
  participant: OptimizerParticipant,
  activity: CandidateActivity,
): string | null {
  const haystack = [activity.place.name.toLowerCase(), ...activity.tags].join(" ");

  for (const c of participant.hard) {
    if (c.kind !== "excludes") continue;
    const hit = c.keywords.find((k) => k.length > 2 && haystack.includes(k.toLowerCase()));
    if (hit) return c.reason;
  }

  return null;
}

/** Who can attend this activity at all, ignoring time. */
export function eligibleParticipants(
  participants: OptimizerParticipant[],
  activity: CandidateActivity,
): { name: string; blockedBy?: string }[] {
  return participants.map((p) => {
    const reason = excludedFor(p, activity);
    return reason ? { name: p.name, blockedBy: reason } : { name: p.name };
  });
}

/** Who is free for a window on a date. */
export function availableAt(
  participants: OptimizerParticipant[],
  windows: Unavailability[],
  date: string,
  start: number,
  end: number,
): string[] {
  return participants
    .filter(
      (p) =>
        !windows.some(
          (w) => w.participant === p.name && w.date === date && overlaps(start, end, w.start, w.end),
        ),
    )
    .map((p) => p.name);
}

/**
 * Who would actually go, combining exclusion and availability.
 *
 * A subset is not a failure: the group splitting up is a legitimate outcome,
 * and the sample chat says so outright ("we can split up for a few hours").
 * An empty set is a failure — nobody can go, so the activity cannot be placed.
 */
export function attendeesFor(
  participants: OptimizerParticipant[],
  windows: Unavailability[],
  activity: CandidateActivity,
  date: string,
  start: number,
  end: number,
): string[] {
  const free = new Set(availableAt(participants, windows, date, start, end));
  return participants
    .filter((p) => free.has(p.name) && excludedFor(p, activity) === null)
    .map((p) => p.name);
}
