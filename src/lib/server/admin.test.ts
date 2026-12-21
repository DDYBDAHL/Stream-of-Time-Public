import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { DatabaseSync } from "node:sqlite";
import { bibleVerseKey, createEmptyStudyData } from "../study-data.ts";
import {
  getAdminAccessSettingsView,
  getEffectiveAccessConfig,
  saveAdminAccessSettings,
} from "./access-config.ts";
import {
  adminDeleteUser,
  adminResetUserPassword,
  adminRevokeUserSessions,
  adminSetUserRole,
  adminSetUserStatus,
  listActivityLogs,
  listUsersWithStats,
} from "./admin.ts";
import {
  AuthError,
  SESSION_COOKIE_NAME,
  authenticateRequest,
  createSession,
  getAuthServerConfig,
  logActivity,
  loginUser,
  putUserSync,
  registerUser,
  requireAdmin,
  resetRateLimitForTests,
} from "./auth.ts";
import { createDb } from "./db.ts";

let db: DatabaseSync;
const origRequireLogin = process.env.REQUIRE_LOGIN;
const origRequireApproval = process.env.REQUIRE_APPROVAL;
const origAllowRegistration = process.env.ALLOW_REGISTRATION;

beforeEach(() => {
  db = createDb(":memory:");
  delete process.env.REQUIRE_LOGIN;
  delete process.env.REQUIRE_APPROVAL;
  delete process.env.ALLOW_REGISTRATION;
  resetRateLimitForTests();
});

afterEach(() => {
  db.close();
  if (origRequireLogin !== undefined) process.env.REQUIRE_LOGIN = origRequireLogin;
  else delete process.env.REQUIRE_LOGIN;
  if (origRequireApproval !== undefined) process.env.REQUIRE_APPROVAL = origRequireApproval;
  else delete process.env.REQUIRE_APPROVAL;
  if (origAllowRegistration !== undefined) process.env.ALLOW_REGISTRATION = origAllowRegistration;
  else delete process.env.ALLOW_REGISTRATION;
});

describe("Admin auth guards, user management, and activity logs", () => {
  it("enforces admin role in requireAdmin", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    const member = await registerUser(db, { username: "member", password: "berean-study-2026" });
    adminSetUserStatus(db, admin, member.id, "approved");

    assert.throws(
      () => requireAdmin(db, new Request("https://bible.example.com/api/admin/users")),
      (err: unknown) => err instanceof AuthError && err.status === 401,
    );

    const memberSession = createSession(db, member.id);
    assert.throws(
      () =>
        requireAdmin(
          db,
          new Request("https://bible.example.com/api/admin/users", {
            headers: { cookie: `${SESSION_COOKIE_NAME}=${memberSession.token}` },
          }),
        ),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );

    const adminSession = createSession(db, admin.id);
    const verified = requireAdmin(
      db,
      new Request("https://bible.example.com/api/admin/users", {
        headers: { authorization: `Bearer ${adminSession.token}` },
      }),
    );
    assert.equal(verified.id, admin.id);
  });

  it("aggregates user study counts, active sessions, and AI ask counts", async () => {
    const admin = await registerUser(db, { username: "derek", password: "berean-study-2026" });
    const friend = await registerUser(db, { username: "sarah", password: "berean-study-2026" });

    createSession(db, admin.id);
    createSession(db, friend.id);

    const study = createEmptyStudyData();
    const k1 = bibleVerseKey(0, 1, 1);
    study.bookmarks[k1] = { key: k1, createdAt: 100 };
    study.highlights[k1] = { key: k1, color: "amber", updatedAt: 100 };
    study.notes[k1] = { key: k1, text: "In the beginning", updatedAt: 100 };
    putUserSync(db, friend.id, { study });

    logActivity(db, {
      userId: friend.id,
      username: friend.username,
      action: "ask_ai",
      detail: "Who lived with Noah?",
    });

    const stats = listUsersWithStats(db);
    assert.equal(stats.overview.totalUsers, 2);
    assert.equal(stats.overview.activeSessions, 2);
    assert.equal(stats.overview.totalStudyItems, 3);
    assert.equal(stats.overview.aiAsksTotal, 1);

    const sarahSummary = stats.users.find((u) => u.id === friend.id);
    assert.ok(sarahSummary);
    assert.equal(sarahSummary.bookmarkCount, 1);
    assert.equal(sarahSummary.highlightCount, 1);
    assert.equal(sarahSummary.noteCount, 1);
    assert.equal(sarahSummary.aiAskCount, 1);
  });

  it("manages roles, passwords, sessions, and deletion while protecting self and last admin", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    const member = await registerUser(db, { username: "ruth", password: "berean-study-2026" });
    adminSetUserStatus(db, admin, member.id, "approved");
    createSession(db, member.id);

    assert.throws(
      () => adminSetUserRole(db, admin, admin.id, "member"),
      (err: unknown) => err instanceof AuthError && err.status === 400,
    );
    assert.throws(
      () => adminDeleteUser(db, admin, admin.id),
      (err: unknown) => err instanceof AuthError && err.status === 400,
    );

    const promoted = adminSetUserRole(db, admin, member.id, "admin");
    assert.equal(promoted.role, "admin");
    const demoted = adminSetUserRole(db, admin, member.id, "member");
    assert.equal(demoted.role, "member");

    await adminResetUserPassword(db, admin, member.id, "new-secret-99");
    assert.equal((await loginUser(db, { username: "ruth", password: "new-secret-99" })).id, member.id);

    createSession(db, member.id);
    assert.equal(adminRevokeUserSessions(db, admin, member.id), 1);

    adminDeleteUser(db, admin, member.id);
    assert.equal(listUsersWithStats(db).users.length, 1);
  });

  it("throttles repeated sync activity and filters logs by category", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });

    logActivity(db, { userId: admin.id, username: admin.username, action: "login", detail: "In" });
    logActivity(db, {
      userId: admin.id,
      username: admin.username,
      action: "sync",
      detail: "First sync",
      throttleMs: 60_000,
    });
    logActivity(db, {
      userId: admin.id,
      username: admin.username,
      action: "sync",
      detail: "Throttled sync",
      throttleMs: 60_000,
    });
    logActivity(db, {
      userId: admin.id,
      username: admin.username,
      action: "ask_ai",
      detail: "Genesis 6",
    });

    assert.equal(listActivityLogs(db, { action: "sync" }).length, 1);
    assert.equal(listActivityLogs(db, { action: "auth" }).length, 1);
    assert.equal(listActivityLogs(db, { action: "ask_ai" }).length, 1);
  });

  it("approves and denies pending users, revokes denied sessions, and blocks unapproved promotion", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    const applicant = await registerUser(db, {
      username: "noah",
      password: "berean-study-2026",
      requestNote: "Family study access",
    });

    const initialStats = listUsersWithStats(db);
    assert.equal(initialStats.overview.pendingUsers, 1);
    assert.equal(initialStats.users[0]?.id, applicant.id);
    assert.equal(initialStats.users[0]?.status, "pending");
    assert.equal(initialStats.users[0]?.requestNote, "Family study access");

    assert.throws(
      () => adminSetUserRole(db, admin, applicant.id, "admin"),
      (err: unknown) => err instanceof AuthError && err.status === 400,
    );

    const approved = adminSetUserStatus(db, admin, applicant.id, "approved");
    assert.equal(approved.status, "approved");
    assert.equal(listUsersWithStats(db).overview.pendingUsers, 0);
    assert.equal((await loginUser(db, { username: "noah", password: "berean-study-2026" })).id, applicant.id);

    const { token } = createSession(db, applicant.id);
    const activeReq = new Request("https://bible.example.com/api/sync", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
    });
    assert.equal(authenticateRequest(db, activeReq)?.id, applicant.id);

    const denied = adminSetUserStatus(db, admin, applicant.id, "denied");
    assert.equal(denied.status, "denied");
    assert.equal(authenticateRequest(db, activeReq), null);
    await assert.rejects(
      () => loginUser(db, { username: "noah", password: "berean-study-2026" }),
      (err: unknown) =>
        err instanceof AuthError && err.status === 403 && err.code === "ACCOUNT_DENIED",
    );

    assert.throws(
      () => adminSetUserStatus(db, admin, admin.id, "denied"),
      (err: unknown) => err instanceof AuthError && err.status === 400,
    );
    assert.throws(
      () => adminSetUserStatus(db, { ...admin, id: "external-actor" }, admin.id, "denied"),
      (err: unknown) => err instanceof AuthError && err.status === 400,
    );
  });

  it("persists admin access settings over env defaults and gates public AI endpoint visibility", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    process.env.AI_ENABLED = "true";
    process.env.AI_BASE_URL = "http://127.0.0.1:11434";
    process.env.AI_MODEL = "llama3.2";

    try {
      const initial = getEffectiveAccessConfig(db);
      assert.equal(initial.source, "env");
      assert.deepEqual(initial.config, {
        requireLogin: true,
        requireApproval: true,
        allowRegistration: true,
      });

      const saved = saveAdminAccessSettings(db, admin, {
        requireLogin: false,
        requireApproval: false,
        allowRegistration: false,
      });
      assert.equal(saved.source, "database");
      assert.equal(saved.updatedBy, admin.username);
      assert.equal(getAdminAccessSettingsView(db).requireLogin, false);

      const publicWhenOpen = getAuthServerConfig(db, { authenticated: false });
      assert.equal(publicWhenOpen.requireLogin, false);
      assert.equal(publicWhenOpen.allowRegistration, false);
      assert.equal(publicWhenOpen.ai?.enabled, true);

      saveAdminAccessSettings(db, admin, {
        requireLogin: true,
        requireApproval: true,
        allowRegistration: true,
      });
      const publicWhenLocked = getAuthServerConfig(db, { authenticated: false });
      assert.equal(publicWhenLocked.requireLogin, true);
      assert.equal(publicWhenLocked.ai?.enabled, false);
      assert.deepEqual(publicWhenLocked.ai?.endpoints, []);
    } finally {
      delete process.env.AI_ENABLED;
      delete process.env.AI_BASE_URL;
      delete process.env.AI_MODEL;
    }
  });

  it("rejects weak passwords in adminResetUserPassword and filters security/auth activity logs", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    const member = await registerUser(db, { username: "lidia", password: "berean-study-2026" });

    await assert.rejects(
      () => adminResetUserPassword(db, admin, member.id, "password123"),
      (err: unknown) => err instanceof AuthError && err.status === 400 && err.code === "WEAK_PASSWORD",
    );
    await assert.rejects(
      () => adminResetUserPassword(db, admin, member.id, "lidia"),
      (err: unknown) => err instanceof AuthError && err.status === 400 && err.code === "WEAK_PASSWORD",
    );

    logActivity(db, {
      userId: member.id,
      username: member.username,
      action: "password_change",
      detail: "Changed password",
    });
    logActivity(db, {
      userId: member.id,
      username: member.username,
      action: "sessions_revoked_others",
      detail: "Revoked 2 other sessions",
    });
    logActivity(db, {
      userId: null,
      username: "attacker",
      action: "security_login_failed",
      detail: "Failed sign-in attempt",
      meta: { ip: "203.0.113.10" },
    });

    assert.equal(listActivityLogs(db, { action: "auth" }).length, 2);
    const securityLogs = listActivityLogs(db, { action: "security" });
    assert.equal(securityLogs.length, 1);
    assert.equal(securityLogs[0]?.meta?.ip, "203.0.113.10");

    assert.throws(
      () =>
        requireAdmin(
          db,
          new Request("https://bible.example.com/api/admin/users"),
        ),
      (err: unknown) => err instanceof AuthError && err.status === 401,
    );
    assert.equal(
      listActivityLogs(db, { action: "security" }).some((l) => l.action === "security_admin_denied"),
      true,
    );
  });
});
