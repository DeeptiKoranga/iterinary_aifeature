/** WhatsApp export format handling.
 *
 *  Exports vary by platform and locale: iOS brackets the timestamp, Android
 *  separates it with " - "; times are 12- or 24-hour; dates are 2- or 4-digit
 *  years. All regexes here are bounded — the file is untrusted input, so no
 *  pattern may allow catastrophic backtracking.
 */

export type ChatFormat = "bracketed" | "dash" | "unknown";

/** `[12/11/26, 7:10:02 PM] rest` */
const BRACKETED = /^\[([^\]]{1,40})\]\s?(.{0,10000})$/;

/** `12/11/26, 7:10 PM - rest` */
const DASH =
  /^(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap]\.?[Mm]\.?)?)\s-\s(.{0,10000})$/;

/** `Author: text`. The author bound is deliberate: a long run of text before a
 *  colon is prose, not a name, and must not become a participant. */
const AUTHOR = /^([^:\n]{1,60}):\s?([\s\S]*)$/;

const MEDIA = /^(?:‎)?(?:<Media omitted>|image omitted|video omitted|audio omitted|sticker omitted|document omitted|GIF omitted|Media omitted)$/i;

export interface LineMatch {
  timestamp: string;
  rest: string;
  format: Exclude<ChatFormat, "unknown">;
}

/** Returns the timestamp and remainder if this line starts a message. */
export function matchLine(line: string): LineMatch | null {
  const bracketed = BRACKETED.exec(line);
  if (bracketed?.[1] !== undefined && bracketed[2] !== undefined) {
    return { timestamp: bracketed[1], rest: bracketed[2], format: "bracketed" };
  }

  const dash = DASH.exec(line);
  if (dash?.[1] !== undefined && dash[2] !== undefined) {
    return { timestamp: dash[1], rest: dash[2], format: "dash" };
  }

  return null;
}

export interface AuthorMatch {
  author: string;
  text: string;
}

/** Splits `Author: text`. Returns null for system lines, which have no author. */
export function matchAuthor(rest: string): AuthorMatch | null {
  const m = AUTHOR.exec(rest);
  if (m?.[1] === undefined || m[2] === undefined) return null;

  const author = m[1].trim();
  if (!author) return null;

  return { author, text: m[2] };
}

export function isMediaPlaceholder(text: string): boolean {
  return MEDIA.test(text.trim());
}

/** Removes a BOM and the LTR/RTL marks iOS sprinkles through exports. */
export function cleanInvisibles(input: string): string {
  return input.replace(/^﻿/, "").replace(/[‎‏]/g, "");
}

/**
 * Parses a WhatsApp timestamp to epoch milliseconds, or null.
 *
 * Date order is genuinely ambiguous: `12/11/26` is 12 November in most of the
 * world and 11 December in the US. When the first component is >12 it must be
 * the day; otherwise we assume day-first, which matches the Indian exports
 * this product targets. Nothing downstream depends on the absolute date — the
 * optimizer works from logistics the host enters — so an ambiguous guess here
 * is recorded rather than relied upon.
 */
export function parseTimestamp(raw: string, dayFirst = true): number | null {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4}),?\s(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s?([APap])\.?[Mm]\.?)?$/.exec(
    raw.trim(),
  );
  if (!m) return null;

  const [, aRaw, bRaw, yRaw, hRaw, minRaw, secRaw, meridiem] = m;
  if (!aRaw || !bRaw || !yRaw || !hRaw || !minRaw) return null;

  const a = Number(aRaw);
  const b = Number(bRaw);
  let day: number;
  let month: number;

  if (a > 12) {
    day = a;
    month = b;
  } else if (b > 12) {
    month = a;
    day = b;
  } else {
    day = dayFirst ? a : b;
    month = dayFirst ? b : a;
  }

  let year = Number(yRaw);
  if (year < 100) year += 2000;

  let hour = Number(hRaw);
  if (meridiem) {
    const pm = meridiem.toLowerCase() === "p";
    if (hour === 12) hour = pm ? 12 : 0;
    else if (pm) hour += 12;
  }

  const date = new Date(year, month - 1, day, hour, Number(minRaw), Number(secRaw ?? 0));
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}
