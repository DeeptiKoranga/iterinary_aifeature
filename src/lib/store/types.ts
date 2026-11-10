/**
 * Storage seam (spec §22 names Supabase Postgres; SQLite was a local stand-in).
 *
 * Everything above this interface speaks one SQL dialect with `?` placeholders.
 * The adapters translate. Nothing in the pipeline, validator or UI knows which
 * database is answering, which is what lets the same code run locally against a
 * file and on Vercel against Postgres.
 */
export type StoreKind = "sqlite" | "postgres";

export interface Store {
  readonly kind: StoreKind;
  /** Rows for a SELECT, or an empty array for a write. `?` placeholders. */
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Multi-statement DDL. */
  exec(sql: string): Promise<void>;
  /** Runs `fn` inside a transaction. */
  tx<T>(fn: (s: Store) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Convenience: first row, or undefined. */
export async function one<T>(
  s: Store,
  sql: string,
  params?: unknown[],
): Promise<T | undefined> {
  const rows = await s.query<T>(sql, params);
  return rows[0];
}
