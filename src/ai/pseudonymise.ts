/** Replaces participant names before anything leaves the browser.
 *
 *  Google's terms say not to submit personal information on the unpaid tier,
 *  and that human reviewers may read API input. Names are the most directly
 *  identifying part of a chat, and they are also the part we least need the
 *  model to see — it only has to tell people apart, not know who they are.
 *
 *  This is a reduction, not a fix: schedules, dietary and mobility details
 *  still go in the prompt. See m5-provider-notes.md.
 */

export interface Pseudonymiser {
  /** Real name → placeholder. Unknown names pass through unchanged. */
  encode(name: string): string;
  /** Placeholder → real name. Unknown placeholders pass through unchanged. */
  decode(name: string): string;
  /** The placeholders, in roster order. */
  placeholders(): string[];
  /** Rewrites any placeholder appearing inside free text back to a real name. */
  decodeText(text: string): string;
}

export function makePseudonymiser(participants: string[]): Pseudonymiser {
  const toFake = new Map<string, string>();
  const toReal = new Map<string, string>();

  participants.forEach((name, i) => {
    const placeholder = `P${i + 1}`;
    toFake.set(name, placeholder);
    toReal.set(placeholder, name);
  });

  return {
    encode: (name) => toFake.get(name) ?? name,
    decode: (name) => toReal.get(name) ?? name,
    placeholders: () => [...toReal.keys()],
    decodeText: (text) => {
      if (toReal.size === 0) return text;
      // Whole-token matches only, so "P1" inside "P10" or "SP1" is untouched.
      return text.replace(/\bP(\d+)\b/g, (match) => toReal.get(match) ?? match);
    },
  };
}

/** Replaces every occurrence of a real name in message text. Longest names
 *  first, so "Ravi Kumar" is replaced before "Ravi". */
export function encodeMessages<T extends { author: string; text: string }>(
  messages: T[],
  p: Pseudonymiser,
  participants: string[],
): T[] {
  const ordered = [...participants].sort((a, b) => b.length - a.length);

  return messages.map((m) => ({
    ...m,
    author: p.encode(m.author),
    text: ordered.reduce(
      (text, name) =>
        text.replace(new RegExp(`\\b${escapeRegex(name)}\\b`, "gi"), p.encode(name)),
      m.text,
    ),
  }));
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
