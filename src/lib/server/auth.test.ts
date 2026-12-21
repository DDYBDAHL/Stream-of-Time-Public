import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, scryptSync } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import type { DatabaseSync } from "node:sqlite";
import { bibleVerseKey, createEmptyStudyData, freeformNoteKey, recordKey } from "../study-data.ts";
import {
  ADMIN_SESSION_IDLE_MS,
  ADMIN_SESSION_TTL_MS,
  AuthError,
  MEMBER_SESSION_IDLE_MS,
  MEMBER_SESSION_TTL_MS,
  SESSION_COOKIE_NAME,
  authenticateRequest,
  buildSessionCookie,
  changeUserPassword,
  checkLoginAccountRateLimit,
  clearLoginAccountFailures,
  corsHeaders,
  countUserActiveSessions,
  createSession,
  deleteSession,
  extractSessionToken,
  getAuthServerConfig,
  getUserSync,
  isHttpsRequest,
  listUserSessions,
  logSecurityEvent,
  loginUser,
  putUserSync,
  recordLoginAccountFailure,
  registerUser,
  resetRateLimitForTests,
  revokeOtherUserSessions,
  validatePasswordStrength,
  verifyPassword,
} from "./auth.ts";
import { adminSetUserStatus, listActivityLogs } from "./admin.ts";
import { createDb } from "./db.ts";
import {
  SlidingWindowRateLimiter,
  assertSameOriginForCookieAuth,
  getClientIp,
  isNativeClientRequest,
  readJsonBody,
} from "./security.ts";

const require = createRequire(import.meta.url);
const { DatabaseSync: SqliteDatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

let db: DatabaseSync;
const origInvite = process.env.INVITE_CODE;
const origTrustCf = process.env.TRUST_CF_ACCESS;
const origTrustCfHeaders = process.env.TRUST_CF_HEADERS;
const origTrustProxy = process.env.TRUST_PROXY;
const origTrustProxyHops = process.env.TRUST_PROXY_HOPS;
const origForceSecure = process.env.FORCE_SECURE_COOKIES;
const origAllowNative = process.env.ALLOW_NATIVE_CLIENTS;
const origRequireLogin = process.env.REQUIRE_LOGIN;
const origRequireApproval = process.env.REQUIRE_APPROVAL;
const origAllowRegistration = process.env.ALLOW_REGISTRATION;

beforeEach(() => {
  db = createDb(":memory:");
  delete process.env.INVITE_CODE;
  delete process.env.TRUST_CF_ACCESS;
  delete process.env.TRUST_CF_HEADERS;
  delete process.env.TRUST_PROXY;
  delete process.env.TRUST_PROXY_HOPS;
  delete process.env.FORCE_SECURE_COOKIES;
  delete process.env.ALLOW_NATIVE_CLIENTS;
  delete process.env.REQUIRE_LOGIN;
  delete process.env.REQUIRE_APPROVAL;
  delete process.env.ALLOW_REGISTRATION;
  resetRateLimitForTests();
});

afterEach(() => {
  db.close();
  if (origInvite !== undefined) process.env.INVITE_CODE = origInvite;
  else delete process.env.INVITE_CODE;
  if (origTrustCf !== undefined) process.env.TRUST_CF_ACCESS = origTrustCf;
  else delete process.env.TRUST_CF_ACCESS;
  if (origTrustCfHeaders !== undefined) process.env.TRUST_CF_HEADERS = origTrustCfHeaders;
  else delete process.env.TRUST_CF_HEADERS;
  if (origTrustProxy !== undefined) process.env.TRUST_PROXY = origTrustProxy;
  else delete process.env.TRUST_PROXY;
  if (origTrustProxyHops !== undefined) process.env.TRUST_PROXY_HOPS = origTrustProxyHops;
  else delete process.env.TRUST_PROXY_HOPS;
  if (origForceSecure !== undefined) process.env.FORCE_SECURE_COOKIES = origForceSecure;
  else delete process.env.FORCE_SECURE_COOKIES;
  if (origAllowNative !== undefined) process.env.ALLOW_NATIVE_CLIENTS = origAllowNative;
  else delete process.env.ALLOW_NATIVE_CLIENTS;
  if (origRequireLogin !== undefined) process.env.REQUIRE_LOGIN = origRequireLogin;
  else delete process.env.REQUIRE_LOGIN;
  if (origRequireApproval !== undefined) process.env.REQUIRE_APPROVAL = origRequireApproval;
  else delete process.env.REQUIRE_APPROVAL;
  if (origAllowRegistration !== undefined) process.env.ALLOW_REGISTRATION = origAllowRegistration;
  else delete process.env.ALLOW_REGISTRATION;
});

describe("SQLite auth, invite codes, Cloudflare Access, and sync", () => {
  it("enforces invite codes when INVITE_CODE is set and assigns admin to first user", async () => {
    process.env.INVITE_CODE = "grace-2026";

    await assert.rejects(
      () => registerUser(db, { username: "david", password: "berean-study-2026" }),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );

    await assert.rejects(
      () =>
        registerUser(db, {
          username: "david",
          password: "berean-study-2026",
          inviteCode: "wrong-code",
        }),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );

    const first = await registerUser(db, {
      username: "david",
      displayName: "David",
      password: "berean-study-2026",
      inviteCode: "grace-2026",
    });
    assert.equal(first.role, "admin");
    assert.equal(first.status, "approved");
    assert.equal(first.username, "david");

    const second = await registerUser(db, {
      username: "ruth",
      password: "password456",
      inviteCode: "grace-2026",
    });
    assert.equal(second.role, "member");
    assert.equal(second.status, "pending");

    await assert.rejects(
      () =>
        registerUser(db, {
          username: "DAVID",
          password: "password789",
          inviteCode: "grace-2026",
        }),
      (err: unknown) => err instanceof AuthError && err.status === 409,
    );
  });

  it("verifies passwords, authenticates cookie/bearer sessions, and revokes on logout", async () => {
    const user = await registerUser(db, { username: "moses", password: "secret-password" });

    await assert.rejects(
      () => loginUser(db, { username: "moses", password: "wrong-password" }),
      (err: unknown) => err instanceof AuthError && err.status === 401,
    );

    const loggedIn = await loginUser(db, { username: "MOSES", password: "secret-password" });
    assert.equal(loggedIn.id, user.id);

    // Also verifies legacy scrypt N=16384 hashes seamlessly
    const legacySalt = randomBytes(16).toString("hex");
    const legacyDerived = scryptSync("secret-password", legacySalt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
    assert.equal(await verifyPassword("secret-password", `scrypt$16384$8$1$${legacySalt}$${legacyDerived}`), true);

    const { token } = createSession(db, user.id);
    const cookieReq = new Request("https://bible.example.com/api/auth/me", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
    });
    const authedFromCookie = authenticateRequest(db, cookieReq);
    assert.equal(authedFromCookie?.id, user.id);

    const bearerReq = new Request("https://bible.example.com/api/sync", {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(authenticateRequest(db, bearerReq)?.id, user.id);

    deleteSession(db, token);
    assert.equal(authenticateRequest(db, cookieReq), null);
  });

  it("ignores Cloudflare Access headers unless TRUST_CF_ACCESS=true and auto-provisions when enabled", () => {
    const cfReq = new Request("https://bible.example.com/api/auth/me", {
      headers: { "cf-access-authenticated-user-email": "Aunt.Mary@example.com" },
    });
    assert.equal(authenticateRequest(db, cfReq), null);

    process.env.TRUST_CF_ACCESS = "true";
    const provisioned = authenticateRequest(db, cfReq);
    assert.ok(provisioned);
    assert.equal(provisioned.email, "aunt.mary@example.com");
    assert.equal(provisioned.authProvider, "cloudflare");
    assert.equal(provisioned.role, "admin");

    const sameUserAgain = authenticateRequest(db, cfReq);
    assert.equal(sameUserAgain?.id, provisioned.id);
  });

  it("merges multi-device study edits and honors deletion tombstones in SQLite", async () => {
    const user = await registerUser(db, { username: "paul", password: "epistle-password" });
    const k1 = bibleVerseKey(0, 1, 1);
    const k2 = recordKey("abraham");

    const phoneStudy = createEmptyStudyData();
    phoneStudy.highlights[k1] = { key: k1, color: "amber", updatedAt: 100 };
    phoneStudy.notes[k2] = { key: k2, text: "From phone", updatedAt: 200 };

    const firstSnap = putUserSync(db, user.id, {
      study: phoneStudy,
      prefs: {
        translation: "KJV",
        compareBibleTranslation: null,
        reader: { fontSize: "lg", lineHeight: "relaxed", fontFamily: "serif", layout: "paragraph" },
        readingOrder: "chronological",
        bookIndex: 10,
        chapter: 18,
        verse: 2,
        quranTranslation: "ITANI",
        quranArabic: false,
        surah: 1,
        ayah: null,
        theme: "darker",
        updatedAt: 200,
      },
    });
    assert.equal(firstSnap.prefs?.translation, "KJV");
    assert.equal(firstSnap.prefs?.bookIndex, 10);

    const ipadStudy = createEmptyStudyData();
    ipadStudy.deleted = { highlights: { [k1]: 300 } };
    ipadStudy.bookmarks[k2] = { key: k2, createdAt: 350 };

    const mergedSnap = putUserSync(db, user.id, { study: ipadStudy });
    assert.equal(mergedSnap.study.highlights[k1], undefined);
    assert.equal(mergedSnap.study.notes[k2]?.text, "From phone");
    assert.equal(mergedSnap.study.bookmarks[k2]?.createdAt, 350);

    const readBack = getUserSync(db, user.id);
    assert.equal(readBack.study.highlights[k1], undefined);
    assert.equal(readBack.study.notes[k2]?.text, "From phone");
    assert.equal(readBack.prefs?.theme, "darker");
  });

  it("persists, merges, and tombstone-deletes freeform notes in SQLite user_sync", async () => {
    const user = await registerUser(db, { username: "ezra", password: "scribe-password" });
    const f1 = freeformNoteKey("journal-1");
    const f2 = freeformNoteKey("journal-2");

    const desktopStudy = createEmptyStudyData();
    desktopStudy.notes[f1] = {
      key: f1,
      title: "Covenant timeline",
      text: "Tracing promise from Genesis 12 to Galatians 3",
      createdAt: 100,
      updatedAt: 200,
      ref: { kind: "bible", bookIndex: 0, chapter: 12, verse: 1, verseEnd: 3 },
    };
    desktopStudy.notes[f2] = {
      key: f2,
      text: "Unanchored reflection",
      createdAt: 150,
      updatedAt: 250,
    };

    const snap1 = putUserSync(db, user.id, { study: desktopStudy });
    assert.equal(snap1.study.notes[f1]?.title, "Covenant timeline");
    assert.deepEqual(snap1.study.notes[f1]?.ref, {
      kind: "bible",
      bookIndex: 0,
      chapter: 12,
      verse: 1,
      verseEnd: 3,
    });
    assert.equal(snap1.study.notes[f2]?.text, "Unanchored reflection");

    const androidStudy = createEmptyStudyData();
    androidStudy.notes[f1] = {
      key: f1,
      title: "Covenant timeline (updated)",
      text: "Added notes on Galatians 3:17",
      createdAt: 100,
      updatedAt: 400,
      ref: { kind: "record", recordId: "abraham" },
    };
    androidStudy.deleted = {
      notes: { [f2]: 500 },
    };

    const snap2 = putUserSync(db, user.id, { study: androidStudy });
    assert.equal(snap2.study.notes[f1]?.title, "Covenant timeline (updated)");
    assert.deepEqual(snap2.study.notes[f1]?.ref, { kind: "record", recordId: "abraham" });
    assert.equal(snap2.study.notes[f2], undefined);
    assert.equal(snap2.study.deleted?.notes?.[f2], 500);

    const readBack = getUserSync(db, user.id);
    assert.equal(readBack.study.notes[f1]?.text, "Added notes on Galatians 3:17");
    assert.equal(readBack.study.notes[f2], undefined);
    assert.equal(readBack.study.deleted?.notes?.[f2], 500);
  });

  it("holds subsequent signups in pending approval and blocks pending sessions until approved", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    assert.equal(admin.status, "approved");

    const applicant = await registerUser(db, {
      username: "hannah",
      displayName: "Hannah",
      password: "berean-study-2026",
      requestNote: "Small group Bible study",
    });
    assert.equal(applicant.role, "member");
    assert.equal(applicant.status, "pending");

    await assert.rejects(
      () => loginUser(db, { username: "hannah", password: "berean-study-2026" }),
      (err: unknown) =>
        err instanceof AuthError && err.status === 403 && err.code === "ACCOUNT_PENDING",
    );

    const { token } = createSession(db, applicant.id);
    const pendingReq = new Request("https://bible.example.com/api/sync", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
    });
    assert.equal(authenticateRequest(db, pendingReq), null);

    adminSetUserStatus(db, admin, applicant.id, "approved");
    const approvedLogin = await loginUser(db, { username: "hannah", password: "berean-study-2026" });
    assert.equal(approvedLogin.status, "approved");

    const freshSession = createSession(db, applicant.id);
    const approvedReq = new Request("https://bible.example.com/api/sync", {
      headers: { authorization: `Bearer ${freshSession.token}` },
    });
    assert.equal(authenticateRequest(db, approvedReq)?.id, applicant.id);
  });

  it("honors REQUIRE_APPROVAL=false and ALLOW_REGISTRATION=false while allowing first admin setup", async () => {
    process.env.ALLOW_REGISTRATION = "false";
    const firstAdmin = await registerUser(db, { username: "founder", password: "berean-study-2026" });
    assert.equal(firstAdmin.role, "admin");
    assert.equal(firstAdmin.status, "approved");

    await assert.rejects(
      () => registerUser(db, { username: "stranger", password: "berean-study-2026" }),
      (err: unknown) =>
        err instanceof AuthError && err.status === 403 && err.code === "REGISTRATION_DISABLED",
    );

    process.env.ALLOW_REGISTRATION = "true";
    process.env.REQUIRE_APPROVAL = "false";
    const autoApproved = await registerUser(db, { username: "timothy", password: "berean-study-2026" });
    assert.equal(autoApproved.status, "approved");
    assert.equal(
      (await loginUser(db, { username: "timothy", password: "berean-study-2026" })).id,
      autoApproved.id,
    );
  });

  it("hides AI endpoints from unauthenticated auth/me config when requireLogin is enabled", () => {
    process.env.AI_ENABLED = "true";
    process.env.AI_BASE_URL = "http://127.0.0.1:11434";
    process.env.AI_MODEL = "llama3.2";

    try {
      const anonConfig = getAuthServerConfig(db, { authenticated: false });
      assert.equal(anonConfig.requireLogin, true);
      assert.equal(anonConfig.ai?.enabled, false);
      assert.deepEqual(anonConfig.ai?.endpoints, []);

      const authedConfig = getAuthServerConfig(db, { authenticated: true });
      assert.equal(authedConfig.ai?.enabled, true);
      assert.equal((authedConfig.ai?.endpoints.length ?? 0) > 0, true);
    } finally {
      delete process.env.AI_ENABLED;
      delete process.env.AI_BASE_URL;
      delete process.env.AI_MODEL;
    }
  });

  it("migrates legacy users tables without status/request_note columns to approved", () => {
    const dir = mkdtempSync(join(tmpdir(), "sot-legacy-db-"));
    const dbPath = join(dir, "legacy.db");
    try {
      const rawDb = new SqliteDatabaseSync(dbPath);
      rawDb.exec(`
        CREATE TABLE users (
          id TEXT PRIMARY KEY,
          username TEXT NOT NULL UNIQUE COLLATE NOCASE,
          display_name TEXT NOT NULL,
          email TEXT UNIQUE COLLATE NOCASE,
          password_hash TEXT,
          auth_provider TEXT NOT NULL DEFAULT 'local',
          role TEXT NOT NULL DEFAULT 'member',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);
      rawDb
        .prepare(
          `INSERT INTO users (id, username, display_name, email, password_hash, auth_provider, role, created_at, updated_at)
           VALUES ('u-legacy', 'legacyadmin', 'Legacy Admin', NULL, 'hash', 'local', 'admin', 1000, 1000)`,
        )
        .run();
      rawDb.close();

      const migratedDb = createDb(dbPath);
      try {
        const cols = migratedDb.prepare("PRAGMA table_info(users)").all() as { name?: string }[];
        const names = new Set(cols.map((c) => String(c.name ?? "")));
        assert.equal(names.has("status"), true);
        assert.equal(names.has("request_note"), true);

        const row = migratedDb
          .prepare("SELECT status, request_note FROM users WHERE id = 'u-legacy'")
          .get() as { status: string; request_note: string | null } | undefined;
        assert.equal(row?.status, "approved");
        assert.equal(row?.request_note, null);
      } finally {
        migratedDb.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("Security hardening: IP extraction, rate limiting, CSRF, cookies, JSON caps, and session/sync bounds", () => {
  it("ignores spoofed proxy IP headers unless explicitly trusted and picks rightmost XFF hops", () => {
    const req = new Request("https://bible.example.com/api/auth/login", {
      headers: {
        "cf-connecting-ip": "1.2.3.4",
        "x-forwarded-for": "9.9.9.9, 5.6.7.8, 10.0.0.2",
      },
    });
    assert.equal(getClientIp(req), "unknown");

    process.env.TRUST_CF_HEADERS = "true";
    assert.equal(getClientIp(req), "1.2.3.4");
    delete process.env.TRUST_CF_HEADERS;

    process.env.TRUST_PROXY = "true";
    assert.equal(getClientIp(req), "10.0.0.2");
    process.env.TRUST_PROXY_HOPS = "2";
    assert.equal(getClientIp(req), "5.6.7.8");
  });

  it("evicts expired/oldest rate-limit buckets at maxBuckets and supports per-account lockout", () => {
    const limiter = new SlidingWindowRateLimiter({ windowMs: 1000, maxAttempts: 2, maxBuckets: 3 });
    assert.equal(limiter.checkAndRecord("k1", 100), null);
    assert.equal(limiter.checkAndRecord("k2", 100), null);
    assert.equal(limiter.checkAndRecord("k3", 100), null);
    assert.equal(limiter.size(), 3);
    assert.equal(limiter.checkAndRecord("k4", 200), null);
    assert.equal(limiter.size(), 3);

    for (let i = 0; i < 10; i += 1) {
      assert.equal(checkLoginAccountRateLimit("David"), null);
      recordLoginAccountFailure("David");
    }
    assert.ok((checkLoginAccountRateLimit("david") ?? 0) >= 1);
    clearLoginAccountFailures("DAVID");
    assert.equal(checkLoginAccountRateLimit("david"), null);
  });

  it("safely returns null on malformed cookie encodings without throwing", () => {
    const badCookieReq = new Request("https://bible.example.com/api/sync", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=%E0%A4%A` },
    });
    assert.equal(extractSessionToken(badCookieReq), null);
    assert.equal(authenticateRequest(db, badCookieReq), null);
  });

  it("enforces same-origin/CSRF checks on cookie-authenticated mutations while allowing Bearer tokens", () => {
    assert.throws(
      () =>
        assertSameOriginForCookieAuth(
          new Request("https://bible.example.com/api/sync", {
            method: "PUT",
            headers: { "sec-fetch-site": "cross-site", origin: "https://bible.example.com" },
          }),
          true,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );

    assert.throws(
      () =>
        assertSameOriginForCookieAuth(
          new Request("https://bible.example.com/api/sync", {
            method: "PUT",
            headers: { "sec-fetch-site": "same-site", origin: "https://other.example.com" },
          }),
          true,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );

    assert.throws(
      () =>
        assertSameOriginForCookieAuth(
          new Request("https://bible.example.com/api/sync", {
            method: "PUT",
            headers: { origin: "null" },
          }),
          true,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );

    assert.throws(
      () =>
        assertSameOriginForCookieAuth(
          new Request("https://bible.example.com/api/sync", {
            method: "PUT",
            headers: { origin: "https://evil.example.com" },
          }),
          true,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );

    process.env.TRUST_PROXY = "true";
    assert.doesNotThrow(() =>
      assertSameOriginForCookieAuth(
        new Request("http://127.0.0.1:8080/api/sync", {
          method: "PUT",
          headers: {
            "x-forwarded-host": "bible.example.com",
            "x-forwarded-proto": "https",
            origin: "https://bible.example.com",
          },
        }),
        true,
      ),
    );

    assert.throws(
      () =>
        assertSameOriginForCookieAuth(
          new Request("http://127.0.0.1:8080/api/sync", {
            method: "PUT",
            headers: {
              "x-forwarded-host": "bible.example.com",
              "x-forwarded-proto": "https",
              origin: "http://bible.example.com",
            },
          }),
          true,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 403,
    );

    assert.doesNotThrow(() =>
      assertSameOriginForCookieAuth(
        new Request("https://bible.example.com/api/sync", {
          method: "PUT",
          headers: {
            authorization: "Bearer token-123",
            "sec-fetch-site": "cross-site",
            origin: "http://localhost",
          },
        }),
        true,
      ),
    );

    assert.equal(
      isNativeClientRequest(
        new Request("https://bible.example.com/api/auth/login", {
          headers: { "x-auth-client": "native" },
        }),
      ),
      true,
    );
    assert.equal(
      isNativeClientRequest(
        new Request("https://bible.example.com/api/auth/login", {
          headers: { origin: "https://bible.example.com" },
        }),
      ),
      false,
    );
  });

  it("enforces application/json Content-Type and byte caps in readJsonBody", async () => {
    await assert.rejects(
      () =>
        readJsonBody(
          new Request("https://bible.example.com/api/auth/login", {
            method: "POST",
            headers: { "content-type": "text/plain" },
            body: JSON.stringify({ username: "a" }),
          }),
          1024,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 415,
    );

    await assert.rejects(
      () =>
        readJsonBody(
          new Request("https://bible.example.com/api/auth/login", {
            method: "POST",
            headers: { "content-type": "application/json", "content-length": "4096" },
            body: JSON.stringify({ username: "a" }),
          }),
          1024,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 413,
    );

    await assert.rejects(
      () =>
        readJsonBody(
          new Request("https://bible.example.com/api/auth/login", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ pad: "x".repeat(200) }),
          }),
          64,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 413,
    );
  });

  it("caps active sessions per user, enforces sync 2 MB limit, and honors HTTPS cookie rules", async () => {
    const user = await registerUser(db, { username: "caleb", password: "berean-study-2026" });
    for (let i = 0; i < 25; i += 1) {
      createSession(db, user.id);
    }
    const row = db
      .prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?")
      .get(user.id) as { count: number };
    assert.equal(row.count, 20);

    // Rejects >2 MB sync data
    const hugeStudy = createEmptyStudyData();
    for (let i = 1; i <= 50; i += 1) {
      hugeStudy.notes[freeformNoteKey(`big-${i}`)] = {
        key: freeformNoteKey(`big-${i}`),
        text: "a".repeat(45_000),
        updatedAt: i,
      };
    }
    assert.throws(
      () => putUserSync(db, user.id, { study: hugeStudy }),
      (err: unknown) => err instanceof AuthError && err.status === 413,
    );

    // HTTPS URL is never downgraded by x-forwarded-proto: http, and FORCE_SECURE_COOKIES overrides
    assert.equal(
      isHttpsRequest(
        new Request("https://bible.example.com/api/auth/login", {
          headers: { "x-forwarded-proto": "http" },
        }),
      ),
      true,
    );
    assert.equal(isHttpsRequest(new Request("http://bible.example.com/api/auth/login")), false);
    process.env.FORCE_SECURE_COOKIES = "true";
    assert.equal(isHttpsRequest(new Request("http://bible.example.com/api/auth/login")), true);
  });
});

describe("Auth, session, and account hygiene", () => {
  it("rejects common, repeated, short, and identity-matching passwords", async () => {
    for (const weak of ["short", "        ", "aaaaaaaa", "password123", "12345678", "streamoftime"]) {
      assert.throws(
        () => validatePasswordStrength(weak, { username: "ezekiel", displayName: "Ezekiel" }),
        (err: unknown) => err instanceof AuthError && err.status === 400 && err.code === "WEAK_PASSWORD",
      );
    }

    assert.throws(
      () => validatePasswordStrength("Ezekiel", { username: "ezekiel" }),
      (err: unknown) => err instanceof AuthError && err.status === 400 && err.code === "WEAK_PASSWORD",
    );
    assert.throws(
      () =>
        validatePasswordStrength("pastorjohn", {
          username: "pjohns",
          email: "pastorjohn@example.com",
        }),
      (err: unknown) => err instanceof AuthError && err.status === 400 && err.code === "WEAK_PASSWORD",
    );

    await assert.rejects(
      () => registerUser(db, { username: "solomon", password: "password123" }),
      (err: unknown) => err instanceof AuthError && err.status === 400 && err.code === "WEAK_PASSWORD",
    );
    assert.doesNotThrow(() =>
      validatePasswordStrength("Cedar-Scroll-4004!", { username: "solomon" }),
    );
  });

  it("enforces role-aware session TTLs and idle timeout expiration", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    const member = await registerUser(db, { username: "martha", password: "berean-study-2026" });
    adminSetUserStatus(db, admin, member.id, "approved");

    const adminSess = createSession(db, admin.id, admin.role);
    const memberSess = createSession(db, member.id, member.role);
    assert.equal(adminSess.ttlMs, ADMIN_SESSION_TTL_MS);
    assert.equal(memberSess.ttlMs, MEMBER_SESSION_TTL_MS);

    const adminCookie = buildSessionCookie(adminSess.token, true, adminSess.ttlMs);
    assert.match(adminCookie, new RegExp(`Max-Age=${Math.floor(ADMIN_SESSION_TTL_MS / 1000)}`));

    // Simulate admin session idle past ADMIN_SESSION_IDLE_MS (24h)
    db.prepare("UPDATE sessions SET last_seen_at = ?").run(Date.now() - ADMIN_SESSION_IDLE_MS - 1000);
    const adminReq = new Request("https://bible.example.com/api/auth/me", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(adminSess.token)}` },
    });
    const memberReq = new Request("https://bible.example.com/api/auth/me", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(memberSess.token)}` },
    });
    assert.equal(authenticateRequest(db, adminReq), null);
    assert.equal(authenticateRequest(db, memberReq)?.id, member.id);

    // Simulate member session idle past MEMBER_SESSION_IDLE_MS (14d)
    db.prepare("UPDATE sessions SET last_seen_at = ?").run(Date.now() - MEMBER_SESSION_IDLE_MS - 1000);
    assert.equal(authenticateRequest(db, memberReq), null);
  });

  it("supports self-service password change with rotation and revocation of prior sessions", async () => {
    const user = await registerUser(db, { username: "daniel", password: "first-strong-pass-1" });
    const old1 = createSession(db, user.id, user.role);
    const old2 = createSession(db, user.id, user.role);
    assert.equal(countUserActiveSessions(db, user.id), 2);

    await assert.rejects(
      () =>
        changeUserPassword(db, user.id, {
          currentPassword: "wrong-password-1",
          newPassword: "second-strong-pass-2",
        }),
      (err: unknown) =>
        err instanceof AuthError && err.status === 401 && err.code === "INVALID_CURRENT_PASSWORD",
    );

    await assert.rejects(
      () =>
        changeUserPassword(db, user.id, {
          currentPassword: "first-strong-pass-1",
          newPassword: "first-strong-pass-1",
        }),
      (err: unknown) => err instanceof AuthError && err.status === 400,
    );

    await assert.rejects(
      () =>
        changeUserPassword(db, user.id, {
          currentPassword: "first-strong-pass-1",
          newPassword: "password123",
        }),
      (err: unknown) => err instanceof AuthError && err.status === 400 && err.code === "WEAK_PASSWORD",
    );

    const rotated = await changeUserPassword(db, user.id, {
      currentPassword: "first-strong-pass-1",
      newPassword: "second-strong-pass-2",
    });
    assert.equal(rotated.revokedSessions, 2);
    assert.equal(countUserActiveSessions(db, user.id), 1);

    const oldReq1 = new Request("https://bible.example.com/api/sync", {
      headers: { authorization: `Bearer ${old1.token}` },
    });
    const oldReq2 = new Request("https://bible.example.com/api/sync", {
      headers: { authorization: `Bearer ${old2.token}` },
    });
    const rotatedReq = new Request("https://bible.example.com/api/sync", {
      headers: { authorization: `Bearer ${rotated.token}` },
    });
    assert.equal(authenticateRequest(db, oldReq1), null);
    assert.equal(authenticateRequest(db, oldReq2), null);
    assert.equal(authenticateRequest(db, rotatedReq)?.id, user.id);
    assert.equal((await loginUser(db, { username: "daniel", password: "second-strong-pass-2" })).id, user.id);

    // Cloudflare Access users without local passwords cannot change password here
    process.env.TRUST_CF_ACCESS = "true";
    const cfUser = authenticateRequest(
      db,
      new Request("https://bible.example.com/api/auth/me", {
        headers: { "cf-access-authenticated-user-email": "cf@example.com" },
      }),
    );
    assert.ok(cfUser);
    await assert.rejects(
      () =>
        changeUserPassword(db, cfUser.id, {
          currentPassword: "anything-at-all",
          newPassword: "second-strong-pass-2",
        }),
      (err: unknown) => err instanceof AuthError && err.status === 400 && err.code === "NO_LOCAL_PASSWORD",
    );
  });

  it("lists active sessions without hashes and revokes only other devices", async () => {
    const user = await registerUser(db, { username: "luke", password: "berean-study-2026" });
    const s1 = createSession(db, user.id, user.role);
    const s2 = createSession(db, user.id, user.role);
    const s3 = createSession(db, user.id, user.role);

    const listed = listUserSessions(db, user.id, s2.token);
    assert.equal(listed.length, 3);
    assert.equal(listed.filter((s) => s.current).length, 1);
    assert.equal("token_hash" in (listed[0] as unknown as Record<string, unknown>), false);

    assert.equal(revokeOtherUserSessions(db, user.id, null), 0);
    const revoked = revokeOtherUserSessions(db, user.id, s2.token);
    assert.equal(revoked, 2);
    assert.equal(countUserActiveSessions(db, user.id), 1);

    assert.equal(
      authenticateRequest(
        db,
        new Request("https://bible.example.com/api/sync", {
          headers: { authorization: `Bearer ${s1.token}` },
        }),
      ),
      null,
    );
    assert.equal(
      authenticateRequest(
        db,
        new Request("https://bible.example.com/api/sync", {
          headers: { authorization: `Bearer ${s3.token}` },
        }),
      ),
      null,
    );
    assert.equal(
      authenticateRequest(
        db,
        new Request("https://bible.example.com/api/sync", {
          headers: { authorization: `Bearer ${s2.token}` },
        }),
      )?.id,
      user.id,
    );
  });

  it("prevents single-IP account lockout DoS while enforcing global ceiling", () => {
    for (let i = 0; i < 10; i += 1) {
      recordLoginAccountFailure("admin", "198.51.100.1");
    }
    assert.ok((checkLoginAccountRateLimit("admin", "198.51.100.1") ?? 0) >= 1);
    assert.equal(checkLoginAccountRateLimit("admin", "203.0.113.5"), null);

    // Clearing the legitimate IP or attacker IP works independently
    clearLoginAccountFailures("admin", "198.51.100.1");
    assert.equal(checkLoginAccountRateLimit("admin", "198.51.100.1"), null);

    // Distributed attempts hit global threshold (40)
    for (let i = 0; i < 30; i += 1) {
      recordLoginAccountFailure("admin", `192.0.2.${i}`);
    }
    assert.ok((checkLoginAccountRateLimit("admin", "198.51.100.99") ?? 0) >= 1);
  });

  it("gates X-Forwarded-Proto, tightens CSRF edge cases, honors ALLOW_NATIVE_CLIENTS, and throttles security logs", () => {
    // Untrusted X-Forwarded-Proto: https is ignored
    const spoofedHttps = new Request("http://bible.example.com/api/auth/login", {
      headers: { "x-forwarded-proto": "https" },
    });
    assert.equal(isHttpsRequest(spoofedHttps), false);
    process.env.TRUST_PROXY = "true";
    assert.equal(isHttpsRequest(spoofedHttps), true);
    delete process.env.TRUST_PROXY;

    // Empty Bearer header must NOT bypass CSRF checks
    assert.throws(
      () =>
        assertSameOriginForCookieAuth(
          new Request("https://bible.example.com/api/sync", {
            method: "PUT",
            headers: {
              authorization: "Bearer    ",
              "sec-fetch-site": "cross-site",
              origin: "https://evil.example.com",
            },
          }),
          true,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 403 && err.code === "CSRF_BLOCKED",
    );

    // Cookie-authenticated mutation missing Origin, Referer, and Sec-Fetch-Site fails closed
    assert.throws(
      () =>
        assertSameOriginForCookieAuth(
          new Request("https://bible.example.com/api/sync", {
            method: "PUT",
            headers: { cookie: `${SESSION_COOKIE_NAME}=abc` },
          }),
          true,
        ),
      (err: unknown) => err instanceof AuthError && err.status === 403 && err.code === "CSRF_BLOCKED",
    );

    // Allowed when Sec-Fetch-Site: same-origin
    assert.doesNotThrow(() =>
      assertSameOriginForCookieAuth(
        new Request("https://bible.example.com/api/sync", {
          method: "PUT",
          headers: {
            cookie: `${SESSION_COOKIE_NAME}=abc`,
            "sec-fetch-site": "same-origin",
          },
        }),
        true,
      ),
    );

    // ALLOW_NATIVE_CLIENTS=false disables native client header & localhost CORS origins
    const nativeReq = new Request("https://bible.example.com/api/auth/login", {
      headers: { "x-auth-client": "native", origin: "http://localhost" },
    });
    assert.equal(isNativeClientRequest(nativeReq), true);
    assert.equal(corsHeaders(nativeReq)["Access-Control-Allow-Origin"], "http://localhost");
    process.env.ALLOW_NATIVE_CLIENTS = "false";
    assert.equal(isNativeClientRequest(nativeReq), false);
    assert.equal(corsHeaders(nativeReq)["Access-Control-Allow-Origin"], undefined);

    // Throttled structured security audit logging
    const secReq = new Request("https://bible.example.com/api/auth/login");
    logSecurityEvent(db, secReq, {
      action: "security_login_failed",
      username: "admin",
      detail: "First failure",
    });
    logSecurityEvent(db, secReq, {
      action: "security_login_failed",
      username: "admin",
      detail: "Throttled failure",
    });
    const secLogs = listActivityLogs(db, { action: "security" });
    assert.equal(secLogs.length, 1);
    assert.equal(secLogs[0]?.detail, "First failure");
    assert.equal(secLogs[0]?.meta?.path, "/api/auth/login");
  });
});
