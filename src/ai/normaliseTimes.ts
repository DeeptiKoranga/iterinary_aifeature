/** Coerces the time formats a model actually produces into HH:MM.
 *
 *  The schema requires HH:MM because the optimizer schedules on it. But
 *  rejecting "10:00 AM" outright throws away a correct answer over its
 *  formatting, and the whole response with it. Normalising first keeps the
 *  strictness where it matters — a sentence still fails — while accepting
 *  the variants a model reasonably returns.
 */

const TIME = /^\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*$/i;

export function normaliseTime(value: unknown): unknown {
  if (typeof value !== "string") return value;

  const m = TIME.exec(value);
  if (!m?.[1]) return value;

  let hour = Number(m[1]);
  const minute = Number(m[2] ?? 0);
  const meridiem = m[3]?.toLowerCase().replace(/\./g, "");

  if (Number.isNaN(hour) || Number.isNaN(minute) || minute > 59) return value;

  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (hour > 23) return value;

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Walks an extraction response and normalises every structured time. Pure:
 *  returns a new object rather than mutating what came off the wire. */
export function normaliseExtractionTimes(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const root = value as Record<string, unknown>;
  const profiles = root["profiles"];
  if (!Array.isArray(profiles)) return value;

  return {
    ...root,
    profiles: profiles.map((profile) => {
      if (!profile || typeof profile !== "object") return profile;
      const p = profile as Record<string, unknown>;
      const items = p["items"];
      if (!Array.isArray(items)) return profile;

      return {
        ...p,
        items: items.map((item) => {
          if (!item || typeof item !== "object") return item;
          const i = item as Record<string, unknown>;
          const structured = i["structured"];
          if (!structured || typeof structured !== "object") return item;

          const s = structured as Record<string, unknown>;
          return {
            ...i,
            structured: {
              ...s,
              ...(s["startTime"] !== undefined
                ? { startTime: normaliseTime(s["startTime"]) }
                : {}),
              ...(s["endTime"] !== undefined ? { endTime: normaliseTime(s["endTime"]) } : {}),
            },
          };
        }),
      };
    }),
  };
}


/**
 * Recovers a time range from the evidence quote.
 *
 * Prompt v2 asks for both ends of a range and the model still often returns
 * only the start. But the quote it cited contains the range in plain text —
 * "remote work on Friday 10 AM to 3 PM" — so the missing end can be read
 * deterministically instead of asking the model again.
 *
 * This is the cheaper and more reliable half of the hard/soft machinery: a
 * constraint with one end is unschedulable, and a regex is more dependable
 * here than a retry.
 */
const RANGE =
  /(\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?)\s*(?:-|–|—|to|until|till)\s*(\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?)/i;

export function recoverTimeRange(quote: string): { start: string; end: string } | null {
  const m = RANGE.exec(quote);
  if (!m?.[1] || !m[2]) return null;

  const rawStart = normaliseTime(m[1]);
  const rawEnd = normaliseTime(m[2]);
  if (typeof rawStart !== "string" || typeof rawEnd !== "string") return null;

  const start: string = rawStart;
  let end: string = rawEnd;
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return null;

  // "10 to 3" means 10:00 to 15:00, not a range that runs backwards. Only
  // infer this when the second value carried no meridiem of its own.
  if (end < start && !/[ap]\.?m\.?/i.test(m[2])) {
    const bumped = normaliseTime(`${m[2]} pm`);
    if (typeof bumped === "string" && bumped > start) end = bumped;
  }
  if (end <= start) return null;

  return { start, end };
}

/** Fills in a half-captured availability window from its own evidence. */
export function completeAvailability(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const root = value as Record<string, unknown>;
  const profiles = root["profiles"];
  if (!Array.isArray(profiles)) return value;

  return {
    ...root,
    profiles: profiles.map((profile) => {
      if (!profile || typeof profile !== "object") return profile;
      const p = profile as Record<string, unknown>;
      const items = p["items"];
      if (!Array.isArray(items)) return profile;

      return {
        ...p,
        items: items.map((item) => {
          if (!item || typeof item !== "object") return item;
          const i = item as Record<string, unknown>;
          if (i["category"] !== "availability") return item;

          const s = (i["structured"] ?? {}) as Record<string, unknown>;
          if (typeof s["startTime"] === "string" && typeof s["endTime"] === "string") return item;

          const evidence = i["evidence"] as { quote?: unknown } | undefined;
          const quote = typeof evidence?.quote === "string" ? evidence.quote : "";
          const recovered = recoverTimeRange(quote);
          if (!recovered) return item;

          return {
            ...i,
            structured: { ...s, startTime: recovered.start, endTime: recovered.end },
          };
        }),
      };
    }),
  };
}
