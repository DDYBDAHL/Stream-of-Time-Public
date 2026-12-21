#!/usr/bin/env node
import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite");

function resolveDbPath() {
  const explicit = process.env.DATABASE_PATH?.trim();
  if (explicit) return explicit;
  const dataDir = process.env.DATA_DIR?.trim() || join(process.cwd(), "data");
  return join(dataDir, "stream-of-time.db");
}

function dropPrivilegesToDbOwner(dbPath) {
  if (typeof process.getuid !== "function" || process.getuid() !== 0 || dbPath === ":memory:") {
    return;
  }
  try {
    let targetStat = null;
    try {
      targetStat = statSync(dbPath);
    } catch {
      targetStat = statSync(dirname(dbPath));
    }
    if (targetStat && targetStat.uid !== 0) {
      if (typeof process.setgid === "function") process.setgid(targetStat.gid);
      if (typeof process.setuid === "function") process.setuid(targetStat.uid);
      return;
    }
  } catch {
    // Fall back to PUID/PGID env vars below
  }

  try {
    const puid = Number.parseInt(process.env.PUID || "", 10);
    const pgid = Number.parseInt(process.env.PGID || "", 10);
    if (Number.isInteger(pgid) && pgid > 0 && typeof process.setgid === "function") {
      process.setgid(pgid);
    }
    if (Number.isInteger(puid) && puid > 0 && typeof process.setuid === "function") {
      process.setuid(puid);
    }
  } catch {
    // Degrade safely if privilege drop is unavailable
  }
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  }).toString("hex");
  return `scrypt$32768$8$1$${salt}$${derived}`;
}

function usage() {
  console.log(`Stream of Time user admin CLI
Usage:
  node scripts/users.mjs list
  node scripts/users.mjs approve <username>
  node scripts/users.mjs deny <username>
  node scripts/users.mjs reset <username> [new-password]   (or NEW_PASSWORD env / stdin)
  node scripts/users.mjs role <username> <admin|member>
  node scripts/users.mjs delete <username>
`);
}

function hasStatusColumn(db) {
  const cols = db.prepare("PRAGMA table_info(users)").all();
  return cols.some((col) => col.name === "status");
}

const [, , command, arg1, arg2] = process.argv;

if (!command || command === "-h" || command === "--help") {
  usage();
  process.exit(0);
}

const dbPath = resolveDbPath();
dropPrivilegesToDbOwner(dbPath);
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON;");

if (command === "list") {
  const withStatus = hasStatusColumn(db);
  const rows = db
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.email, u.auth_provider, u.role, ${withStatus ? "u.status" : "'approved' AS status"}, u.created_at,
              s.study_updated_at, s.prefs_updated_at
       FROM users u
       LEFT JOIN user_sync s ON s.user_id = u.id
       ORDER BY u.created_at ASC`,
    )
    .all();
  if (rows.length === 0) {
    console.log("No users registered yet.");
  } else {
    for (const row of rows) {
      const created = new Date(Number(row.created_at)).toISOString();
      const emailPart = row.email ? ` <${row.email}>` : "";
      console.log(
        `${row.username}${emailPart} [${row.role}, ${row.status || "approved"}, ${row.auth_provider}] — "${row.display_name}" (created ${created})`,
      );
    }
  }
} else if (command === "approve" || command === "deny") {
  const username = arg1?.trim();
  if (!username) {
    console.error(`Usage: node scripts/users.mjs ${command} <username>`);
    process.exit(1);
  }
  if (!hasStatusColumn(db)) {
    db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'approved';");
  }
  const user = db.prepare("SELECT id, username FROM users WHERE username = ?").get(username);
  if (!user) {
    console.error(`User not found: ${username}`);
    process.exit(1);
  }
  const nextStatus = command === "approve" ? "approved" : "denied";
  db.prepare("UPDATE users SET status = ?, updated_at = ? WHERE id = ?").run(
    nextStatus,
    Date.now(),
    user.id,
  );
  if (nextStatus !== "approved") {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
  }
  console.log(
    nextStatus === "approved"
      ? `Approved account for ${user.username}.`
      : `Denied account and cleared sessions for ${user.username}.`,
  );
} else if (command === "reset") {
  const username = arg1?.trim();
  let password = arg2 ?? process.env.NEW_PASSWORD;
  if (!password && !process.stdin.isTTY) {
    try {
      password = readFileSync(0, "utf8").replace(/[\r\n]+$/, "");
    } catch {
      password = "";
    }
  }
  if (!username || !password || password.length < 8 || password.length > 128) {
    console.error(
      "Usage: node scripts/users.mjs reset <username> [new-password (8-128 chars)] (or set NEW_PASSWORD / pipe stdin)",
    );
    process.exit(1);
  }
  const user = db.prepare("SELECT id, username FROM users WHERE username = ?").get(username);
  if (!user) {
    console.error(`User not found: ${username}`);
    process.exit(1);
  }
  const nextHash = hashPassword(password);
  const now = Date.now();
  db.prepare(
    "UPDATE users SET password_hash = ?, auth_provider = 'local', updated_at = ? WHERE id = ?",
  ).run(nextHash, now, user.id);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
  console.log(`Password updated and existing sessions cleared for ${user.username}.`);
} else if (command === "role") {
  const username = arg1?.trim();
  const role = arg2?.trim();
  if (!username || (role !== "admin" && role !== "member")) {
    console.error("Usage: node scripts/users.mjs role <username> <admin|member>");
    process.exit(1);
  }
  const user = db.prepare("SELECT id, username, role FROM users WHERE username = ?").get(username);
  if (!user) {
    console.error(`User not found: ${username}`);
    process.exit(1);
  }
  db.prepare("UPDATE users SET role = ?, updated_at = ? WHERE id = ?").run(role, Date.now(), user.id);
  console.log(`Updated role for ${user.username} to ${role}.`);
} else if (command === "delete") {
  const username = arg1?.trim();
  if (!username) {
    console.error("Usage: node scripts/users.mjs delete <username>");
    process.exit(1);
  }
  const result = db.prepare("DELETE FROM users WHERE username = ?").run(username);
  if (result.changes === 0) {
    console.error(`User not found: ${username}`);
    process.exit(1);
  }
  console.log(`Deleted user ${username}.`);
} else {
  usage();
  process.exit(1);
}
