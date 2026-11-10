import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";
import type { Store } from "./types";
import { schemaFor } from "./schema";

/**
 * Local development adapter. Synchronous under the hood, presented behind the
 * async Store interface so call sites are identical to Postgres.
 *
 * Not usable on Vercel: serverless filesystems are read-only apart from /tmp,
 * which is wiped between invocations.
 */

/**
 * Anchor storage to the project root, not process.cwd(). The dev server can be
 * launched from a parent directory (`npm --prefix roamly run dev`), and a
 * cwd-relative path then puts the database somewhere nobody expects.
 */
function projectRoot(): string {
  let dir = path.dirname(new URL(import.meta.url).pathname);
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(dir, "package.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

export function sqliteDatabasePath(): string {
  const dir = process.env.ROAMLY_DATA_DIR
    ? path.resolve(process.env.ROAMLY_DATA_DIR)
    : path.join(projectRoot(), "data");
  return path.join(dir, "roamly.db");
}

function isSelect(sql: string): boolean {
  return /^\s*(select|with|pragma)\b/i.test(sql);
}

export function sqliteStore(): Store {
  // Loaded lazily and through createRequire so the native module is never
  // required on a deployment that uses Postgres -- it is an optional
  // dependency and may not be installed there at all.
  const require_ = createRequire(import.meta.url);
  const Database = require_("better-sqlite3") as typeof import("better-sqlite3");

  const file = sqliteDatabasePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(schemaFor("sqlite"));

  const store: Store = {
    kind: "sqlite",
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const stmt = db.prepare(sql);
      if (isSelect(sql)) return stmt.all(...(params as never[])) as T[];
      stmt.run(...(params as never[]));
      return [];
    },
    async exec(sql: string): Promise<void> {
      db.exec(sql);
    },
    async tx<T>(fn: (s: Store) => Promise<T>): Promise<T> {
      // better-sqlite3 transactions are synchronous, so an async callback
      // cannot run inside one. BEGIN/COMMIT manually instead.
      db.exec("BEGIN");
      try {
        const out = await fn(store);
        db.exec("COMMIT");
        return out;
      } catch (err) {
        try {
          db.exec("ROLLBACK");
        } catch {
          /* already rolled back */
        }
        throw err;
      }
    },
    async close(): Promise<void> {
      db.close();
    },
  };

  return store;
}
