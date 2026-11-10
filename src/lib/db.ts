import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

/**
 * Anchor storage to the project root, not process.cwd().
 *
 * The dev server can be launched from a parent directory (e.g.
 * `npm --prefix roamly run dev`), and a cwd-relative path then puts the
 * database somewhere nobody expects -- or nowhere at all. Walk up from this
 * module until the directory holding package.json is found.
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

const DB_DIR = process.env.ROAMLY_DATA_DIR
  ? path.resolve(process.env.ROAMLY_DATA_DIR)
  : path.join(projectRoot(), "data");
const DB_PATH = path.join(DB_DIR, "roamly.db");

/** Exposed so tooling reads the same file the server writes. */
export const DATABASE_PATH = DB_PATH;

let _db: Database.Database | null = null;

/**
 * Schema mirrors PART J of the spec. Swapping to Supabase Postgres later means
 * replacing this file only -- nothing above the repo layer knows about SQLite.
 */
const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  destination TEXT NOT NULL,
  raw_description TEXT,
  start_date TEXT,
  duration_days INTEGER,
  group_size INTEGER,
  budget_total REAL,
  currency TEXT NOT NULL DEFAULT 'INR',
  travel_pace TEXT,
  clarifications_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'setup',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trip_members (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS preferences (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES trip_members(id) ON DELETE CASCADE,
  raw_text TEXT NOT NULL,
  extracted_json TEXT NOT NULL,
  confirmed INTEGER NOT NULL DEFAULT 0,
  is_private INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  destination TEXT NOT NULL,
  category TEXT,
  description TEXT,
  latitude REAL,
  longitude REAL,
  estimated_duration_minutes INTEGER,
  cost_min REAL,
  cost_max REAL,
  currency TEXT NOT NULL DEFAULT 'INR',
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  unknown_fields_json TEXT NOT NULL DEFAULT '[]',
  matches_json TEXT NOT NULL DEFAULT '[]',
  shortlisted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS research_evidence (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  url TEXT,
  title TEXT,
  snippet TEXT,
  retrieved_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS itinerary_versions (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  itinerary_json TEXT NOT NULL,
  validation_json TEXT NOT NULL,
  reconciliation_json TEXT,
  summary TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS change_requests (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  from_version INTEGER NOT NULL,
  instruction TEXT NOT NULL,
  proposed_json TEXT NOT NULL,
  validation_json TEXT NOT NULL,
  diff_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_runs (
  id TEXT PRIMARY KEY,
  trip_id TEXT,
  step TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER,
  output_tokens INTEGER,
  latency_ms INTEGER,
  ok INTEGER NOT NULL,
  error TEXT,
  created_at TEXT NOT NULL
);
`;

export function db(): Database.Database {
  if (_db) return _db;
  fs.mkdirSync(DB_DIR, { recursive: true });
  _db = new Database(DB_PATH);
  _db.exec(SCHEMA);
  return _db;
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function now(): string {
  return new Date().toISOString();
}
