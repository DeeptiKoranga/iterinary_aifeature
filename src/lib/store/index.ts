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

/**
 * Serverless platforms have a read-only filesystem, so the SQLite fallback
 * cannot work there. Detect it up front and say what is actually missing: a
 * forgotten DATABASE_URL otherwise surfaces as `ENOENT: mkdir '/var/task/data'`,
 * which tells nobody anything.
 */
const isServerless = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY,
);

let _store: Store | null = null;

export function store(): Store {
  if (_store) return _store;
  if (!hasPostgres && isServerless) {
    throw new Error(
      "DATABASE_URL is not set. This deployment has a read-only filesystem, so " +
        "the local SQLite fallback cannot be used. Set DATABASE_URL to a Postgres " +
        "connection string in your project's environment variables (Supabase: use " +
        "the transaction pooler on port 6543), then redeploy.",
    );
  }
  _store = hasPostgres ? postgresStore() : sqliteStore();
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
