// @vitest-environment happy-dom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Preferences } from "./Preferences";
import type { Trip } from "../../types/domain";
import type { ExtractionRow } from "../../data/db";

vi.mock("../../components/domain/DestinationSlideshow", () => ({ DestinationSlideshow: () => <h2>A glimpse of Goa</h2> }));
const trip: Trip = { id: "t", name: "Our escape", destination: { name: "Goa", source: "offline" }, dateLabel: "December", phase: "preferences", imageUrl: "", participants: [{ id: "a", name: "Aanya", role: "host" }, { id: "r", name: "Rohan", role: "member" }], createdAt: 0, updatedAt: 0 };
const row: ExtractionRow = { tripId: "t", createdAt: 0, promptVersion: "v1", removed: [], lockedBy: ["Rohan"], result: { profiles: [{ participant: "Aanya", items: [{ category: "interest", value: "Architecture", strength: "soft", scope: "person", evidence: { quote: "I want to see the old buildings", messageIndex: 1 }, confidence: 1 }] }, { participant: "Rohan", items: [{ category: "mobility", value: "Short walks only", strength: "hard", scope: "person", evidence: { quote: "Please keep walks short", messageIndex: 2 }, confidence: 1 }] }], groupSignals: { statedMustDos: [] }, mentionedPlaces: [], conflicts: [] } };

it("reviews real participant profiles and source evidence without losing personal controls", () => {
  const onRemove = vi.fn();
  const onAdd = vi.fn();
  const onToggleLock = vi.fn();
  render(<Preferences trip={trip} row={row} currentUser="Aanya" onRemove={onRemove} onAdd={onAdd} onToggleLock={onToggleLock} onContinue={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Where this came from" }));
  expect(screen.getByText("I want to see the old buildings")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Remove: Architecture" }));
  expect(onRemove).toHaveBeenCalledWith("Aanya|interest|architecture");
  fireEvent.click(screen.getByRole("button", { name: "Add something" }));
  fireEvent.change(screen.getByLabelText("What should the group know?"), { target: { value: "A quiet evening" } });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  expect(onAdd).toHaveBeenCalledWith("Aanya", expect.objectContaining({ value: "A quiet evening" }));
  fireEvent.click(screen.getByRole("button", { name: "Lock mine in" }));
  expect(onToggleLock).toHaveBeenCalledWith("Aanya");
  fireEvent.click(screen.getByRole("tab", { name: "Everyone" }));
  const profiles = screen.getByRole("region", { name: "Travel profiles" });
  expect(within(profiles).getByRole("heading", { name: "Rohan" })).toBeDefined();
  expect(within(profiles).getByText("Short walks only")).toBeDefined();
  expect(within(profiles).getByText("Locked in")).toBeDefined();
  fireEvent.click(within(profiles).getAllByRole("button", { name: "Where this came from" })[1]!);
  expect(within(profiles).getByText("Please keep walks short")).toBeDefined();
  expect(within(profiles).queryByRole("button", { name: "Remove: Short walks only" })).toBeNull();
});

it("keeps locked profiles read-only and allows unlocking", () => {
  const onToggleLock = vi.fn();
  render(<Preferences trip={trip} row={{ ...row, lockedBy: ["Aanya"] }} currentUser="Aanya" onRemove={vi.fn()} onAdd={vi.fn()} onToggleLock={onToggleLock} onContinue={vi.fn()} />);
  expect(screen.queryByRole("button", { name: "Remove: Architecture" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Add something" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Unlock to make changes" }));
  expect(onToggleLock).toHaveBeenCalledWith("Aanya");
});

it("shows participants who have no extracted preferences yet", () => {
  render(<Preferences trip={trip} row={{ ...row, result: { ...row.result, profiles: [] } }} currentUser="Aanya" onRemove={vi.fn()} onAdd={vi.fn()} onToggleLock={vi.fn()} onContinue={vi.fn()} />);
  expect(screen.getByText("Nothing found for you")).toBeDefined();
  fireEvent.click(screen.getByRole("tab", { name: "Everyone" }));
  const profiles = screen.getByRole("region", { name: "Travel profiles" });
  expect(within(profiles).getByRole("heading", { name: "Rohan" })).toBeDefined();
  expect(within(profiles).getAllByText("No preferences found in the chat yet.")).toHaveLength(2);
});
