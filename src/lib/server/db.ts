import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

export function resolveDbPath(): string {
  const explicit = process.env.DATABASE_PATH?.trim();
  if (explicit) return explicit;
  const dataDir = process.env.DATA_DIR?.trim() || join(process.cwd(), "data");
  return join(dataDir, "stream-of-time.db");
}

export function createDb(dbPath: string): DatabaseSyncType {
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ":memory:") {
    try {
      db.exec("PRAGMA journal_mode = WAL;");
    } catch {
      // Ignore WAL pragma error on read-only or special filesystems
    }
  }
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      display_name TEXT NOT NULL,
      email TEXT UNIQUE COLLATE NOCASE,
      password_hash TEXT,
      auth_provider TEXT NOT NULL DEFAULT 'local',
      role TEXT NOT NULL DEFAULT 'member',
      status TEXT NOT NULL DEFAULT 'approved',
      request_note TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      last_seen_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS user_sync (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      study_json TEXT NOT NULL,
      prefs_json TEXT,
      study_updated_at INTEGER NOT NULL DEFAULT 0,
      prefs_updated_at INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      updated_by TEXT
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      username TEXT,
      action TEXT NOT NULL,
      detail TEXT,
      meta_json TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id);

    CREATE TABLE IF NOT EXISTS custom_scriptures (
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      label TEXT NOT NULL,
      short_label TEXT,
      note TEXT NOT NULL DEFAULT '',
      origin TEXT NOT NULL DEFAULT 'upload',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      item_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      added_by TEXT,
      PRIMARY KEY (collection, id)
    );
  `);

  const userCols = db.prepare("PRAGMA table_info(users)").all() as { name?: string }[];
  const colNames = new Set(userCols.map((col) => String(col.name ?? "")));
  if (!colNames.has("status")) {
    db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'approved';");
  }
  if (!colNames.has("request_note")) {
    db.exec("ALTER TABLE users ADD COLUMN request_note TEXT;");
  }

  return db;
}

let singletonDb: DatabaseSyncType | null = null;
let singletonDbPath: string | null = null;

export function getDb(): DatabaseSyncType {
  const nextPath = resolveDbPath();
  if (!singletonDb || singletonDbPath !== nextPath) {
    if (singletonDb) {
      try {
        singletonDb.close();
      } catch {
        // Ignore close errors
      }
    }
    singletonDb = createDb(nextPath);
    singletonDbPath = nextPath;
  }
  return singletonDb;
}

export function resetDbForTests(db?: DatabaseSyncType | null): void {
  if (singletonDb && singletonDb !== db) {
    try {
      singletonDb.close();
    } catch {
      // Ignore close errors
    }
  }
  singletonDb = db ?? null;
  singletonDbPath = db ? ":custom:" : null;
}
