// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreateTrip } from "../CreateTrip";

/** Resolving a destination hits the network. The dialog's job here is to
 *  collect input and validate it, so the lookup is stubbed. */
vi.mock("../../../places/discover", () => ({
  resolveDestination: vi.fn(async (q: string) => ({
    destination: { name: q, label: `${q}, India`, lat: 30.46, lon: 78.07, source: "api" },
    imageUrl: "https://example.test/x.jpg",
  })),
}));

const noop = () => {};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("CreateTrip — the screen the typing bug appeared on", () => {
  it("accepts a full trip name", async () => {
    const user = userEvent.setup();
    render(<CreateTrip open onClose={noop} onCreate={noop} hostName="Aman" />);

    const name = screen.getByLabelText("Trip name") as HTMLInputElement;
    await user.click(name);
    await user.type(name, "Mussoorie Getaway");

    expect(name.value).toBe("Mussoorie Getaway");
  });

  it("accepts a full destination while suggestions re-render underneath", async () => {
    const user = userEvent.setup();
    render(<CreateTrip open onClose={noop} onCreate={noop} hostName="Aman" />);

    const destination = screen.getByLabelText("Destination") as HTMLInputElement;
    await user.click(destination);
    await user.type(destination, "Mussoorie");

    expect(destination.value).toBe("Mussoorie");
    expect(document.activeElement).toBe(destination);
  });

  it("lets you fill every field in one go", async () => {
    const user = userEvent.setup();
    render(<CreateTrip open onClose={noop} onCreate={noop} hostName="Aman" />);

    await user.type(screen.getByLabelText("Trip name"), "Goa Reset");
    await user.type(screen.getByLabelText("Destination"), "Goa");
    await user.type(
      screen.getByLabelText("WhatsApp group link"),
      "https://chat.whatsapp.com/AbCdEf123456",
    );

    expect((screen.getByLabelText("Trip name") as HTMLInputElement).value).toBe("Goa Reset");
    expect((screen.getByLabelText("Destination") as HTMLInputElement).value).toBe("Goa");
  });
});

describe("CreateTrip — validation", () => {
  it("refuses to create a trip with no name or destination", async () => {
    const onCreate = vi.fn();
    const user = userEvent.setup();
    render(<CreateTrip open onClose={noop} onCreate={onCreate} hostName="Aman" />);

    await user.click(screen.getByRole("button", { name: "Create trip" }));

    expect(onCreate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("trip name and destination");
  });

  it("rejects a WhatsApp link that is not a group invite", async () => {
    const onCreate = vi.fn();
    const user = userEvent.setup();
    render(<CreateTrip open onClose={noop} onCreate={onCreate} hostName="Aman" />);

    await user.type(screen.getByLabelText("Trip name"), "Trip");
    await user.type(screen.getByLabelText("Destination"), "Goa");
    await user.type(screen.getByLabelText("WhatsApp group link"), "https://wa.me/919876543210");
    await user.click(screen.getByRole("button", { name: "Create trip" }));

    expect(onCreate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("WhatsApp group link");
  });

  it("creates the trip with the host as the only member", async () => {
    const onCreate = vi.fn();
    const user = userEvent.setup();
    render(<CreateTrip open onClose={noop} onCreate={onCreate} hostName="Aman" />);

    await user.type(screen.getByLabelText("Trip name"), "Mussoorie Getaway");
    await user.type(screen.getByLabelText("Destination"), "Mussoorie");
    await user.click(screen.getByRole("button", { name: "Create trip" }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    const trip = onCreate.mock.calls[0]![0];
    expect(trip.name).toBe("Mussoorie Getaway");
    expect(trip.participants).toHaveLength(1);
    expect(trip.participants[0].name).toBe("Aman");
    expect(trip.participants[0].role).toBe("host");
    expect(trip.phase).toBe("invite");
  });

  it("clears the error once you start fixing it", async () => {
    const user = userEvent.setup();
    render(<CreateTrip open onClose={noop} onCreate={noop} hostName="Aman" />);

    await user.click(screen.getByRole("button", { name: "Create trip" }));
    expect(screen.queryByRole("alert")).not.toBeNull();

    await user.type(screen.getByLabelText("Trip name"), "T");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
