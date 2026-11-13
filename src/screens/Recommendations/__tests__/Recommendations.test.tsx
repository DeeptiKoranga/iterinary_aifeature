// @vitest-environment happy-dom
import { useReducer } from "react";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Recommendations } from "../Recommendations";
import { initialState, reducer } from "../../../state/reducer";
import type { Trip } from "../../../types/domain";
import type { VerifiedRecommendations } from "../../../types/recommendation";

it("repairs saved duplicates and categories, then filters and searches the corrected cards", async () => {
  const trip: Trip = {
    id: "goa", name: "Goa", destination: { name: "Goa", source: "offline" },
    dateLabel: "November", phase: "recommendations", participants: [{ id: "a", name: "Aanya", role: "host" }],
    imageUrl: "", createdAt: 0, updatedAt: 0,
  };
  const rec = (name: string, category: "place" | "cafe", id = name) => ({
    place: { id, name, category, source: "chat" as const, lat: 15.49, lon: 73.82 },
    matchPercent: 90, reason: "Group choice", bestFor: [], flags: [],
  });
  const saved: VerifiedRecommendations = {
    recommendations: [rec("Dudhsagar Falls", "cafe"), rec("Dudhsagar Falls", "cafe"),
      rec("Chapora Fort", "cafe"), rec("Beach Cafe", "place"), rec("River Cruise", "place")],
    unknownIds: [], rejectedSuggestions: [],
  };
  const votes = { "goa|Dudhsagar Falls|Aanya": "in" as const };
  const state = reducer(initialState, {
    type: "hydrated", trips: { goa: trip }, tripOrder: ["goa"], identity: "Aanya", chats: {}, extractions: {},
    plans: { goa: { tripId: "goa", updatedAt: 0, recommendations: saved, votes } },
  });
  expect(state.votes).toEqual(votes);
  expect(saved.recommendations).toHaveLength(5);
  const user = userEvent.setup();
  render(<Recommendations trip={trip} currentUser="Aanya" result={state.recommendations.goa!}
    votes={state.votes} mustDos={[]} onVote={vi.fn()} onToggleMustDo={vi.fn()} onContinue={vi.fn()} />);
  expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
  expect(screen.getByRole("button", { name: "Everything 4" })).toBeDefined();
  await user.click(screen.getByRole("button", { name: /Caf.* 1/ }));
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Beach Cafe"]);
  await user.click(screen.getByRole("button", { name: "Places 2" }));
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Dudhsagar Falls", "Chapora Fort"]);
  await user.type(screen.getByRole("searchbox"), "Chapora");
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Chapora Fort"]);
  await user.clear(screen.getByRole("searchbox"));
  await user.click(screen.getByRole("button", { name: "Things to do 1" }));
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["River Cruise"]);
});


it("lists saved unmapped names as searchable cards without pretending they are routable", async () => {
  const trip: Trip = { id: "patna", name: "Bihar", destination: { name: "Patna, Bihar, India", source: "offline" }, dateLabel: "November", phase: "recommendations", participants: [], imageUrl: "", createdAt: 0, updatedAt: 0 };
  const result: VerifiedRecommendations = {
    recommendations: [], unknownIds: [], rejectedSuggestions: [
      { name: "Golghar", reason: "no confident match" },
      { name: "River Cruise", reason: "lookup failed" },
      { name: "Patna Central Cafe", reason: "no confident match" },
    ],
  };
  const user = userEvent.setup();
  render(<Recommendations trip={trip} currentUser="Aanya" result={result} votes={{}} mustDos={[]} onVote={vi.fn()} onToggleMustDo={vi.fn()} onContinue={vi.fn()} />);
  expect(screen.getByRole("heading", { name: "Golghar" })).toBeDefined();
  expect(screen.getAllByText("Location unverified")).toHaveLength(3);
  expect(screen.queryByText(/left out because/)).toBeNull();
  expect(screen.queryByText("Nothing in this category")).toBeNull();
  const link = screen.getByRole("link", { name: "Search Golghar on map" });
  expect(new URL(link.getAttribute("href")!).searchParams.get("query")).toBe("Golghar, Patna, Bihar, India");
  expect(screen.getAllByRole("button", { name: "I'm in" })).toHaveLength(3);
  expect(screen.getByRole("button", { name: "Everything 3" })).toBeDefined();
  await user.click(screen.getByRole("button", { name: /Caf.* 1/ }));
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Patna Central Cafe"]);
  const card = screen.getByRole("heading", { name: "Patna Central Cafe" }).closest<HTMLElement>('[role="article"]')!;
  expect(within(card).queryByText(/typical/)).toBeNull();
  await user.type(screen.getByRole("searchbox"), "missing");
  expect(screen.getByText("Nothing matches that")).toBeDefined();
});


it("lets the group vote on an unlocated idea, counts it and enables continuing", async () => {
  const trip: Trip = { id: "patna", name: "Bihar", destination: { name: "Patna", source: "offline" }, dateLabel: "November", phase: "recommendations", participants: [{ id: "a", name: "Aanya", role: "host" }, { id: "r", name: "Rohan", role: "member" }], imageUrl: "", createdAt: 0, updatedAt: 0 };
  const result: VerifiedRecommendations = { recommendations: [], unknownIds: [], rejectedSuggestions: [{ name: "Golghar", reason: "no confident match" }] };
  const onContinue = vi.fn();
  function TestTrip() {
    const [state, dispatch] = useReducer(reducer, { ...initialState, votes: { "patna|unlocated:golghar|Rohan": "in" as const } });
    return <Recommendations trip={trip} currentUser="Aanya" result={result} votes={state.votes} mustDos={[]} onVote={(placeId, vote) => dispatch({ type: "vote/cast", tripId: "patna", person: "Aanya", placeId, vote })} onToggleMustDo={vi.fn()} onContinue={onContinue} />;
  }
  const user = userEvent.setup();
  render(<TestTrip />);
  const card = within(screen.getByRole("article", { name: "Golghar" }));
  await user.click(card.getByRole("button", { name: "I'm in" }));
  expect(card.getByRole("button", { name: "I'm in" }).getAttribute("aria-pressed")).toBe("true");
  expect(card.getByText("2 of 2 in")).toBeDefined();
  expect(screen.getAllByText(/1 of 1/).length).toBeGreaterThan(0);
  await user.click(screen.getByRole("button", { name: "Add the trip details" }));
  expect(onContinue).toHaveBeenCalledTimes(1);
  await user.click(card.getByRole("button", { name: "Maybe" }));
  expect(card.getByRole("button", { name: "Maybe" }).getAttribute("aria-pressed")).toBe("true");
  await user.click(card.getByRole("button", { name: "Skip" }));
  expect(card.getByRole("button", { name: "Skip" }).getAttribute("aria-pressed")).toBe("true");
});


it("keeps unverified locations last in Everything, Places, Cafes and search results", async () => {
  const trip: Trip = { id: "udaipur", name: "Udaipur", destination: { name: "Udaipur", source: "offline" }, dateLabel: "December", phase: "recommendations", participants: [], imageUrl: "", createdAt: 0, updatedAt: 0 };
  const rec = (name: string, category: "place" | "cafe", matchPercent: number) => ({
    place: { id: name, name, category, source: "chat" as const, lat: 24.58, lon: 73.68 },
    matchPercent, reason: "Group choice", bestFor: [], flags: [],
  });
  const result: VerifiedRecommendations = {
    recommendations: [rec("Lake Cafe", "cafe", 65), rec("City Palace", "place", 95), rec("Garden Cafe", "cafe", 85)],
    unknownIds: [], rejectedSuggestions: [
      { name: "Unverified Palace", category: "place", reason: "no confident match" },
      { name: "Unverified Cafe", category: "cafe", reason: "no confident match" },
    ],
  };
  const user = userEvent.setup();
  render(<Recommendations trip={trip} currentUser="Aanya" result={result} votes={{}} mustDos={[]} onVote={vi.fn()} onToggleMustDo={vi.fn()} onContinue={vi.fn()} />);
  const names = () => screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
  expect(names()).toEqual(["City Palace", "Garden Cafe", "Lake Cafe", "Unverified Palace", "Unverified Cafe"]);
  await user.click(screen.getByRole("button", { name: "Places 2" }));
  expect(names()).toEqual(["City Palace", "Unverified Palace"]);
  await user.click(screen.getByRole("button", { name: /Caf.* 3/ }));
  expect(names()).toEqual(["Garden Cafe", "Lake Cafe", "Unverified Cafe"]);
  await user.type(screen.getByRole("searchbox"), "cafe");
  expect(names()).toEqual(["Garden Cafe", "Lake Cafe", "Unverified Cafe"]);
});

it("navigates the focused ideas without losing votes, must-dos or filtered access", async () => {
  const trip: Trip = { id: "goa", name: "Goa", destination: { name: "Goa", source: "offline" }, dateLabel: "November", phase: "recommendations", participants: [{ id: "a", name: "Aanya", role: "host" }], imageUrl: "", createdAt: 0, updatedAt: 0 };
  const result: VerifiedRecommendations = {
    recommendations: [
      { place: { id: "fort", name: "Chapora Fort", category: "place", source: "chat", lat: 15.6, lon: 73.7 }, matchPercent: 95, reason: "A shared favourite", bestFor: [], flags: [] },
      { place: { id: "cafe", name: "Beach Cafe", category: "cafe", source: "chat", lat: 15.6, lon: 73.7 }, matchPercent: 85, reason: "A slower afternoon", bestFor: [], flags: [] },
    ], unknownIds: [], rejectedSuggestions: [{ name: "Sunset Point", category: "place", reason: "lookup failed" }],
  };
  const onMustDo = vi.fn();
  function TestTrip() {
    const [state, dispatch] = useReducer(reducer, initialState);
    return <Recommendations trip={trip} currentUser="Aanya" result={result} votes={state.votes} mustDos={[]} onVote={(placeId, vote) => dispatch({ type: "vote/cast", tripId: "goa", person: "Aanya", placeId, vote })} onToggleMustDo={onMustDo} onContinue={vi.fn()} />;
  }
  const user = userEvent.setup();
  render(<TestTrip />);
  const chooser = screen.getByRole("combobox", { name: "Focused place" }) as HTMLSelectElement;
  expect(chooser.value).toBe("fort");
  expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(3);
  await user.click(screen.getByRole("button", { name: "Next place" }));
  expect(chooser.value).toBe("cafe");
  const cafe = within(screen.getByRole("article", { name: "Beach Cafe" }));
  await user.click(cafe.getByRole("button", { name: "I'm in" }));
  expect(cafe.getByRole("button", { name: "I'm in" }).getAttribute("aria-pressed")).toBe("true");
  await user.keyboard("{ArrowRight}{Home}");
  expect(chooser.value).toBe("cafe");
  expect(document.activeElement).toBe(cafe.getByRole("button", { name: "I'm in" }));
  await user.keyboard(" ");
  expect(chooser.value).toBe("cafe");
  expect(cafe.getByRole("button", { name: "I'm in" }).getAttribute("aria-pressed")).toBe("false");
  await user.keyboard(" ");
  expect(cafe.getByRole("button", { name: "I'm in" }).getAttribute("aria-pressed")).toBe("true");
  await user.click(cafe.getByRole("button", { name: "Mark Beach Cafe a must-do" }));
  expect(onMustDo).toHaveBeenCalledWith("cafe");
  await user.keyboard("{ArrowLeft}{End}");
  expect(chooser.value).toBe("cafe");
  const carousel = screen.getByRole("region", { name: "Explore your group’s ideas" });
  fireEvent.keyDown(carousel, { key: "ArrowRight" });
  expect(chooser.value).toBe("unlocated:sunset point");
  fireEvent.keyDown(carousel, { key: "Home" });
  expect(chooser.value).toBe("fort");
  fireEvent.focus(cafe.getByRole("button", { name: "Maybe" }));
  expect(chooser.value).toBe("cafe");
  await user.selectOptions(chooser, "fort");
  await user.click(screen.getByRole("button", { name: "Previous place" }));
  expect(chooser.value).toBe("unlocated:sunset point");
  await user.click(screen.getByRole("button", { name: /Caf.* 1/ }));
  expect(chooser.value).toBe("cafe");
  expect(cafe.getByRole("button", { name: "I'm in" }).getAttribute("aria-pressed")).toBe("true");
  await user.click(screen.getByRole("button", { name: "All places" }));
  expect(screen.queryByRole("combobox", { name: "Focused place" })).toBeNull();
  expect(screen.getByRole("article", { name: "Beach Cafe" })).toBeDefined();
});
