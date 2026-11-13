// @vitest-environment happy-dom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PlaceImage } from "../PlaceImage";
import { PlacePlaceholder } from "../PlacePlaceholder";
import { useLayoutEffect } from "react";

it("shows an already complete image when mounted from the browser cache", () => {
  const complete = vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  const width = vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(960);
  try {
    render(<PlaceImage src="/cached.jpg" alt="Already cached" category="place" seed="cached" eager />);
    expect(screen.getByAltText("Already cached").className).toContain("opacity-100");
  } finally { complete.mockRestore(); width.mockRestore(); }
});

it("keeps a cached image visible when it loads before passive effects", () => {
  function CachedImage() {
    useLayoutEffect(() => {
      screen.getByAltText("Cached scene").dispatchEvent(new Event("load"));
    }, []);
    return <PlaceImage src="/cached.jpg" alt="Cached scene" category="place" seed="cached" eager />;
  }
  render(<CachedImage />);
  expect(screen.getByAltText("Cached scene").className).toContain("opacity-100");
});

/**
 * Most places have no photograph — Geoapify supplies none and Wikimedia
 * covers landmarks only — so the no-photo path is the common one, not the
 * edge case.
 */
describe("PlaceImage", () => {
  it("shows a placeholder when there is no photo", () => {
    const { container } = render(
      <PlaceImage alt="Kempty Falls" category="place" seed="kempty-falls" />,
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


it("loads a cafe photo only when visible and shows linked attribution", async () => {
  let enter: IntersectionObserverCallback | undefined;
  const disconnect = vi.fn();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback) { enter = callback; }
    observe() {} disconnect = disconnect;
  });
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true, photo: {
    url: "https://upload.wikimedia.org/cafe.jpg", sourceUrl: "https://commons.wikimedia.org/wiki/File:Cafe.jpg",
    author: "Anita", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  } })));
  vi.stubGlobal("fetch", fetcher);
  try {
    render(<PlaceImage alt="Landour Bakehouse" category="cafe" seed="landour" lat={30.459} lon={78.0951} />);
    expect(fetcher).not.toHaveBeenCalled();
    enter!([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver);
    const img = await screen.findByAltText("Landour Bakehouse");
    fireEvent.load(img);
    const credits = screen.getByText("Photo credits").closest("details")!;
    expect(credits.open).toBe(false);
    fireEvent.click(screen.getByText("Photo credits"));
    expect(credits.open).toBe(true);
    expect(screen.getByRole("link", { name: "View source on Wikimedia Commons" }).getAttribute("href")).toBe("https://commons.wikimedia.org/wiki/File:Cafe.jpg");
    expect(screen.getByText("Anita")).toBeDefined();
    expect(screen.getByRole("link", { name: "CC BY-SA 4.0" }).getAttribute("href")).toBe("https://creativecommons.org/licenses/by-sa/4.0/");
    expect(screen.queryByText("Representative image")).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetcher.mock.calls[0]![1].body)).toEqual({ name: "Landour Bakehouse", lat: 30.459, lon: 78.0951 });
    expect(disconnect).toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});

it("shows a labelled representative photo when Commons fails", async () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  try {
    const { container } = render(<PlaceImage alt="Landour Bakehouse" category="cafe" seed="landour" lat={30.459} lon={78.0951} />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(container.querySelector("img")?.getAttribute("src")).toMatch(/^\/images\/cafe-representative(?:-\d+)?\.jpg$/);
    expect(screen.getByText("Representative image")).toBeDefined();
    expect(screen.queryByAltText("Landour Bakehouse")).toBeNull();
  } finally { vi.unstubAllGlobals(); }
});


it("cancels an in-flight cafe lookup when its card is removed", async () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  let signal: AbortSignal | undefined;
  vi.stubGlobal("fetch", vi.fn((_url, options) => { signal = options.signal; return new Promise(() => {}); }));
  try {
    const { unmount } = render(<PlaceImage alt="Landour Bakehouse" category="cafe" seed="landour" lat={30.459} lon={78.0951} />);
    await waitFor(() => expect(signal).toBeDefined());
    unmount();
    expect(signal!.aborted).toBe(true);
  } finally { vi.unstubAllGlobals(); }
});

it("uses an existing cafe image without another photo lookup", () => {
  const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
  try {
    render(<PlaceImage src="https://example.test/cafe.jpg" alt="Cafe" category="cafe" seed="cafe" lat={30.459} lon={78.0951} />);
    expect(screen.getByAltText("Cafe").getAttribute("src")).toBe("https://example.test/cafe.jpg");
    expect(fetcher).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});


it("replaces a broken Commons image with a labelled representative image", async () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ photo: {
    url: "https://upload.wikimedia.org/gone.jpg", sourceUrl: "https://commons.wikimedia.org/wiki/File:Cafe.jpg",
    author: "Anita", license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  } }))));
  try {
    render(<PlaceImage alt="Cafe One" category="cafe" seed="one" lat={30.459} lon={78.0951} />);
    const actual = await screen.findByAltText("Cafe One");
    fireEvent.error(actual);
    expect(screen.getByAltText("Representative cafe interior").getAttribute("src")).toMatch(/^\/images\/cafe-representative(?:-\d+)?\.jpg$/);
    expect(screen.getByText("Representative image")).toBeDefined();
    fireEvent.error(screen.getByAltText("Representative cafe interior"));
    expect(screen.queryByRole("img")).toBeNull();
  } finally { vi.unstubAllGlobals(); }
});


it("varies fallback photos by venue and keeps the choice stable on rerender", () => {
  const seeds = ["a", "b", "c", "d"];
  const renders = seeds.map((seed) => render(<PlaceImage alt={`Cafe ${seed}`} category="cafe" seed={seed} />));
  const urls = renders.map(({ container }) => container.querySelector("img")!.getAttribute("src"));
  expect(new Set(urls).size).toBe(4);
  renders[0]!.rerender(<PlaceImage alt="Cafe a" category="cafe" seed="a" />);
  expect(renders[0]!.container.querySelector("img")!.getAttribute("src")).toBe(urls[0]);
  for (const { container } of renders) {
    const credits = container.querySelector("details")!;
    expect(credits.open).toBe(false);
    expect(credits.querySelector("summary")!.textContent).toBe("Representative image");
    expect(credits.querySelector("a")!.getAttribute("href")).toMatch(/^https:\/\/commons.wikimedia.org\/wiki\/File:/);
  }
});
