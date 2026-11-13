// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Brainstorm } from "../../../screens/Brainstorm/Brainstorm";
import { Working } from "../../../screens/Working";
import { Recommendations } from "../../../screens/Recommendations/Recommendations";
import type { Trip } from "../../../types/domain";
vi.mock("../DestinationInspiration", () => ({ DestinationInspiration: ({ trip }: { trip: Trip }) => <h2>Explore {trip.destination.name}</h2> }));
vi.mock("../DestinationSlideshow", () => ({ DestinationSlideshow: ({ trip }: { trip: Trip }) => <h2>A glimpse of {trip.destination.name}</h2> }));
const trip: Trip = { id: "goa", name: "Goa", destination: { name: "Goa", source: "offline" }, phase: "brainstorm", participants: [], imageUrl: "https://example.test/goa.jpg", dateLabel: "November", createdAt: 0, updatedAt: 0 };
it("offers destination discussion cards on Brainstorm", () => {
  render(<Brainstorm trip={trip} isHost hostName="Aanya" onFinish={vi.fn()} />);
  expect(screen.getByRole("heading", { name: "Explore Goa" })).toBeDefined();
});
it("shows a photo preview instead of Brainstorm cards while recommendations load", () => {
  const props = { trip, currentUser: "Aanya", result: { recommendations: [], unknownIds: [], rejectedSuggestions: [] }, votes: {}, mustDos: [], onVote: vi.fn(), onToggleMustDo: vi.fn(), onContinue: vi.fn() };
  const view = render(<Recommendations {...props} loading />);
  expect(screen.getByRole("heading", { name: "A glimpse of Goa" })).toBeDefined();
  expect(screen.queryByRole("heading", { name: "Explore Goa" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Vote for something to continue" })).toBeNull();
  expect(screen.queryByText(/voted on/)).toBeNull();
  expect(screen.getByRole("status").textContent).toContain("Finding ideas");
  expect(screen.queryByRole("searchbox")).toBeNull();
  view.rerender(<Recommendations {...props} loading={false} />);
  expect(screen.queryByRole("heading", { name: "A glimpse of Goa" })).toBeNull();
  expect(screen.getByRole("button", { name: "Vote for something to continue" })).toBeDefined();
});
it("keeps errors and retry available on Working", async () => {
  const onRetry = vi.fn();
  // Working receives the current trip from every App call site.
  const props = { trip, stage: "understand" as const, title: "Reading your chat", detail: "Finding preferences", error: "Offline", onRetry };
  render(<Working {...props} />);
  expect(screen.getByText("Offline")).toBeDefined();
  expect(screen.getByRole("heading", { name: "A glimpse of Goa" })).toBeDefined();
  expect(screen.queryByRole("heading", { name: "Explore Goa" })).toBeNull();
  await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
  expect(onRetry).toHaveBeenCalledOnce();
});
