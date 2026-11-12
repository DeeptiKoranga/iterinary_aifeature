import { parseChat, type ParsedChat } from "../../whatsapp/parser";

export const MAX_FILE_BYTES = 8 * 1024 * 1024;

export type ReadResult =
  | { ok: true; fileName: string; chat: ParsedChat }
  | { ok: false; reason: string };

/**
 * Reads and parses a WhatsApp export the user picked.
 *
 * The file is untrusted: its size and type are checked before reading, and the
 * contents are only ever parsed into structure. Nothing leaves the browser —
 * at this milestone there is no network call at all.
 */
export async function readChatFile(file: File): Promise<ReadResult> {
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, reason: "That file is larger than 8 MB. Export the chat without media." };
  }
  if (file.size === 0) {
    return { ok: false, reason: "That file is empty." };
  }
  if (!/\.txt$/i.test(file.name)) {
    return { ok: false, reason: "Pick the .txt file from WhatsApp's export, not a zip or image." };
  }

  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, reason: "That file could not be read. Try exporting the chat again." };
  }

  const chat = parseChat(text);

  if (chat.messages.length === 0) {
    return {
      ok: false,
      reason: "No messages found. This doesn't look like a WhatsApp chat export.",
    };
  }
  if (chat.participants.length < 2) {
    return {
      ok: false,
      reason: "Only one person found in this chat. Export the group conversation instead.",
    };
  }

  return { ok: true, fileName: file.name, chat };
}
