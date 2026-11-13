// @vitest-environment happy-dom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppHeader } from "../AppHeader";
import type { Participant } from "../../../types/domain";

const PEOPLE: Participant[] = [
  { id: "p-aman", name: "Aman", role: "host" },
  { id: "p-kiran", name: "Kiran", role: "member" },
  { id: "p-vijay", name: "Vijay", role: "member" },
  { id: "p-diksha", name: "Diksha", role: "member" },
];

const noop = () => {};

describe("AppHeader — saying who you are", () => {
  it("lists everyone on the trip, not a fixed pair", async () => {
    const user = userEvent.setup();
    render(<AppHeader identity="Aman" people={PEOPLE} onChangeIdentity={noop} onHome={noop} />);

    await user.click(screen.getByTitle("Switch who you are"));

    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options.some((t) => t?.includes("Vijay"))).toBe(true);
    expect(options.some((t) => t?.includes("Diksha"))).toBe(true);
    expect(options).toHaveLength(4);
  });

  it("reports the person you picked", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<AppHeader identity="Aman" people={PEOPLE} onChangeIdentity={onChange} onHome={noop} />);

    await user.click(screen.getByTitle("Switch who you are"));
    await user.click(screen.getByRole("option", { name: /Diksha/ }));

    expect(onChange).toHaveBeenCalledWith("Diksha");
  });

  it("marks the current person as selected", async () => {
    const user = userEvent.setup();
    render(<AppHeader identity="Vijay" people={PEOPLE} onChangeIdentity={noop} onHome={noop} />);

    await user.click(screen.getByTitle("Switch who you are"));
    expect(screen.getByRole("option", { name: /Vijay/ }).getAttribute("aria-selected")).toBe("true");
  });

  it("says who started the trip, rather than naming a role", async () => {
    const user = userEvent.setup();
    render(<AppHeader identity="Kiran" people={PEOPLE} onChangeIdentity={noop} onHome={noop} />);

    await user.click(screen.getByTitle("Switch who you are"));
    expect(screen.getByText("Started this trip")).toBeDefined();
  });

  it("closes after a choice", async () => {
    const user = userEvent.setup();
    render(<AppHeader identity="Aman" people={PEOPLE} onChangeIdentity={noop} onHome={noop} />);

    await user.click(screen.getByTitle("Switch who you are"));
    await user.click(screen.getByRole("option", { name: /Kiran/ }));
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes on Escape", async () => {
    const user = userEvent.setup();
    render(<AppHeader identity="Aman" people={PEOPLE} onChangeIdentity={noop} onHome={noop} />);

    await user.click(screen.getByTitle("Switch who you are"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("AppHeader — when there is nobody to pick", () => {
  it("offers no picker on the dashboard", () => {
    render(<AppHeader identity="Aman" people={[]} onChangeIdentity={noop} onHome={noop} />);
    expect(screen.queryByTitle("Switch who you are")).toBeNull();
  });

  it("offers no picker when you are the only person", () => {
    render(<AppHeader identity="Aman" people={[PEOPLE[0]!]} onChangeIdentity={noop} onHome={noop} />);
    expect(screen.queryByTitle("Switch who you are")).toBeNull();
  });

  it("still shows your name", () => {
    render(<AppHeader identity="Priya" people={[]} onChangeIdentity={noop} onHome={noop} />);
    expect(screen.getByText("Priya")).toBeDefined();
  });

  it("goes home when the wordmark is clicked", async () => {
    const onHome = vi.fn();
    const user = userEvent.setup();
    render(<AppHeader identity="Aman" people={PEOPLE} onChangeIdentity={noop} onHome={onHome} />);

    await user.click(screen.getByRole("button", { name: /back to your trips/i }));
    expect(onHome).toHaveBeenCalled();
  });
});
