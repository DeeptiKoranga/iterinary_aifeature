import { describe, it, expect } from "vitest";
import { voteKey, voteOf, votersFor, tallyFor, votedCount } from "../votes";
import { reducer, initialState } from "../reducer";
import type { AppState } from "../types";

const base: AppState = { ...initialState, hydrated: true };

describe("votes belong to a person", () => {
  /** They used to be keyed by trip and place alone, so everyone shared one
   *  set and switching identity showed you someone else's choice as your own. */
  it("keeps two people's votes apart on the same place", () => {
    let s = reducer(base, { type: "vote/cast", tripId: "t", placeId: "p", person: "Aman", vote: "in" });
    s = reducer(s, { type: "vote/cast", tripId: "t", placeId: "p", person: "Kiran", vote: "skip" });

    expect(voteOf(s.votes, "t", "p", "Aman")).toBe("in");
    expect(voteOf(s.votes, "t", "p", "Kiran")).toBe("skip");
  });

  it("leaves someone with no vote undefined, not defaulted", () => {
    const s = reducer(base, { type: "vote/cast", tripId: "t", placeId: "p", person: "Aman", vote: "in" });
    expect(voteOf(s.votes, "t", "p", "Vijay")).toBeUndefined();
  });

  it("clears your own vote when you tap the same one again", () => {
    let s = reducer(base, { type: "vote/cast", tripId: "t", placeId: "p", person: "Aman", vote: "in" });
    s = reducer(s, { type: "vote/cast", tripId: "t", placeId: "p", person: "Aman", vote: "in" });
    expect(voteOf(s.votes, "t", "p", "Aman")).toBeUndefined();
  });

  it("does not clear anyone else's when you change yours", () => {
    let s = reducer(base, { type: "vote/cast", tripId: "t", placeId: "p", person: "Aman", vote: "in" });
    s = reducer(s, { type: "vote/cast", tripId: "t", placeId: "p", person: "Kiran", vote: "in" });
    s = reducer(s, { type: "vote/cast", tripId: "t", placeId: "p", person: "Aman", vote: "skip" });

    expect(voteOf(s.votes, "t", "p", "Kiran")).toBe("in");
  });

  it("keeps the same place apart across trips", () => {
    let s = reducer(base, { type: "vote/cast", tripId: "t1", placeId: "p", person: "Aman", vote: "in" });
    s = reducer(s, { type: "vote/cast", tripId: "t2", placeId: "p", person: "Aman", vote: "skip" });

    expect(voteOf(s.votes, "t1", "p", "Aman")).toBe("in");
    expect(voteOf(s.votes, "t2", "p", "Aman")).toBe("skip");
  });
});

describe("tallies", () => {
  let s = base;
  for (const [person, vote] of [
    ["Aman", "in"],
    ["Kiran", "in"],
    ["Vijay", "maybe"],
    ["Diksha", "skip"],
  ] as const) {
    s = reducer(s, { type: "vote/cast", tripId: "t", placeId: "p", person, vote });
  }

  it("groups voters by what they said", () => {
    const t = tallyFor(s.votes, "t", "p");
    expect(t.in).toEqual(["Aman", "Kiran"]);
    expect(t.maybe).toEqual(["Vijay"]);
    expect(t.skip).toEqual(["Diksha"]);
  });

  it("counts everyone who expressed a view", () => {
    expect(votedCount(s.votes, "t", "p")).toBe(4);
  });

  it("returns empty lists for a place nobody voted on", () => {
    expect(tallyFor(s.votes, "t", "other")).toEqual({ in: [], maybe: [], skip: [] });
    expect(votedCount(s.votes, "t", "other")).toBe(0);
  });

  it("does not confuse a place whose id is a prefix of another", () => {
    const t = reducer(s, { type: "vote/cast", tripId: "t", placeId: "pp", person: "Aman", vote: "in" });
    expect(votersFor(t.votes, "t", "p", "in")).toEqual(["Aman", "Kiran"]);
  });
});

describe("must-dos belong to a person too", () => {
  it("marks only the person who set it", () => {
    const s = reducer(base, { type: "mustDo/toggled", tripId: "t", placeId: "p", person: "Vijay" });
    expect(s.mustDos).toEqual([voteKey("t", "p", "Vijay")]);
  });

  it("toggles off again", () => {
    let s = reducer(base, { type: "mustDo/toggled", tripId: "t", placeId: "p", person: "Vijay" });
    s = reducer(s, { type: "mustDo/toggled", tripId: "t", placeId: "p", person: "Vijay" });
    expect(s.mustDos).toEqual([]);
  });
});
