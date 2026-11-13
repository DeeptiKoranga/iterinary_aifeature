// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dashboard } from "../Dashboard";
import type { Trip } from "../../../types/domain";

const trip: Trip = {
  id: "udaipur", name: "Our Udaipur escape", destination: { name: "Udaipur", source: "offline" },
  phase: "brainstorm", participants: [{ id: "a", name: "Aanya", role: "host" }],
  imageUrl: "https://example.test/udaipur.jpg", dateLabel: "December", createdAt: 0, updatedAt: 0,
};
const props = () => ({ greetingName: "Aanya", trips: [trip], pastTrips: [], onCreateTrip: vi.fn(), onOpenTrip: vi.fn(), onDeleteTrip: vi.fn() });
afterEach(() => vi.unstubAllGlobals());

it("keeps new-trip, open-trip and delete-trip callbacks connected to the real trip", async () => {
  const callbacks = props();
  const user = userEvent.setup();
  render(<Dashboard {...callbacks} />);
  await user.click(screen.getByRole("button", { name: "Make a little escape" }));
  expect(callbacks.onCreateTrip).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("button", { name: /Open Our Udaipur escape/ }));
  expect(callbacks.onOpenTrip).toHaveBeenCalledWith("udaipur");
  await user.click(screen.getByRole("button", { name: "Delete Our Udaipur escape" }));
  expect(callbacks.onDeleteTrip).toHaveBeenCalledWith("udaipur");
  expect(callbacks.onOpenTrip).toHaveBeenCalledTimes(1);
});

it("changes the destination preview without navigation and retains a picture fallback", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const callbacks = props();
  render(<Dashboard {...callbacks} />);
  fireEvent.click(screen.getByRole("button", { name: "Explore Munnar" }));
  expect(screen.getByRole("button", { name: "Explore Munnar" }).getAttribute("aria-pressed")).toBe("true");
  const scene = screen.getByRole("img", { name: "Munnar, Kerala" });
  expect(scene.getAttribute("src")).toContain("munnar");
  fireEvent.error(scene);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("group chat");
  expect(callbacks.onOpenTrip).not.toHaveBeenCalled();
});

it("shows an honest empty-trip state with a working create action", async () => {
  const callbacks = props();
  const user = userEvent.setup();
  render(<Dashboard {...callbacks} trips={[]} greetingName="there" />);
  expect(screen.queryByText("Our Udaipur escape")).toBeNull();
  expect(screen.getByText("Your first adventure starts here")).toBeDefined();
  await user.click(screen.getByRole("button", { name: "Plan a new trip" }));
  expect(callbacks.onCreateTrip).toHaveBeenCalledOnce();
});
