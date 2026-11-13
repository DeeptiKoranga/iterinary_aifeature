// @vitest-environment happy-dom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DestinationSlideshow } from "../DestinationSlideshow";
import type { Trip } from "../../../types/domain";
const { fetchPhotos } = vi.hoisted(() => ({ fetchPhotos: vi.fn() }));
vi.mock("../../../places/photos", async (original) => ({ ...await original<typeof import("../../../places/photos")>(), fetchPhotos }));
const trip = (name: string): Trip => ({ id: name, name, destination: { name, source: "offline" }, phase: "invite", participants: [], dateLabel: "December", imageUrl: "stock.jpg", createdAt: 0, updatedAt: 0 });
const photo = (name: string) => [name.toLowerCase(), { query: name, url: `https://example.test/${encodeURIComponent(name)}.jpg`, attribution: `${name} credit` }] as const;
beforeEach(() => { fetchPhotos.mockReset().mockResolvedValue(new Map()); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

it("shows a large destination preview with navigation and no discussion cards", async () => {
  fetchPhotos.mockResolvedValueOnce(new Map([photo("Udaipur"), photo("Fateh Sagar Lake"), photo("City Palace, Udaipur")]));
  const view = render(<DestinationSlideshow trip={trip("Udaipur")} />);
  expect(await screen.findByAltText("Udaipur")).toBeDefined();
  // Flush the async photo source effect before simulating the browser's load.
  await act(async () => {});
  expect(screen.queryByText("Wildlife & nature")).toBeNull();
  expect(screen.queryByText(/Would the group enjoy/)).toBeNull();
  fireEvent.load(screen.getByAltText("Udaipur"));
  expect(screen.getByText("Udaipur credit")).toBeDefined();
  expect(screen.getByRole("button", { name: "Show City Palace, Udaipur photo" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Next photo" }));
  expect(screen.getByAltText("Fateh Sagar Lake")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Previous photo" }));
  expect(screen.getByAltText("Udaipur")).toBeDefined();
  vi.useFakeTimers();
  // Restart autoplay with the fake clock installed.
  fireEvent.click(screen.getByRole("button", { name: "Pause slideshow" }));
  fireEvent.click(screen.getByRole("button", { name: "Play slideshow" }));
  act(() => vi.advanceTimersByTime(7000));
  expect(screen.getByAltText("Fateh Sagar Lake")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Pause slideshow" }));
  act(() => vi.advanceTimersByTime(14000));
  expect(screen.getByAltText("Fateh Sagar Lake")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Show City Palace, Udaipur photo" }));
  expect(screen.getByAltText("City Palace, Udaipur")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Play slideshow" }));
  expect(vi.getTimerCount()).toBe(1);
  view.unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it("starts paused for reduced motion and keeps missing photos from making an empty screen", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  fetchPhotos.mockResolvedValueOnce(new Map([photo("Goa"), photo("Fort Aguada")]));
  render(<DestinationSlideshow trip={trip("Goa")} />);
  expect(await screen.findByAltText("Goa")).toBeDefined();
  expect(screen.getByRole("button", { name: "Play slideshow" })).toBeDefined();
  fireEvent.error(screen.getByAltText("Goa"));
  expect(screen.getByRole("heading", { name: "A glimpse of Goa" })).toBeDefined();
  expect(screen.getByRole("button", { name: "Next photo" })).toBeDefined();
});

it("ignores old photos when the destination changes and handles offline lookup", async () => {
  let finish!: (value: Map<string, unknown>) => void;
  fetchPhotos.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  fetchPhotos.mockRejectedValueOnce(new Error("offline"));
  const view = render(<DestinationSlideshow trip={trip("First destination")} />);
  await waitFor(() => expect(fetchPhotos).toHaveBeenCalledTimes(1));
  view.rerender(<DestinationSlideshow trip={trip("Second destination")} />);
  finish(new Map([photo("First destination")]));
  await waitFor(() => expect(fetchPhotos).toHaveBeenCalledTimes(2));
  expect(screen.queryByAltText("First destination")).toBeNull();
  expect(screen.getByRole("heading", { name: "A glimpse of Second destination" })).toBeDefined();
  expect(screen.queryByRole("button", { name: "Next photo" })).toBeNull();
});

it("offers every available landmark, batches lookup and prioritises named chat places", async () => {
  const chatPlaces = Array.from({ length: 14 }, (_, i) => `Chat landmark ${i}`);
  fetchPhotos.mockImplementation(async (names: string[]) => new Map(names.map(photo)));
  const view = render(<DestinationSlideshow trip={trip("Goa")} placeNames={chatPlaces} />);
  expect(await screen.findByAltText(chatPlaces[0]!)).toBeDefined();
  await waitFor(() => expect(screen.getByRole("button", { name: "Show Salim Ali Bird Sanctuary photo" })).toBeDefined());
  const requested = fetchPhotos.mock.calls.flatMap(([names]) => names as string[]);
  expect(requested).toEqual(expect.arrayContaining(["Dudhsagar Falls", "Chapora Fort", "Basilica of Bom Jesus", "Se Cathedral", "Baga Beach", "Calangute Beach", "Anjuna Beach", "Palolem Beach", "Salim Ali Bird Sanctuary", ...chatPlaces]));
  expect(screen.getByRole("button", { name: "Show Fort Aguada photo" })).toBeDefined();
  expect(fetchPhotos.mock.calls.every(([names]) => names.length <= 12)).toBe(true);
  expect(screen.getAllByRole("button", { name: /^Show .+ photo$/ }).length).toBeGreaterThan(10);
  fireEvent.click(screen.getByRole("button", { name: "Show Chapora Fort photo" }));
  expect(screen.getByAltText("Chapora Fort")).toBeDefined();
  view.rerender(<DestinationSlideshow trip={trip("Goa")} placeNames={[...chatPlaces]} />);
  expect(screen.getByAltText("Chapora Fort")).toBeDefined();
  const count = fetchPhotos.mock.calls.length;
  view.unmount();
  render(<DestinationSlideshow trip={{ ...trip("Goa"), phase: "logistics" }} placeNames={chatPlaces} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Next photo" })).toBeDefined());
  expect(screen.queryByAltText(chatPlaces[0]!)).toBeNull();
  expect(fetchPhotos).toHaveBeenCalledTimes(count);
});

it("includes accurately captioned Rajasthan scenery beyond Udaipur", async () => {
  fetchPhotos.mockImplementation(async (names: string[]) => new Map(names.map(photo)));
  render(<DestinationSlideshow trip={{ ...trip("Udaipur"), phase: "itinerary" }} />);
  const button = await screen.findByRole("button", { name: "Show Hawa Mahal, Jaipur photo" });
  fireEvent.click(button);
  expect(screen.getByAltText("Hawa Mahal, Jaipur")).toBeDefined();
  expect(screen.getByText("Inspiration from Rajasthan")).toBeDefined();
  expect(screen.getByRole("button", { name: "Show Lake Pichola photo" })).toBeDefined();
});

it("reuses pending requests between galleries and keeps unknown destinations accurate", async () => {
  let finish!: (value: Map<string, ReturnType<typeof photo>[1]>) => void;
  fetchPhotos.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  render(<><DestinationSlideshow trip={trip("Unmapped destination")} /><DestinationSlideshow trip={trip("Unmapped destination")} /></>);
  await waitFor(() => expect(fetchPhotos).toHaveBeenCalledTimes(1));
  expect(fetchPhotos).toHaveBeenCalledWith(["Unmapped destination"]);
  await act(async () => { finish(new Map([photo("Unmapped destination")])); });
  expect(screen.getAllByAltText("Unmapped destination")).toHaveLength(2);
});

it("waits for a photo batch to finish before starting the next one", async () => {
  let finish!: (value: Map<string, ReturnType<typeof photo>[1]>) => void;
  fetchPhotos.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  fetchPhotos.mockImplementation(async (names: string[]) => new Map(names.map(photo)));
  render(<DestinationSlideshow trip={trip("Serial destination")} placeNames={Array.from({ length: 13 }, (_, i) => `Serial sight ${i}`)} />);
  await waitFor(() => expect(fetchPhotos).toHaveBeenCalled());
  expect(fetchPhotos).toHaveBeenCalledTimes(1);
  await act(async () => { finish(new Map([photo("Serial sight 0")])); });
  await waitFor(() => expect(fetchPhotos).toHaveBeenCalledTimes(2));
  expect(screen.getByAltText("Serial sight 0")).toBeDefined();
});

it.each([
  ["Mussoorie", "Uttarakhand", "Valley of Flowers National Park"],
  ["Rishikesh", "Uttarakhand", "Valley of Flowers National Park"],
  ["Manali", "Himachal Pradesh", "Spiti Valley"],
  ["Shimla", "Himachal Pradesh", "Spiti Valley"],
  ["Hyderabad", "Telangana", "Ramappa Temple"],
  ["Jaipur", "Rajasthan", "Jaisalmer Fort"],
  ["Udaipur", "Rajasthan", "Jaisalmer Fort"],
  ["Kochi", "Kerala", "Vembanad Lake"],
  ["Munnar", "Kerala", "Vembanad Lake"],
  ["Darjeeling", "West Bengal", "Sundarbans National Park"],
  ["Puducherry", "Puducherry", "Promenade Beach, Puducherry"],
  ["Bengaluru", "Karnataka", "Hampi"],
  ["Mumbai", "Maharashtra", "Ajanta Caves"],
  ["Delhi", "Delhi", "Lotus Temple, Delhi"],
  ["Goa", "Goa", "Palolem Beach"],
  ["Mussoorie, Uttarakhand", "Uttarakhand", "Valley of Flowers National Park"],
  ["Himachal Pradesh", "Himachal Pradesh", "Spiti Valley"],
])("shows regional inspiration for %s", async (destination, region, sight) => {
  fetchPhotos.mockImplementation(async (names: string[]) => new Map(names.map(photo)));
  render(<DestinationSlideshow trip={trip(destination)} />);
  expect(await screen.findByText(`Inspiration from ${region}`)).toBeDefined();
  expect(await screen.findByRole("button", { name: `Show ${sight} photo` })).toBeDefined();
});

it("does not apply Indian regional photos to a different country's namesake city", async () => {
  fetchPhotos.mockImplementation(async (names: string[]) => new Map(names.map(photo)));
  render(<DestinationSlideshow trip={trip("Hyderabad, Pakistan")} />);
  await waitFor(() => expect(fetchPhotos).toHaveBeenCalledWith(["Hyderabad, Pakistan"]));
  expect(screen.queryByText("Inspiration from Telangana")).toBeNull();
});

it("shows early batches while later photos are pending and ignores stale destination results", async () => {
  let finish!: (value: Map<string, ReturnType<typeof photo>[1]>) => void;
  fetchPhotos.mockImplementationOnce(async (names: string[]) => new Map(names.map(photo)));
  fetchPhotos.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const placeNames = Array.from({ length: 13 }, (_, i) => `Early landmark ${i}`);
  const view = render(<DestinationSlideshow trip={trip("New destination")} placeNames={placeNames} />);
  expect(await screen.findByAltText(placeNames[0]!)).toBeDefined();
  expect(screen.queryByRole("button", { name: "Show Early landmark 12 photo" })).toBeNull();
  fetchPhotos.mockRejectedValueOnce(new Error("offline"));
  view.rerender(<DestinationSlideshow trip={trip("Offline destination")} />);
  await act(async () => { finish(new Map([photo("Early landmark 12")])); });
  expect(screen.queryByAltText(placeNames[0]!)).toBeNull();
  expect(screen.queryByRole("button", { name: "Next photo" })).toBeNull();
  expect(screen.getByText("Your destination preview will appear here when photos are available")).toBeDefined();
});
