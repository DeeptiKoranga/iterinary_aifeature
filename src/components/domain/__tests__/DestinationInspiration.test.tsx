// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DestinationInspiration } from "../DestinationInspiration";
import type { PlacePhoto } from "../../../places/photos";
import type { Trip } from "../../../types/domain";

const { fetchPhotos } = vi.hoisted(() => ({ fetchPhotos: vi.fn() }));
vi.mock("../../../places/photos", async (original) => ({ ...await original<typeof import("../../../places/photos")>(), fetchPhotos }));
const trip = (name: string): Trip => ({ id: name, name, destination: { name, source: "offline" }, phase: "brainstorm", participants: [], dateLabel: "November", imageUrl: "stock.jpg", createdAt: 0, updatedAt: 0 });
afterEach(() => vi.clearAllMocks());

it("shows discussion prompts immediately, then credited named photos; reuses requests", async () => {
  let finish!: (photos: Map<string, PlacePhoto>) => void;
  fetchPhotos.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const view = render(<DestinationInspiration trip={trip("Goa")} />);
  expect(screen.getByRole("heading", { name: "Explore Goa" })).toBeDefined();
  for (const category of ["Wildlife & nature", "Adventure", "Famous sights"]) expect(screen.getByText(category)).toBeDefined();
  expect(screen.getByText(/Would the group enjoy/)).toBeDefined();
  expect(view.container.querySelectorAll("img")).toHaveLength(0);
  finish(new Map([["bondla wildlife sanctuary", { query: "Bondla Wildlife Sanctuary", url: "https://example.test/bondla.jpg", attribution: "Bondla credit" }]]));
  const photo = await screen.findByAltText("Bondla Wildlife Sanctuary");
  fireEvent.load(photo);
  expect(screen.getByText("Bondla credit")).toBeDefined();
  fireEvent.error(photo);
  expect(screen.queryByAltText("Bondla Wildlife Sanctuary")).toBeNull();
  view.unmount();
  render(<DestinationInspiration trip={trip("Goa")} />);
  await waitFor(() => expect(screen.getByAltText("Bondla Wildlife Sanctuary")).toBeDefined());
  expect(fetchPhotos).toHaveBeenCalledTimes(1);
});

it("keeps useful generic prompts when a destination has no curated places or photos", async () => {
  fetchPhotos.mockResolvedValueOnce(new Map());
  render(<DestinationInspiration trip={trip("Unknown destination")} />);
  expect(screen.getByRole("heading", { name: "Explore Unknown destination" })).toBeDefined();
  expect(screen.getByText(/Which local landmarks/)).toBeDefined();
  await waitFor(() => expect(fetchPhotos).toHaveBeenCalledWith(["Unknown destination"]));
  expect(screen.queryByAltText(/stock/)).toBeNull();
});

it("ignores old destination responses and survives photo service failure", async () => {
  let finish!: (photos: Map<string, PlacePhoto>) => void;
  fetchPhotos.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  fetchPhotos.mockRejectedValueOnce(new Error("offline"));
  const view = render(<DestinationInspiration trip={trip("Old destination")} />);
  view.rerender(<DestinationInspiration trip={trip("New destination")} />);
  finish(new Map([["old destination", { query: "Old destination", url: "old.jpg", attribution: "Old credit" }]]));
  await waitFor(() => expect(fetchPhotos).toHaveBeenCalledTimes(2));
  expect(screen.getByRole("heading", { name: "Explore New destination" })).toBeDefined();
  expect(screen.queryByAltText("Old destination")).toBeNull();
});
