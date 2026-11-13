// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Itinerary } from "../Itinerary";
import type { Trip } from "../../../types/domain";

vi.mock("../../../components/domain/RouteMap", () => ({ RouteMap: () => <div>Route map</div> }));

it("keeps selected unlocated stops visible when switching itinerary views", async () => {
  const trip: Trip = { id: "patna", name: "Bihar", destination: { name: "Patna", source: "offline" }, dateLabel: "November", phase: "itinerary", participants: [{ id: "a", name: "Aanya", role: "host" }], imageUrl: "", createdAt: 0, updatedAt: 0 };
  render(<Itinerary trip={trip} currentUser="Aanya" budgetPerPersonInr={6000} home={null} isHost hostName="Aanya" reoptimising={false} diff={null}
    itinerary={{ days: [], seed: 42, summary: { costPerPersonInr: 0, travelMin: 0, travelSavedMin: 0, distanceKm: 0, clusters: 0, topVotedCovered: 0, topVotedTotal: 1 }, unscheduled: [{ placeId: "unlocated:golghar", name: "Golghar", reason: "Location unverified. Kept in your trip; confirm its location to schedule it." }] }}
    onReoptimise={vi.fn()} onKeepPlan={vi.fn()} onApplyPlan={vi.fn()} onToggleLock={vi.fn()} onApprove={vi.fn()} />);
  expect(screen.getByRole("heading", { name: "Still to arrange" })).toBeDefined();
  expect(screen.getByText("Golghar")).toBeDefined();
  await userEvent.setup().click(screen.getByRole("tab", { name: "Everyone" }));
  expect(screen.getByRole("heading", { name: "Still to arrange" })).toBeDefined();
  expect(screen.getByText("Golghar")).toBeDefined();
});

it("keeps day views, costs and host actions connected to the real plan", async () => {
  const user = userEvent.setup();
  const onToggleLock = vi.fn();
  const onApprove = vi.fn();
  const onReoptimise = vi.fn();
  const trip: Trip = { id: "patna", name: "Bihar", destination: { name: "Patna", source: "offline" }, dateLabel: "November", phase: "itinerary", participants: [{ id: "a", name: "Aanya", role: "host" }, { id: "r", name: "Rohan", role: "member" }], imageUrl: "", createdAt: 0, updatedAt: 0 };
  render(<Itinerary trip={trip} currentUser="Aanya" budgetPerPersonInr={6000} home={null} isHost hostName="Aanya" reoptimising={false} diff={null}
    itinerary={{ days: [
      { date: "2026-11-13", dayNumber: 1, distanceKm: 4, travelMin: 20, items: [
        { id: "a", kind: "activity", title: "Museum visit", start: "10:00", end: "11:00", participants: ["Aanya"], estCostInr: 200, locked: false, place: { id: "museum", name: "Museum", lat: 25.6, lon: 85.1, category: "place", source: "chat" } },
        { id: "r", kind: "work", title: "Rohan’s work", start: "10:00", end: "11:00", participants: ["Rohan"] },
      ] },
      { date: "2026-11-14", dayNumber: 2, distanceKm: 0, travelMin: 0, items: [{ id: "b", kind: "booking", title: "Reserved lunch", start: "13:00", end: "14:00", participants: ["Aanya", "Rohan"], locked: true }] },
    ], seed: 42, summary: { costPerPersonInr: 200, travelMin: 20, travelSavedMin: 5, distanceKm: 4, clusters: 1, topVotedCovered: 1, topVotedTotal: 1 }, unscheduled: [] }}
    onReoptimise={onReoptimise} onKeepPlan={vi.fn()} onApplyPlan={vi.fn()} onToggleLock={onToggleLock} onApprove={onApprove} />);
  await user.click(screen.getByRole("button", { name: "Pin this" }));
  expect(onToggleLock).toHaveBeenCalledWith("museum");
  await user.click(screen.getByRole("tab", { name: "My day" }));
  expect(screen.getByRole("heading", { name: "Museum visit" })).toBeDefined();
  expect(screen.queryByText("Rohan’s work")).toBeNull();
  await user.click(screen.getByRole("tab", { name: "Day 2" }));
  expect(screen.getByRole("heading", { name: "Reserved lunch" })).toBeDefined();
  expect(screen.getByText("Pinned")).toBeDefined();
  await user.click(screen.getByRole("button", { name: "What it costs" }));
  expect(screen.getByRole("heading", { name: "What it comes to" })).toBeDefined();
  await user.click(screen.getByRole("button", { name: "Try another way" }));
  expect(onReoptimise).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("button", { name: "This looks good" }));
  expect(onApprove).toHaveBeenCalledOnce();
});
