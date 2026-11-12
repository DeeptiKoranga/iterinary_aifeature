/** Invite links.
 *
 *  A link opens the trip in the browser that holds it. Trips live in this
 *  browser's IndexedDB, so a link opened elsewhere finds nothing — the join
 *  screen says so plainly rather than failing silently. Making it work across
 *  devices needs shared storage, which is a separate decision.
 *
 *  The hash form is deliberate: it needs no router and no server rewrite
 *  rules, so the same link works on a dev server and on static hosting.
 */

export const JOIN_PREFIX = "#/join/";

export function inviteLinkFor(tripId: string, origin?: string): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/${JOIN_PREFIX}${encodeURIComponent(tripId)}`;
}

/** Reads a trip id out of a location hash, or null if this is not a join link. */
export function tripIdFromHash(hash: string): string | null {
  if (!hash.startsWith(JOIN_PREFIX)) return null;
  const raw = hash.slice(JOIN_PREFIX.length).trim();
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** A readable name for the link, so the UI shows something friendlier than a
 *  raw id while the copied value stays the working URL. */
export function prettyLink(tripName: string, destination: string): string {
  const slug = [destination, tripName]
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `jovi.travel/join/${slug || "trip"}`;
}

const WHATSAPP = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{6,}/;

export function isWhatsappGroupLink(value: string): boolean {
  return WHATSAPP.test(value.trim());
}
