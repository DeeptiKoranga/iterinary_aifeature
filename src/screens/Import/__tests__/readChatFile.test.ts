import { describe, it, expect } from "vitest";
import { readChatFile } from "../readChatFile";

function makeFile(name: string, content: string, size?: number): File {
  const file = new File([content], name, { type: "text/plain" });
  if (size !== undefined) Object.defineProperty(file, "size", { value: size });
  return file;
}

const VALID =
  "[12/11/26, 7:10:02 PM] Aman: Hello everyone\n[12/11/26, 7:11:00 PM] Kiran: Hi there\n";

describe("readChatFile", () => {
  it("accepts a valid group export", async () => {
    const r = await readChatFile(makeFile("chat.txt", VALID));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.chat.messages).toHaveLength(2);
      expect(r.fileName).toBe("chat.txt");
    }
  });

  it("rejects a non-txt file", async () => {
    const r = await readChatFile(makeFile("chat.zip", VALID));
    expect(r.ok).toBe(false);
  });

  it("rejects an empty file", async () => {
    const r = await readChatFile(makeFile("chat.txt", ""));
    expect(r.ok).toBe(false);
  });

  it("rejects a file over the size cap without reading it", async () => {
    const r = await readChatFile(makeFile("chat.txt", VALID, 9 * 1024 * 1024));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("8 MB");
  });

  it("rejects something that is not a chat export", async () => {
    const r = await readChatFile(makeFile("notes.txt", "just some notes\nnothing here\n"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("doesn't look like");
  });

  it("rejects a one-person chat, which cannot be a group", async () => {
    const r = await readChatFile(makeFile("chat.txt", "[12/11/26, 7:10:02 PM] Aman: Solo\n"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("Only one person");
  });
});
