import {
  cleanInvisibles,
  isMediaPlaceholder,
  matchAuthor,
  matchLine,
  parseTimestamp,
  type ChatFormat,
} from "./formats";

/** One message. Field names match the Make webhook contract, so the payload
 *  needs no mapping layer. `i` is the stable index that AI extraction cites as
 *  evidence. */
export interface ChatMessage {
  i: number;
  author: string;
  /** Raw timestamp exactly as exported. */
  ts: string;
  text: string;
  /** Epoch ms, or null when the timestamp could not be parsed. */
  at: number | null;
  hasMedia: boolean;
}

export interface ParsedChat {
  messages: ChatMessage[];
  /** Distinct authors, sorted, so the roster is deterministic. */
  participants: string[];
  format: ChatFormat;
  /** Lines that looked like chat but had no author — joins, encryption
   *  notices, group renames. Reported so the UI can be honest about what was
   *  skipped rather than silently dropping content. */
  systemLineCount: number;
}

const EMPTY: ParsedChat = {
  messages: [],
  participants: [],
  format: "unknown",
  systemLineCount: 0,
};

/** Guard against a pathological file. 8 MB is far beyond any real export. */
export const MAX_CHARS = 8_000_000;

/**
 * Parses a WhatsApp `.txt` export.
 *
 * Deterministic and free — no LLM is involved here, and none should be. The
 * chat is untrusted input: this function attaches no meaning to message text,
 * it only separates who said what and when.
 */
export function parseChat(input: string): ParsedChat {
  if (!input) return EMPTY;

  const cleaned = cleanInvisibles(input.length > MAX_CHARS ? input.slice(0, MAX_CHARS) : input);
  const lines = cleaned.split(/\r?\n/);

  const messages: ChatMessage[] = [];
  const authors = new Set<string>();
  let format: ChatFormat = "unknown";
  let systemLineCount = 0;
  let current: ChatMessage | null = null;

  const commit = () => {
    if (!current) return;
    current.text = current.text.trim();
    current.hasMedia = isMediaPlaceholder(current.text);
    messages.push(current);
    authors.add(current.author);
    current = null;
  };

  for (const line of lines) {
    const match = matchLine(line);

    if (!match) {
      // A continuation of the message above, or noise before the first one.
      if (current) current.text += `\n${line}`;
      continue;
    }

    if (format === "unknown") format = match.format;

    const authored = matchAuthor(match.rest);
    if (!authored) {
      // A system line ends the previous message but starts nothing.
      commit();
      systemLineCount += 1;
      continue;
    }

    commit();
    current = {
      i: messages.length,
      author: authored.author,
      ts: match.timestamp,
      text: authored.text,
      at: parseTimestamp(match.timestamp),
      hasMedia: false,
    };
  }

  commit();

  if (messages.length === 0) return { ...EMPTY, systemLineCount, format: "unknown" };

  return {
    messages,
    participants: [...authors].sort((a, b) => a.localeCompare(b)),
    format,
    systemLineCount,
  };
}
