/** Cache key for an AI call: prompt version plus a hash of the input.
 *
 *  Canonical JSON matters here. Two semantically identical inputs that differ
 *  only in key order or whitespace would otherwise miss the cache and spend a
 *  call for nothing.
 */

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;

  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
}

/** FNV-1a, 64-bit, as two 32-bit halves. Not cryptographic — this only needs
 *  to be stable and collision-resistant enough for a local cache. */
export function hashInput(value: unknown): string {
  const text = canonical(value);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;

  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }

  return h1.toString(36) + h2.toString(36);
}

export function aiCacheKey(promptVersion: string, input: unknown): string {
  return `${promptVersion}:${hashInput(input)}`;
}

export { canonical };
