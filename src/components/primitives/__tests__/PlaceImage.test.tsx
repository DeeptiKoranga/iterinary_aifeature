// @vitest-environment happy-dom
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PlaceImage } from "../PlaceImage";
import { PlacePlaceholder } from "../PlacePlaceholder";

/**
 * Most places have no photograph — Geoapify supplies none and Wikimedia
 * covers landmarks only — so the no-photo path is the common one, not the
 * edge case.
 */
describe("PlaceImage", () => {
  it("shows a placeholder when there is no photo", () => {
    const { container } = render(
      <PlaceImage alt="Landour Bakehouse" category="cafe" seed="landour-bakehouse" />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("renders the photo when there is one", () => {
    render(
      <PlaceImage
        src="https://example.test/kempty.jpg"
        alt="Kempty Falls"
        category="place"
        seed="kempty"
      />,
    );
    expect(screen.getByAltText("Kempty Falls").getAttribute("src")).toBe(
      "https://example.test/kempty.jpg",
    );
  });

  it("holds a placeholder underneath until the photo paints, so nothing flashes", () => {
    const { container } = render(
      <PlaceImage src="https://example.test/a.jpg" alt="A" category="place" seed="a" />,
    );
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("credits the photo once it has loaded", () => {
    render(
      <PlaceImage
        src="https://example.test/a.jpg"
        alt="Charminar"
        category="place"
        seed="charminar"
        attribution="Charminar · Wikimedia"
      />,
    );
    fireEvent.load(screen.getByAltText("Charminar"));
    expect(screen.queryByText("Charminar · Wikimedia")).not.toBeNull();
  });

  it("falls back to the placeholder if the photo fails rather than showing a broken image", () => {
    const { container } = render(
      <PlaceImage src="https://example.test/gone.jpg" alt="Gone" category="place" seed="gone" />,
    );
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("loads eagerly only when asked", () => {
    const { container, rerender } = render(
      <PlaceImage src="https://e.test/a.jpg" alt="A" category="place" seed="a" />,
    );
    expect(container.querySelector("img")?.getAttribute("loading")).toBe("lazy");

    rerender(<PlaceImage src="https://e.test/a.jpg" alt="A" category="place" seed="a" eager />);
    expect(container.querySelector("img")?.getAttribute("loading")).toBe("eager");
  });
});

describe("PlacePlaceholder", () => {
  it("is stable for the same place", () => {
    const a = render(<PlacePlaceholder category="place" seed="kempty" />);
    const b = render(<PlacePlaceholder category="place" seed="kempty" />);
    expect(a.container.innerHTML).toBe(b.container.innerHTML);
  });

  it("varies between places, so a grid is not one repeated tile", () => {
    const seeds = ["kempty", "mall-road", "landour", "gun-hill", "company-garden"];
    const marks = seeds.map(
      (s) => render(<PlacePlaceholder category="place" seed={s} />).container.innerHTML,
    );
    expect(new Set(marks).size).toBeGreaterThan(1);
  });

  it("uses a different mark for a café than for a viewpoint", () => {
    const cafe = render(<PlacePlaceholder category="cafe" seed="x" />).container.innerHTML;
    const place = render(<PlacePlaceholder category="place" seed="x" />).container.innerHTML;
    expect(cafe).not.toBe(place);
  });

  it("is hidden from assistive tech, being decoration", () => {
    const { container } = render(<PlacePlaceholder category="place" seed="x" />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  });
});
