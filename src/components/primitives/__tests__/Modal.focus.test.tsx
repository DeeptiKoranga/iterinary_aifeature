// @vitest-environment happy-dom
import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "../Modal";
import { Input } from "../Input";

/**
 * Regression cover for a bug that made the app unusable: typing one letter
 * into a dialog moved focus off the input, so nothing longer than a single
 * character could be entered.
 *
 * The cause was `onClose` sitting in the dependency array of an effect that
 * calls focus(). Callers pass a plain function or an inline arrow, which is a
 * new reference on every render, so the effect re-ran on every keystroke.
 *
 * These tests fail against that version. They are written against behaviour —
 * "can you type a word" — rather than against the implementation, so they
 * still hold if the internals change.
 */

/** A dialog whose onClose is a NEW function every render, which is exactly
 *  what a normal caller does. */
function Harness({ onClose = () => {} }: { onClose?: () => void }) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(true);

  return (
    <Modal
      open={open}
      onClose={() => {
        setOpen(false);
        onClose();
      }}
      title="Plan a new trip"
      footer={<button onClick={() => setOpen(false)}>Cancel</button>}
    >
      <Input label="Trip name" value={value} onChange={(e) => setValue(e.target.value)} />
      <p data-testid="echo">{value}</p>
    </Modal>
  );
}

describe("Modal — typing", () => {
  it("accepts a whole word, not one character", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const input = screen.getByLabelText("Trip name");
    await user.click(input);
    await user.type(input, "Mussoorie Getaway");

    expect((input as HTMLInputElement).value).toBe("Mussoorie Getaway");
    expect(screen.getByTestId("echo").textContent).toBe("Mussoorie Getaway");
  });

  it("keeps focus on the field across many keystrokes", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const input = screen.getByLabelText("Trip name");
    await user.click(input);
    await user.type(input, "Darjeeling in December");

    expect(document.activeElement).toBe(input);
  });

  it("does not lose characters typed in quick succession", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const input = screen.getByLabelText("Trip name") as HTMLInputElement;
    await user.click(input);
    await user.type(input, "abcdefghij");

    expect(input.value).toHaveLength(10);
  });
});

describe("Modal — focus management still works", () => {
  it("moves focus into the dialog when it opens", () => {
    render(<Harness />);
    const dialog = screen.getByRole("dialog");
    expect(document.activeElement).toBe(dialog);
  });

  it("closes on Escape", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Harness onClose={onClose} />);

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("still closes on Escape after the user has typed", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Harness onClose={onClose} />);

    const input = screen.getByLabelText("Trip name");
    await user.click(input);
    await user.type(input, "some text");
    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("locks page scrolling while open and releases it on close", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(document.body.style.overflow).toBe("hidden");

    await user.keyboard("{Escape}");
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  it("is announced as a dialog with its title", () => {
    render(<Harness />);
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("Plan a new trip");
  });
});
