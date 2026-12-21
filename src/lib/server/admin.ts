import type { DatabaseSync } from "node:sqlite";
import type {
  ActivityLogEntry,
  AdminOverviewStats,
  AdminUserSummary,
} from "../ai-types.ts";
import type { PublicUser, UserStatus } from "../auth-types.ts";
import { parseStudyData } from "../study-data.ts";
import {
  AuthError,
  hashPassword,
  logActivity,
  sanitizeUserStatus,
  validatePasswordStrength,
} from "./auth.ts";

interface RawAdminUserRow {
  id: string;
  username: string;
  display_name: string;
  email: string | null;
  auth_provider: string;
  role: string;
  status: string | null;
  request_note: string | null;
  created_at: number;
  study_json: string | null;
  study_updated_at: number | null;
  prefs_updated_at: number | null;
  last_session_seen_at: number | null;
  active_sessions: number | null;
  last_activity_at: number | null;
  ai_ask_count: number | null;
}

export function listUsersWithStats(db: DatabaseSync): {
  users: AdminUserSummary[];
  overview: AdminOverviewStats;
} {
  const now = Date.now();
  const dayAgo = now - 24 * 60 * 60 * 1000;

  const rows = db
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.email, u.auth_provider, u.role, u.status, u.request_note, u.created_at,
              us.study_json, us.study_updated_at, us.prefs_updated_at,
              (SELECT MAX(s.last_seen_at) FROM sessions s WHERE s.user_id = u.id) AS last_session_seen_at,
              (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS active_sessions,
              (SELECT MAX(a.created_at) FROM activity_logs a WHERE a.user_id = u.id) AS last_activity_at,
              (SELECT COUNT(*) FROM activity_logs a WHERE a.user_id = u.id AND a.action = 'ask_ai') AS ai_ask_count
       FROM users u
       LEFT JOIN user_sync us ON us.user_id = u.id
       ORDER BY CASE u.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, u.created_at ASC`,
    )
    .all(now) as unknown as RawAdminUserRow[];

  let totalActiveSessions = 0;
  let totalStudyItems = 0;
  let pendingUsers = 0;

  const users: AdminUserSummary[] = rows.map((row) => {
    const study = row.study_json ? parseStudyData(row.study_json) : null;
    const bookmarkCount = study ? Object.keys(study.bookmarks).length : 0;
    const highlightCount = study ? Object.keys(study.highlights).length : 0;
    const noteCount = study ? Object.keys(study.notes).length : 0;
    const activeSessions = Number(row.active_sessions || 0);
    const status = sanitizeUserStatus(row.status);
    if (status === "pending") pendingUsers += 1;

    totalActiveSessions += activeSessions;
    totalStudyItems += bookmarkCount + highlightCount + noteCount;

    const candidates = [
      Number(row.last_session_seen_at || 0),
      Number(row.last_activity_at || 0),
      Number(row.study_updated_at || 0),
      Number(row.prefs_updated_at || 0),
    ].filter((value) => value > 0);
    const lastSeenAt = candidates.length > 0 ? Math.max(...candidates) : null;

    return {
      id: String(row.id),
      username: String(row.username),
      displayName: String(row.display_name),
      email: row.email ? String(row.email) : null,
      authProvider: row.auth_provider === "cloudflare" ? "cloudflare" : "local",
      role: row.role === "admin" ? "admin" : "member",
      status,
      requestNote: row.request_note ? String(row.request_note) : null,
      createdAt: Number(row.created_at),
      lastSeenAt,
      activeSessions,
      studyUpdatedAt: Number(row.study_updated_at || 0),
      prefsUpdatedAt: Number(row.prefs_updated_at || 0),
      bookmarkCount,
      highlightCount,
      noteCount,
      aiAskCount: Number(row.ai_ask_count || 0),
    };
  });

  const aiStatsRow = db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS last_24h
       FROM activity_logs
       WHERE action = 'ask_ai'`,
    )
    .get(dayAgo) as { total: number; last_24h: number | null } | undefined;

  return {
    users,
    overview: {
      totalUsers: users.length,
      pendingUsers,
      activeSessions: totalActiveSessions,
      totalStudyItems,
      aiAsks24h: Number(aiStatsRow?.last_24h || 0),
      aiAsksTotal: Number(aiStatsRow?.total || 0),
    },
  };
}

interface RawActivityRow {
  id: number;
  user_id: string | null;
  username: string | null;
  action: string;
  detail: string | null;
  meta_json: string | null;
  created_at: number;
}

export function listActivityLogs(
  db: DatabaseSync,
  opts: { limit?: number; action?: string; userId?: string } = {},
): ActivityLogEntry[] {
  const limit = Math.min(Math.max(Math.round(opts.limit ?? 80), 1), 250);
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  const action = opts.action?.trim();
  if (action && action !== "all") {
    if (action === "auth") {
      clauses.push(
        "action IN ('login', 'register', 'logout', 'password_change', 'sessions_revoked_others')",
      );
    } else if (action === "security") {
      clauses.push("action LIKE 'security_%'");
    } else if (action === "admin") {
      clauses.push("action LIKE 'admin_%'");
    } else {
      clauses.push("action = ?");
      params.push(action);
    }
  }

  const userId = opts.userId?.trim();
  if (userId) {
    clauses.push("user_id = ?");
    params.push(userId);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  params.push(limit);

  const rows = db
    .prepare(
      `SELECT id, user_id, username, action, detail, meta_json, created_at
       FROM activity_logs
       ${whereSql}
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
    )
    .all(...params) as unknown as RawActivityRow[];

  return rows.map((row) => {
    let meta: Record<string, unknown> | null = null;
    if (row.meta_json) {
      try {
        const parsed = JSON.parse(row.meta_json);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          meta = parsed as Record<string, unknown>;
        }
      } catch {
        meta = null;
      }
    }
    return {
      id: Number(row.id),
      userId: row.user_id ? String(row.user_id) : null,
      username: row.username ? String(row.username) : null,
      action: String(row.action),
      detail: row.detail ? String(row.detail) : null,
      meta,
      createdAt: Number(row.created_at),
    };
  });
}

interface RawTargetUser {
  id: string;
  username: string;
  display_name: string;
  email: string | null;
  auth_provider: string;
  role: string;
  status: string | null;
  created_at: number;
}

function getTargetUser(db: DatabaseSync, userId: string): RawTargetUser {
  const cleanId = typeof userId === "string" ? userId.trim() : "";
  if (!cleanId) {
    throw new AuthError(400, "User ID is required.");
  }
  const row = db
    .prepare(
      "SELECT id, username, display_name, email, auth_provider, role, status, created_at FROM users WHERE id = ? LIMIT 1",
    )
    .get(cleanId) as unknown as RawTargetUser | undefined;
  if (!row) {
    throw new AuthError(404, "User not found.");
  }
  return row;
}

function countAdmins(db: DatabaseSync): number {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND status = 'approved'")
    .get() as { count: number } | undefined;
  return Number(row?.count || 0);
}

function toTargetPublicUser(row: RawTargetUser): PublicUser {
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    email: row.email ? String(row.email) : null,
    authProvider: row.auth_provider === "cloudflare" ? "cloudflare" : "local",
    role: row.role === "admin" ? "admin" : "member",
    status: sanitizeUserStatus(row.status),
    createdAt: Number(row.created_at),
  };
}

export function adminSetUserStatus(
  db: DatabaseSync,
  actor: PublicUser,
  userId: string,
  status: UserStatus,
): PublicUser {
  if (status !== "approved" && status !== "pending" && status !== "denied") {
    throw new AuthError(400, "Status must be 'approved', 'pending', or 'denied'.");
  }
  const target = getTargetUser(db, userId);
  const currentStatus = sanitizeUserStatus(target.status);

  if (target.id === actor.id && status !== "approved") {
    throw new AuthError(400, "You cannot change your own account status.");
  }
  if (
    target.role === "admin" &&
    currentStatus === "approved" &&
    status !== "approved" &&
    countAdmins(db) <= 1
  ) {
    throw new AuthError(400, "At least one approved admin account must remain.");
  }

  const now = Date.now();
  db.prepare("UPDATE users SET status = ?, updated_at = ? WHERE id = ?").run(status, now, target.id);
  if (status !== "approved") {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(target.id);
  }

  const actionLabel =
    status === "approved"
      ? `Approved @${target.username}`
      : status === "denied"
        ? `Denied @${target.username}`
        : `Set @${target.username} status to pending`;

  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_user_update",
    detail: actionLabel,
    meta: { targetUserId: target.id, targetUsername: target.username, status },
  });

  return toTargetPublicUser(getTargetUser(db, target.id));
}

export function adminSetUserRole(
  db: DatabaseSync,
  actor: PublicUser,
  userId: string,
  role: "admin" | "member",
): PublicUser {
  if (role !== "admin" && role !== "member") {
    throw new AuthError(400, "Role must be 'admin' or 'member'.");
  }
  const target = getTargetUser(db, userId);
  const currentStatus = sanitizeUserStatus(target.status);

  if (role === "admin" && currentStatus !== "approved") {
    throw new AuthError(400, "Approve the user before making them an admin.");
  }
  if (target.id === actor.id && role !== "admin") {
    throw new AuthError(400, "You cannot remove your own admin privileges.");
  }
  if (target.role === "admin" && currentStatus === "approved" && role !== "admin" && countAdmins(db) <= 1) {
    throw new AuthError(400, "At least one admin account must remain.");
  }

  const now = Date.now();
  db.prepare("UPDATE users SET role = ?, updated_at = ? WHERE id = ?").run(role, now, target.id);

  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_user_update",
    detail: `Changed @${target.username} role to ${role}`,
    meta: { targetUserId: target.id, targetUsername: target.username, role },
  });

  return toTargetPublicUser(getTargetUser(db, target.id));
}

export async function adminResetUserPassword(
  db: DatabaseSync,
  actor: PublicUser,
  userId: string,
  newPassword: string,
): Promise<void> {
  const target = getTargetUser(db, userId);
  validatePasswordStrength(newPassword, {
    username: target.username,
    displayName: target.display_name,
    email: target.email,
  });
  const nextHash = await hashPassword(newPassword);
  const now = Date.now();

  db.prepare(
    "UPDATE users SET password_hash = ?, auth_provider = 'local', updated_at = ? WHERE id = ?",
  ).run(nextHash, now, target.id);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(target.id);

  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_user_update",
    detail: `Reset password for @${target.username}`,
    meta: { targetUserId: target.id, targetUsername: target.username },
  });
}

export function adminRevokeUserSessions(
  db: DatabaseSync,
  actor: PublicUser,
  userId: string,
): number {
  const target = getTargetUser(db, userId);
  const result = db.prepare("DELETE FROM sessions WHERE user_id = ?").run(target.id);
  const revoked = Number(result.changes || 0);

  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_user_update",
    detail: `Revoked ${revoked} session${revoked === 1 ? "" : "s"} for @${target.username}`,
    meta: { targetUserId: target.id, targetUsername: target.username, revoked },
  });

  return revoked;
}

export function adminDeleteUser(db: DatabaseSync, actor: PublicUser, userId: string): void {
  const target = getTargetUser(db, userId);
  if (target.id === actor.id) {
    throw new AuthError(400, "You cannot delete your own account.");
  }
  if (
    target.role === "admin" &&
    sanitizeUserStatus(target.status) === "approved" &&
    countAdmins(db) <= 1
  ) {
    throw new AuthError(400, "At least one admin account must remain.");
  }

  db.prepare("DELETE FROM users WHERE id = ?").run(target.id);

  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_user_update",
    detail: `Deleted user @${target.username}`,
    meta: { targetUserId: target.id, targetUsername: target.username },
  });
}
