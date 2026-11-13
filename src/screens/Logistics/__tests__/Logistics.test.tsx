// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Logistics } from "../Logistics";
import type { Trip } from "../../../types/domain";
import type { Logistics as LogisticsData } from "../../../types/logistics";

const trip: Trip = {
  id: "trip", name: "A weekend away", destination: { name: "Mussoorie", source: "offline" },
  dateLabel: "13–15 November", phase: "logistics", imageUrl: "",
  participants: [{ id: "a", name: "Aanya", role: "host" }], createdAt: 0, updatedAt: 0,
};
const initial: LogisticsData = {
  arrivalDate: "2026-11-13", arrivalTime: "10:00", departureDate: "2026-11-15", departureTime: "18:00",
  accommodation: { name: "Mussoorie centre", lat: 30.46, lon: 78.07 }, transport: "cab", budgetPerPersonInr: 6000,
};

it("keeps the visible summary in sync and sends the chosen details to the planner", async () => {
  const user = userEvent.setup();
  const onGenerate = vi.fn();
  render(<Logistics trip={trip} initial={initial} bookings={[]} isHost hostName="Aanya" onGenerate={onGenerate} />);
  await user.click(screen.getByRole("button", { name: /Walk and taxi/ }));
  await user.click(screen.getByRole("button", { name: "₹8,000" }));
  const summary = within(screen.getByRole("complementary", { name: "Your trip at a glance" }));
  expect(summary.getByText("Walk and taxi")).toBeDefined();
  expect(summary.getByText("₹8,000")).toBeDefined();
  await user.click(screen.getByRole("button", { name: "Build the plan" }));
  expect(onGenerate).toHaveBeenCalledWith({ ...initial, transport: "walk_taxi", budgetPerPersonInr: 8000 }, []);
});

it("shows a guest the fixed booking without exposing host editing or generation", () => {
  const onGenerate = vi.fn();
  render(<Logistics trip={trip} initial={initial} isHost={false} hostName="Aanya" onGenerate={onGenerate}
    bookings={[{ id: "b", name: "Booked lunch", date: "2026-11-14", startTime: "13:00", durationMin: 90, participants: ["Aanya"] }]} />);
  expect(screen.getByText("Booked lunch")).toBeDefined();
  expect(screen.getByText("Fixed")).toBeDefined();
  expect((screen.getByLabelText("Arrive on") as HTMLInputElement).disabled).toBe(true);
  expect((screen.getByRole("button", { name: /Private cab/ }) as HTMLButtonElement).disabled).toBe(true);
  expect((screen.getByRole("button", { name: "Waiting for Aanya" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByRole("button", { name: "Remove Booked lunch" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Add a booking" })).toBeNull();
  expect(onGenerate).not.toHaveBeenCalled();
});
