// @vitest-environment happy-dom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Import } from "../Import";
import type { Trip } from "../../../types/domain";
const { readChatFile } = vi.hoisted(() => ({ readChatFile: vi.fn() }));
vi.mock("../readChatFile", () => ({ readChatFile }));
vi.mock("../../../components/domain/DestinationSlideshow", () => ({ DestinationSlideshow: () => <h2>A glimpse of Goa</h2> }));
const trip: Trip = { id: "t", name: "Our escape", destination: { name: "Goa", source: "offline" }, dateLabel: "December", phase: "import", imageUrl: "", participants: [{ id: "a", name: "Aanya", role: "host" }], createdAt: 0, updatedAt: 0 };
const chat = { participants: ["Aman", "Kiran"], messages: [], systemLineCount: 0 };

it("keeps host identity mapping before accepting an imported chat", async () => {
  readChatFile.mockResolvedValueOnce({ ok: true, fileName: "chat.txt", chat });
  const onImported = vi.fn();
  render(<Import trip={trip} onImported={onImported} onContinue={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Upload WhatsApp chat"), { target: { files: [new File(["chat"], "chat.txt")] } });
  expect(await screen.findByRole("heading", { name: "Which one is you?" })).toBeDefined();
  expect(onImported).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Aman" }));
  expect(onImported).toHaveBeenCalledWith("chat.txt", chat, "Aman");
});

it("keeps validation errors readable and continuation disabled without an import", async () => {
  readChatFile.mockResolvedValueOnce({ ok: false, reason: "Please use a .txt file" });
  render(<Import trip={trip} onImported={vi.fn()} onContinue={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Upload WhatsApp chat"), { target: { files: [new File(["bad"], "chat.zip")] } });
  expect((await screen.findByRole("alert")).textContent).toContain("Please use a .txt file");
  expect((screen.getByRole("button", { name: "Find everyone’s preferences" }) as HTMLButtonElement).disabled).toBe(true);
});
