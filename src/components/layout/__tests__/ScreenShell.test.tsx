// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { ScreenShell } from "../ScreenShell";

it("opens a new screen at the top without resetting scroll during form edits", () => {
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const view = render(<ScreenShell><h1>A new trip screen</h1></ScreenShell>);
  expect(scroll).toHaveBeenCalledWith(0, 0);
  view.rerender(<ScreenShell><h1>Updated form values</h1></ScreenShell>);
  expect(scroll).toHaveBeenCalledTimes(1);
  scroll.mockRestore();
});
