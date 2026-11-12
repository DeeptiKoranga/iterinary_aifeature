import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Loads .env.local then .env into process.env for tests that hit a real API,
 *  matching Vite's precedence. Vitest does not read them, and these keys must
 *  never be given a VITE_ prefix. */
export function loadEnvFile(): void {
  for (const file of [".env.local", ".env"]) {
    try {
      const path = fileURLToPath(new URL(`../../../${file}`, import.meta.url));
      for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
        const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
        if (!m?.[1] || process.env[m[1]]) continue;
        process.env[m[1]] = (m[2] ?? "").trim();
      }
    } catch {
      // File absent — tests that need a key will skip.
    }
  }
}
