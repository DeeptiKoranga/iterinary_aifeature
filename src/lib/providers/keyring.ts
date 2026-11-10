/**
 * Credential rotation, as its own module (spec §7.3: each concern separately
 * debuggable and replaceable; §22-23: credentials stay server-side).
 *
 * Free-tier quota is metered per account AND per model, and web-search
 * grounding carries its own separate daily cap. A keyring lets several free
 * accounts back one pipeline: when a key is exhausted for a given purpose it is
 * put on cooldown and the next key takes over.
 *
 * This module knows nothing about Gemini, HTTP or prompts. It is a scheduler
 * over opaque credential strings, which is what makes it unit-testable with no
 * network and swappable for any provider.
 */

export type Purpose = "model" | "grounding";

type KeyState = {
  key: string;
  label: string;
  /** Epoch ms until which this key is considered spent, per purpose. */
  cooldownUntil: Record<Purpose, number>;
};

/** A spent daily quota is not worth retrying for a long while. */
export const DEFAULT_COOLDOWN_MS = 15 * 60 * 1000;

export class Keyring {
  private states: KeyState[];
  private cursor = 0;

  constructor(
    keys: string[],
    private cooldownMs: number = DEFAULT_COOLDOWN_MS,
    private now: () => number = Date.now,
  ) {
    const unique = [...new Set(keys.map((k) => k.trim()).filter(Boolean))];
    if (unique.length === 0) throw new Error("Keyring needs at least one key.");
    this.states = unique.map((key, i) => ({
      key,
      // Never log or expose a key; a label is what appears in telemetry.
      label: `key${i + 1}`,
      cooldownUntil: { model: 0, grounding: 0 },
    }));
  }

  get size(): number {
    return this.states.length;
  }

  /**
   * Keys currently usable for `purpose`, starting after the last one handed
   * out, so load spreads instead of hammering the first key.
   */
  available(purpose: Purpose): { key: string; label: string }[] {
    const t = this.now();
    const ordered = [
      ...this.states.slice(this.cursor),
      ...this.states.slice(0, this.cursor),
    ];
    return ordered
      .filter((s) => s.cooldownUntil[purpose] <= t)
      .map((s) => ({ key: s.key, label: s.label }));
  }

  /** Marks a key as spent for a purpose, so later calls skip it. */
  markExhausted(key: string, purpose: Purpose): void {
    const s = this.states.find((x) => x.key === key);
    if (!s) return;
    s.cooldownUntil[purpose] = this.now() + this.cooldownMs;
    this.cursor = (this.states.indexOf(s) + 1) % this.states.length;
  }

  /** Records a success so the next request starts at the following key. */
  markUsed(key: string): void {
    const i = this.states.findIndex((x) => x.key === key);
    if (i >= 0) this.cursor = (i + 1) % this.states.length;
  }

  /** Telemetry-safe snapshot. Never includes key material. */
  status(): { label: string; model: boolean; grounding: boolean }[] {
    const t = this.now();
    return this.states.map((s) => ({
      label: s.label,
      model: s.cooldownUntil.model <= t,
      grounding: s.cooldownUntil.grounding <= t,
    }));
  }
}

/** Reads keys from env: GEMINI_API_KEY plus optional comma-separated GEMINI_API_KEYS. */
export function keysFromEnv(): string[] {
  const single = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
  const many = process.env.GEMINI_API_KEYS || "";
  return [single, ...many.split(",")].map((k) => k.trim()).filter(Boolean);
}
