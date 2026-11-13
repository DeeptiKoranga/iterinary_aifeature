// @vitest-environment happy-dom
import { useEffect } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { TripProvider, useTrip } from "./state";
import type { PersistedState, TripRepo } from "./data/repositories/tripRepo";

function OpenTrip() {
  const { state, dispatch } = useTrip();
  useEffect(() => {
    if (state.hydrated) dispatch({ type: "view/trip", tripId: "goa" });
  }, [state.hydrated, dispatch]);
  return <><button onClick={() => dispatch({ type: "extraction/itemRemoved", tripId: "goa", key: "Aanya|interest|beaches" })}>Remove beach preference</button><App /></>;
}

const saved: PersistedState = {
  trips: { goa: {
    id: "goa", name: "Goa Trip", destination: { name: "Goa", lat: 15.49, lon: 73.82, source: "offline" },
    dateLabel: "Dates to be set", phase: "recommendations", participants: [{ id: "host", name: "Aanya", role: "host" }],
    imageUrl: "https://example.test/goa.jpg", createdAt: 1, updatedAt: 1,
  } },
  tripOrder: ["goa"], identity: "Aanya", chats: {}, plans: {},
  extractions: { goa: {
    tripId: "goa", createdAt: 1, promptVersion: "test", removed: [], lockedBy: ["Aanya"],
    result: { profiles: [], groupSignals: { statedMustDos: [] }, mentionedPlaces: ["Fort Aguada"], conflicts: [] },
  } },
};

afterEach(() => vi.unstubAllGlobals());

it("shows map failures and retries personalization after map access is restored", async () => {
  let mapsWorking = false;
  vi.stubGlobal("fetch", async (url: string) => {
    if (url === "/api/ai") return new Response(JSON.stringify({ ok: false, reason: "Personalization reached" }));
    return mapsWorking
      ? new Response(JSON.stringify({ ok: true, places: [], rejected: [] }))
      : new Response(JSON.stringify({ ok: false, reason: "GEOAPIFY_KEY is not configured" }), { status: 502 });
  });
  const repo: TripRepo = { load: async () => saved, save: async () => {}, clear: async () => {} };
  render(<TripProvider repo={repo}><OpenTrip /></TripProvider>);
  expect(await screen.findByText(/GEOAPIFY_KEY is not configured/)).toBeDefined();
  expect(screen.queryByText(/free tier/)).toBeNull();
  mapsWorking = true;
  await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/Personalization reached/)).toBeDefined();
});

it("discards personalization for preferences edited while the request was pending", async () => {
  let finishOld: ((response: Response) => void) | undefined;
  vi.stubGlobal("fetch", async (url: string) => {
    if (url !== "/api/ai") return new Response(JSON.stringify({ ok: true, places: [], rejected: [] }));
    if (!finishOld) return new Promise<Response>((resolve) => { finishOld = resolve; });
    return new Response(JSON.stringify({ ok: false, reason: "Updated personalization reached" }));
  });
  const repo: TripRepo = { load: async () => saved, save: async () => {}, clear: async () => {} };
  render(<TripProvider repo={repo}><OpenTrip /></TripProvider>);
  await waitFor(() => expect(finishOld).toBeDefined());
  await userEvent.setup().click(screen.getByRole("button", { name: "Remove beach preference" }));
  finishOld!(new Response(JSON.stringify({ ok: false, reason: "Stale personalization failed" })));
  expect(await screen.findByText(/Updated personalization reached/)).toBeDefined();
  expect(screen.queryByText(/Stale personalization failed/)).toBeNull();
});


it("keeps a chat place visible when discovery cannot map it and the model does not suggest it", async () => {
  vi.stubGlobal("fetch", async (url: string) => new Response(JSON.stringify(
    url === "/api/ai" ? { ok: true, result: { ranked: [], suggested: [] } } :
    url === "/api/resolve" ? { ok: true, places: [], rejected: [{ name: "Fort Aguada", reason: "no confident match" }] } :
    { ok: true, places: [], rejected: [] }
  )));
  const repo: TripRepo = { load: async () => saved, save: async () => {}, clear: async () => {} };
  render(<TripProvider repo={repo}><OpenTrip /></TripProvider>);
  expect(await screen.findByText("Mentioned in your chat")).toBeDefined();
  expect(screen.getByRole("heading", { name: "Fort Aguada" })).toBeDefined();
  expect(screen.getByText("Location unverified")).toBeDefined();
});


it("restores an unmapped-only saved result without making another AI request", async () => {
  const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
  const restored = { ...saved, plans: { goa: { tripId: "goa", updatedAt: 1, recommendations: {
    recommendations: [], unknownIds: [], rejectedSuggestions: [{ name: "Fort Aguada", reason: "no confident match" }],
  } } } };
  const repo: TripRepo = { load: async () => restored, save: async () => {}, clear: async () => {} };
  render(<TripProvider repo={repo}><OpenTrip /></TripProvider>);
  expect(await screen.findByText("Mentioned in your chat")).toBeDefined();
  expect(screen.getByRole("heading", { name: "Fort Aguada" })).toBeDefined();
  expect(fetcher).not.toHaveBeenCalled();
});


it("restores an unlocated vote and lets the group continue after reloading", async () => {
  const restored = { ...saved, plans: { goa: { tripId: "goa", updatedAt: 1,
    recommendations: { recommendations: [], unknownIds: [], rejectedSuggestions: [{ name: "FORT AGUADA", reason: "no confident match" }] },
    votes: { "goa|unlocated:fort aguada|Aanya": "in" },
  } } };
  const repo: TripRepo = { load: async () => restored, save: async () => {}, clear: async () => {} };
  render(<TripProvider repo={repo}><OpenTrip /></TripProvider>);
  const vote = await screen.findByRole("button", { name: "I'm in" });
  expect(vote.getAttribute("aria-pressed")).toBe("true");
  expect((screen.getByRole("button", { name: "Add the trip details" }) as HTMLButtonElement).disabled).toBe(false);
});
