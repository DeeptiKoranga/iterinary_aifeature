import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Loads .env into process.env for tests that hit a real API. Vitest does not
 *  read .env, and these keys must never be given a VITE_ prefix. */
export function loadEnvFile(): void {
  try {
    const path = fileURLToPath(new URL("../../../.env", import.meta.url));
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
      if (!m?.[1] || process.env[m[1]]) continue;
      process.env[m[1]] = (m[2] ?? "").trim();
    }
  } catch {
    // No .env — tests that need a key will skip.
  }
}
