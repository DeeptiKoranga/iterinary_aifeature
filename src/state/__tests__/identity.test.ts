import { describe, it, expect } from "vitest";
import { currentUserName, isHost, selectablePeople } from "../selectors";
import { initialState } from "../reducer";
import type { AppState } from "../types";
import type { Trip } from "../../types/domain";

/** The group as it exists after the chat is imported: the creator plus the
 *  three people the WhatsApp export brought in. */
const TRIP: Trip = {
  id: "t1",
  name: "Mussoorie Getaway",
  destination: { name: "Mussoorie", source: "offline", lat: 30.46, lon: 78.07 },
  dateLabel: "12–15 July",
  phase: "preferences",
  imageUrl: "x",
  createdAt: 1,
  updatedAt: 1,
  participants: [
    { id: "p-aman", name: "Aman", role: "host" },
    { id: "p-kiran", name: "Kiran", role: "member" },
    { id: "p-vijay", name: "Vijay", role: "member" },
    { id: "p-diksha", name: "Diksha", role: "member" },
  ],
};

const state = (identity: string | null): AppState => ({ ...initialState, hydrated: true, identity });

describe("who you can be", () => {
  /** The old model hardcoded two names, so Vijay and Diksha could never be
   *  "you" — which broke My day, preference locking and the Yours tab for
   *  half the group. */
  it("offers everyone on the trip, not a fixed pair", () => {
    expect(selectablePeople(TRIP).map((p) => p.name)).toEqual([
      "Aman",
      "Kiran",
      "Vijay",
      "Diksha",
    ]);
  });

  it.each(["Aman", "Kiran", "Vijay", "Diksha"])("lets you be %s", (name) => {
    expect(currentUserName(state(name), TRIP)).toBe(name);
  });

  it("offers nobody when there is no trip open", () => {
    expect(selectablePeople(null)).toEqual([]);
  });
});

describe("currentUserName", () => {
  it("falls back to the host when you have not said who you are", () => {
    expect(currentUserName(state(null), TRIP)).toBe("Aman");
  });

  it("falls back to the host when you are not on this trip", () => {
    expect(currentUserName(state("Priya"), TRIP)).toBe("Aman");
  });

  it("keeps your name on the dashboard, where there is no trip", () => {
    expect(currentUserName(state("Priya"), null)).toBe("Priya");
  });

  it("says 'there' rather than nothing when nobody is known yet", () => {
    expect(currentUserName(state(null), null)).toBe("there");
  });

  it("uses the first person when a trip somehow has no host", () => {
    const hostless: Trip = {
      ...TRIP,
      participants: TRIP.participants.map((p) => ({ ...p, role: "member" as const })),
    };
    expect(currentUserName(state(null), hostless)).toBe("Aman");
  });
});

describe("isHost", () => {
  it("is true for whoever created the trip", () => {
    expect(isHost(state("Aman"), TRIP)).toBe(true);
  });

  it("is false for everyone else", () => {
    for (const name of ["Kiran", "Vijay", "Diksha"]) {
      expect(isHost(state(name), TRIP)).toBe(false);
    }
  });

  /** Host is read off the participant, so a trip created by someone called
   *  anything at all still gets host actions. The old model assumed "Aman". */
  it("does not assume the host is called Aman", () => {
    const priyas: Trip = {
      ...TRIP,
      participants: [
        { id: "p-priya", name: "Priya", role: "host" },
        { id: "p-sam", name: "Sam", role: "member" },
      ],
    };
    expect(isHost(state("Priya"), priyas)).toBe(true);
    expect(isHost(state("Sam"), priyas)).toBe(false);
  });

  it("treats you as host on the dashboard, where nothing is gated", () => {
    expect(isHost(state(null), null)).toBe(true);
  });
});
