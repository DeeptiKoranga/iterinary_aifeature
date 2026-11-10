import postgres from "postgres";
import type { Store } from "./types";
import { schemaFor, toDialect } from "./schema";

/**
 * Supabase Postgres adapter -- the database the spec names in PART H §22.
 *
 * Serverless notes that matter in production:
 *  - Use the Supabase *transaction pooler* URL (port 6543). Serverless
 *    functions open many short-lived connections and would otherwise exhaust
 *    Postgres' connection limit.
 *  - `prepare: false` is required behind a transaction pooler, which cannot
 *    carry prepared statements across pooled connections.
 *  - One connection per function instance is plenty; the pooler does the rest.
 */

let _sql: postgres.Sql | null = null;
let _ready: Promise<void> | null = null;

function connectionString(): string {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL ||
    "";
  if (!url) throw new Error("DATABASE_URL is not set.");
  return url;
}

function client(): postgres.Sql {
  if (_sql) return _sql;
  _sql = postgres(connectionString(), {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false,
    ssl: "require",
  });
  return _sql;
}

export function postgresStore(): Store {
  const sql = client();

  const run = async <T>(text: string, params: unknown[]): Promise<T[]> => {
    const rows = await sql.unsafe(toDialect(text, "postgres"), params as never[]);
    return rows as unknown as T[];
  };

  const store: Store = {
    kind: "postgres",
    async query<T>(text: string, params: unknown[] = []): Promise<T[]> {
      await ensureSchema();
      return run<T>(text, params);
    },
    async exec(text: string): Promise<void> {
      await sql.unsafe(text);
    },
    async tx<T>(fn: (s: Store) => Promise<T>): Promise<T> {
      await ensureSchema();
      return sql.begin(async (tx) => {
        const scoped: Store = {
          kind: "postgres",
          async query<U>(text: string, params: unknown[] = []): Promise<U[]> {
            const rows = await tx.unsafe(toDialect(text, "postgres"), params as never[]);
            return rows as unknown as U[];
          },
          async exec(text: string) {
            await tx.unsafe(text);
          },
          tx: async (inner) => inner(scoped),
          close: async () => {},
        };
        return fn(scoped);
      }) as Promise<T>;
    },
    async close(): Promise<void> {
      await sql.end({ timeout: 5 });
      _sql = null;
      _ready = null;
    },
  };

  /** Create tables once per process, not on every query. */
  function ensureSchema(): Promise<void> {
    if (!_ready) {
      _ready = (async () => {
        await sql.unsafe(schemaFor("postgres"));
      })().catch((err) => {
        _ready = null;
        throw err;
      });
    }
    return _ready;
  }

  return store;
}
