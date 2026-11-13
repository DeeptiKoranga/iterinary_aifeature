// @vitest-environment happy-dom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BrainstormHero } from "../BrainstormHero";
import type { Participant } from "../../../types/domain";

const PEOPLE: Participant[] = [
  { id: "p-aman", name: "Aman", role: "host" },
  { id: "p-kiran", name: "Kiran", role: "member" },
  { id: "p-vijay", name: "Vijay", role: "member" },
  { id: "p-diksha", name: "Diksha", role: "member" },
];

function renderHero(people = PEOPLE) {
  return render(
    <BrainstormHero people={people} imageUrl="https://e.test/m.jpg" destination="Mussoorie" />,
  );
}

describe("BrainstormHero", () => {
  it("seats everyone on the trip", () => {
    renderHero();
    for (const p of PEOPLE) expect(screen.getByText(p.name)).toBeDefined();
  });

  it("draws a thread from each person, all meeting at one point", () => {
    const { container } = renderHero();
    const lines = [...container.querySelectorAll("line")];
    expect(lines).toHaveLength(PEOPLE.length);

    // The exact centre may move with the layout; that they converge may not.
    const ends = new Set(lines.map((l) => `${l.getAttribute("x2")},${l.getAttribute("y2")}`));
    expect(ends.size).toBe(1);
  });

  it("keeps every seat inside the frame, so no name is clipped", () => {
    const { container } = renderHero();
    for (const line of container.querySelectorAll("line")) {
      const x = Number(line.getAttribute("x1"));
      const y = Number(line.getAttribute("y1"));
      // Seats carry a label beneath them, so they need room at the edges.
      expect(x).toBeGreaterThan(8);
      expect(x).toBeLessThan(92);
      expect(y).toBeGreaterThan(12);
      expect(y).toBeLessThan(80);
    }
  });

  it("spaces people around the compass rather than stacking them", () => {
    const { container } = renderHero();
    const positions = [...container.querySelectorAll("line")].map(
      (l) => `${l.getAttribute("x1")},${l.getAttribute("y1")}`,
    );
    expect(new Set(positions).size).toBe(PEOPLE.length);
  });

  it("copes with one person without dividing by zero", () => {
    const { container } = renderHero([PEOPLE[0]!]);
    const line = container.querySelector("line");
    expect(Number(line?.getAttribute("x1"))).not.toBeNaN();
    expect(Number(line?.getAttribute("y1"))).not.toBeNaN();
  });

  it("copes with nobody at all", () => {
    expect(() => renderHero([])).not.toThrow();
  });

  it("shows the destination photograph", () => {
    renderHero();
    expect(screen.getByAltText("Mussoorie").getAttribute("src")).toBe("https://e.test/m.jpg");
  });

  /** It is a conversation, not a progress bar. Nothing should imply a task
   *  that fills up or completes. */
  it("says it is live without implying loading", () => {
    renderHero();
    expect(screen.getByText("Talking it over")).toBeDefined();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("hides the decorative idea bubbles from assistive tech", () => {
    const { container } = renderHero();
    const bubbles = [...container.querySelectorAll(".bubble-rise")];
    expect(bubbles.length).toBeGreaterThan(0);
    for (const b of bubbles) expect(b.getAttribute("aria-hidden")).toBe("true");
  });

  it("staggers the motion so nothing moves in lockstep", () => {
    const { container } = renderHero();
    const delays = [...container.querySelectorAll<HTMLElement>(".drift")].map(
      (el) => el.style.animationDelay,
    );
    expect(new Set(delays).size).toBe(PEOPLE.length);
  });
});
