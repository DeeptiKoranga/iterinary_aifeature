import type { Store } from "./types";
import { sqliteStore, sqliteDatabasePath } from "./sqlite";
import { postgresStore } from "./postgres";

export type { Store } from "./types";
export { one } from "./types";

/**
 * Picks the backend. Postgres whenever a connection string is present, which
 * is how Vercel runs; SQLite otherwise, so local development needs no database
 * credential at all.
 */
const hasPostgres = Boolean(
  process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.SUPABASE_DB_URL,
);

let _store: Store | null = null;

export function store(): Store {
  if (!_store) _store = hasPostgres ? postgresStore() : sqliteStore();
  return _store;
}

export function storeKind(): "sqlite" | "postgres" {
  return hasPostgres ? "postgres" : "sqlite";
}

/** Where the local file lives; meaningless under Postgres. */
export function localDatabasePath(): string {
  return sqliteDatabasePath();
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function now(): string {
  return new Date().toISOString();
}
