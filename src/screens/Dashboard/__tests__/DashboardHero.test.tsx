// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DashboardHero } from "../DashboardHero";

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("starts the destination transitions automatically, with pause and resume instead of a Play button", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  // Happy DOM exposes animate(), but does not finish visual animations.
  vi.spyOn(HTMLElement.prototype, "animate").mockReturnValue({ finished: Promise.resolve(), cancel: vi.fn() } as unknown as Animation);
  const view = render(<DashboardHero onCreate={vi.fn()} />);
  expect(screen.getByRole("img", { name: "Spiti Valley, Himachal Pradesh" })).toBeDefined();
  expect(screen.queryByRole("button", { name: /play/i })).toBeNull();
  await act(async () => { await vi.advanceTimersByTimeAsync(4200); });
  expect(screen.getByRole("img", { name: "Munnar, Kerala" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Pause automatic transitions" }));
  await act(async () => { await vi.advanceTimersByTimeAsync(8400); });
  expect(screen.getByRole("img", { name: "Munnar, Kerala" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Resume automatic transitions" }));
  await act(async () => { await vi.advanceTimersByTimeAsync(4200); });
  expect(screen.getByRole("img", { name: "Palolem Beach, Goa" })).toBeDefined();
  view.unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it("respects reduced motion while allowing manual destination choices and trip creation", () => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const onCreate = vi.fn();
  render(<DashboardHero onCreate={onCreate} />);
  act(() => vi.advanceTimersByTime(20000));
  expect(screen.getByRole("img", { name: "Spiti Valley, Himachal Pradesh" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Explore Munnar" }));
  expect(screen.getByRole("img", { name: "Munnar, Kerala" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Make a little escape" }));
  expect(onCreate).toHaveBeenCalledOnce();
});
