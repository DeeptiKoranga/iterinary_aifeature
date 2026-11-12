// @vitest-environment happy-dom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Join } from "../Join";
import type { Trip } from "../../../types/domain";

const TRIP: Trip = {
  id: "trip-1",
  name: "Mussoorie Getaway",
  destination: { name: "Mussoorie", label: "Mussoorie, Uttarakhand", lat: 30.46, lon: 78.07, source: "offline" },
  dateLabel: "12–15 July",
  phase: "invite",
  imageUrl: "https://example.test/x.jpg",
  participants: [
    { id: "p-aman", name: "Aman", role: "host" },
    { id: "p-kiran", name: "Kiran", role: "member" },
  ],
  createdAt: 1,
  updatedAt: 1,
};

describe("Join — following an invite link", () => {
  it("lets someone type their whole name", async () => {
    const user = userEvent.setup();
    render(<Join trip={TRIP} onJoin={() => {}} onDismiss={() => {}} />);

    const field = screen.getByLabelText("Your name") as HTMLInputElement;
    await user.click(field);
    await user.type(field, "Diksha Sharma");

    expect(field.value).toBe("Diksha Sharma");
    expect(document.activeElement).toBe(field);
  });

  it("adds the person when they join", async () => {
    const onJoin = vi.fn();
    const user = userEvent.setup();
    render(<Join trip={TRIP} onJoin={onJoin} onDismiss={() => {}} />);

    await user.type(screen.getByLabelText("Your name"), "Vijay");
    await user.click(screen.getByRole("button", { name: "Join" }));

    expect(onJoin).toHaveBeenCalledWith("Vijay");
  });

  it("joins on Enter, without reaching for the mouse", async () => {
    const onJoin = vi.fn();
    const user = userEvent.setup();
    render(<Join trip={TRIP} onJoin={onJoin} onDismiss={() => {}} />);

    await user.type(screen.getByLabelText("Your name"), "Vijay{Enter}");
    expect(onJoin).toHaveBeenCalledWith("Vijay");
  });

  it("refuses a name already on the trip, rather than creating a duplicate", async () => {
    const onJoin = vi.fn();
    const user = userEvent.setup();
    render(<Join trip={TRIP} onJoin={onJoin} onDismiss={() => {}} />);

    await user.type(screen.getByLabelText("Your name"), "kiran");

    expect(screen.getByText(/already on the trip/i)).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(onJoin).not.toHaveBeenCalled();
  });

  it("names who is already in, reading naturally", () => {
    render(<Join trip={TRIP} onJoin={() => {}} onDismiss={() => {}} />);
    expect(screen.getByText("Aman and Kiran are already in.")).toBeDefined();
  });

  it("uses the singular for one person", () => {
    const solo = { ...TRIP, participants: [TRIP.participants[0]!] };
    render(<Join trip={solo} onJoin={() => {}} onDismiss={() => {}} />);
    expect(screen.getByText("Aman is already in.")).toBeDefined();
  });
});

describe("Join — a link opened on the wrong device", () => {
  it("explains why there is nothing to join", () => {
    render(<Join trip={null} onJoin={() => {}} onDismiss={() => {}} />);
    expect(screen.getByText(/isn.t on this device/i)).toBeDefined();
  });

  it("offers a way out rather than dead-ending", async () => {
    const onDismiss = vi.fn();
    const user = userEvent.setup();
    render(<Join trip={null} onJoin={() => {}} onDismiss={onDismiss} />);

    await user.click(screen.getByRole("button", { name: "See my trips" }));
    expect(onDismiss).toHaveBeenCalled();
  });

  it("does not offer a name field when there is no trip", () => {
    render(<Join trip={null} onJoin={() => {}} onDismiss={() => {}} />);
    expect(screen.queryByLabelText("Your name")).toBeNull();
  });
});
