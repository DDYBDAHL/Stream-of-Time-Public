import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type {
  AuthServerConfig,
  PublicUser,
  SyncedReadingPrefs,
  UserStatus,
} from "../auth-types.ts";
import { sanitizeSyncedReadingPrefs } from "../prefs.ts";
import {
  createEmptyStudyData,
  mergeStudyData,
  parseStudyData,
  type StudyData,
} from "../study-data.ts";
import { getEffectiveAccessConfig } from "./access-config.ts";
import { logActivity } from "./activity.ts";
import { getPublicAiConfig } from "./ai-config.ts";
import { getPublicScriptureCatalog } from "./scripture.ts";
import {
  AuthError,
  SlidingWindowRateLimiter,
  areNativeClientsAllowed,
  getBaseSecurityHeaders,
  getClientIp,
  isTrustedProxyMode,
  logSecurityEvent,
  resetSecurityLogThrottleForTests,
} from "./security.ts";

export { AuthError, logActivity, logSecurityEvent };

export const SESSION_COOKIE_NAME = "sot_session";
export const MEMBER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_TTL_MS = MEMBER_SESSION_TTL_MS;
export const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MEMBER_SESSION_IDLE_MS = 14 * 24 * 60 * 60 * 1000;
export const ADMIN_SESSION_IDLE_MS = 24 * 60 * 60 * 1000;

export function getSessionTtlMs(role: "admin" | "member"): number {
  return role === "admin" ? ADMIN_SESSION_TTL_MS : MEMBER_SESSION_TTL_MS;
}

export function getSessionIdleMs(role: "admin" | "member"): number {
  return role === "admin" ? ADMIN_SESSION_IDLE_MS : MEMBER_SESSION_IDLE_MS;
}

const SCRYPT_N = 32768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;
const MAX_SCRYPT_CONCURRENT = 4;

const MAX_PENDING_USERS = 100;
const MAX_SESSIONS_PER_USER = 20;
const MAX_SYNC_STUDY_BYTES = 2 * 1024 * 1024;

const COMMON_WEAK_PASSWORDS = new Set([
  "password",
  "password1",
  "password12",
  "password123",
  "password1234",
  "password!",
  "password@123",
  "passw0rd",
  "passw0rd1",
  "passw0rd123",
  "p@ssword",
  "p@ssword1",
  "p@ssword123",
  "p@ssw0rd",
  "p@ssw0rd1",
  "12345678",
  "123456789",
  "1234567890",
  "123456789a",
  "1234567890a",
  "0987654321",
  "87654321",
  "987654321",
  "11111111",
  "00000000",
  "22222222",
  "12341234",
  "12344321",
  "11223344",
  "12121212",
  "qwerty123",
  "qwerty1234",
  "qwerty12",
  "qwertyui",
  "qwertyuiop",
  "asdfghjk",
  "asdfghjkl",
  "zxcvbnm1",
  "zxcvbnm123",
  "abc12345",
  "abc123456",
  "abcd1234",
  "abcdefgh",
  "admin123",
  "admin1234",
  "adminadmin",
  "administrator",
  "root1234",
  "letmein1",
  "letmein123",
  "welcome1",
  "welcome123",
  "changeme",
  "changeme1",
  "changeme123",
  "iloveyou",
  "iloveyou1",
  "iloveyou123",
  "football",
  "baseball",
  "sunshine",
  "princess",
  "trustno1",
  "master123",
  "monkey123",
  "dragon123",
  "shadow123",
  "superman",
  "starwars",
  "whatever",
  "default1",
  "guest123",
  "test1234",
  "testing1",
  "testing123",
  "streamoftime",
  "stream-of-time",
  "bible123",
  "bible1234",
  "scripture",
  "christian",
  "jesus123",
  "god12345",
  "unraid123",
  "homelab1",
  "homelab123",
]);

export function validatePasswordStrength(
  password: string,
  context?: { username?: string; displayName?: string; email?: string | null },
): void {
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    throw new AuthError(400, "Password must be between 8 and 128 characters.", "WEAK_PASSWORD");
  }
  if (password.trim().length === 0) {
    throw new AuthError(400, "Password cannot be only spaces.", "WEAK_PASSWORD");
  }
  if (/^(.)\1+$/.test(password)) {
    throw new AuthError(
      400,
      "Choose a stronger password rather than repeating a single character.",
      "WEAK_PASSWORD",
    );
  }
  const lower = password.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lower)) {
    throw new AuthError(
      400,
      "That password is too common. Please choose a more unique password or passphrase.",
      "WEAK_PASSWORD",
    );
  }
  const usernameLower = context?.username?.trim().toLowerCase() ?? "";
  if (usernameLower.length >= 3 && lower === usernameLower) {
    throw new AuthError(400, "Password cannot be the same as your username.", "WEAK_PASSWORD");
  }
  const displayLower = context?.displayName?.trim().toLowerCase() ?? "";
  if (displayLower.length >= 4 && lower === displayLower) {
    throw new AuthError(400, "Password cannot be the same as your display name.", "WEAK_PASSWORD");
  }
  const emailLower = context?.email?.trim().toLowerCase() ?? "";
  if (emailLower) {
    const localPart = emailLower.split("@")[0] ?? "";
    if (lower === emailLower || (localPart.length >= 3 && lower === localPart)) {
      throw new AuthError(400, "Password cannot be the same as your email address.", "WEAK_PASSWORD");
    }
  }
}

const authIpLimiter = new SlidingWindowRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxAttempts: 20,
  maxBuckets: 5000,
});

const loginAccountLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
  maxBuckets: 5000,
});

const loginAccountGlobalLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 40,
  maxBuckets: 5000,
});

let activeScryptOps = 0;
const scryptWaiters: (() => void)[] = [];

async function runWithScryptSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeScryptOps >= MAX_SCRYPT_CONCURRENT) {
    await new Promise<void>((resolve) => {
      scryptWaiters.push(resolve);
    });
  } else {
    activeScryptOps += 1;
  }
  try {
    return await fn();
  } finally {
    const next = scryptWaiters.shift();
    if (next) {
      next();
    } else {
      activeScryptOps -= 1;
    }
  }
}

function deriveScrypt(
  password: string,
  salt: string,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
): Promise<Buffer> {
  return runWithScryptSlot(
    () =>
      new Promise<Buffer>((resolve, reject) => {
        scrypt(password, salt, keylen, options, (err, derivedKey) => {
          if (err) reject(err);
          else resolve(derivedKey);
        });
      }),
  );
}

const DUMMY_PASSWORD_HASH = (() => {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync("dummy-password-not-usable", salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  }).toString("hex");
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived}`;
})();

export function sanitizeUserStatus(raw: unknown): UserStatus {
  if (raw === "pending" || raw === "denied" || raw === "approved") return raw;
  return "approved";
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (
    await deriveScrypt(password, salt, SCRYPT_KEYLEN, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: SCRYPT_MAXMEM,
    })
  ).toString("hex");
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  if (!storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (
    !Number.isInteger(N) ||
    N < 1024 ||
    N > 131072 ||
    (N & (N - 1)) !== 0 ||
    !Number.isInteger(r) ||
    r < 1 ||
    r > 32 ||
    !Number.isInteger(p) ||
    p < 1 ||
    p > 16 ||
    !salt ||
    !expectedHex ||
    expectedHex.length % 2 !== 0 ||
    !/^[0-9a-fA-F]+$/.test(expectedHex)
  ) {
    return false;
  }
  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (expectedBuf.length < 16 || expectedBuf.length > 128) {
      return false;
    }
    const actualBuf = await deriveScrypt(password, salt, expectedBuf.length, {
      N,
      r,
      p,
      maxmem: SCRYPT_MAXMEM,
    });
    return expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const digestA = createHash("sha256").update(a).digest();
  const digestB = createHash("sha256").update(b).digest();
  return timingSafeEqual(digestA, digestB);
}

export function countPendingUsers(db: DatabaseSync): number {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE status = 'pending'")
    .get() as { count: number } | undefined;
  return Number(row?.count || 0);
}

export function getAuthServerConfig(
  db?: DatabaseSync,
  opts?: { authenticated?: boolean },
): AuthServerConfig {
  const access = getEffectiveAccessConfig(db).config;
  let hasUsers: boolean | undefined;
  if (db) {
    try {
      const row = db.prepare("SELECT 1 AS has_user FROM users LIMIT 1").get() as
        | { has_user: number }
        | undefined;
      hasUsers = Boolean(row);
    } catch {
      hasUsers = undefined;
    }
  }

  const hidePrivateForAnon = access.requireLogin && opts?.authenticated === false;
  const ai = hidePrivateForAnon
    ? {
        enabled: false,
        requireAuth: true,
        webSearchEnabled: false,
        activeEndpointId: "",
        allowUserEndpointSwitch: false,
        endpoints: [],
      }
    : getPublicAiConfig(db);
  const scriptures = getPublicScriptureCatalog(db, { includeCustom: !hidePrivateForAnon });

  return {
    inviteRequired: Boolean(process.env.INVITE_CODE?.trim()),
    cfAccessEnabled: process.env.TRUST_CF_ACCESS === "true",
    accountsEnabled: true,
    requireLogin: access.requireLogin,
    requireApproval: access.requireApproval,
    allowRegistration: access.allowRegistration,
    ...(hasUsers !== undefined ? { hasUsers } : {}),
    ai,
    scriptures,
  };
}

export function verifyInviteCode(code: string | undefined | null): boolean {
  const configured = process.env.INVITE_CODE?.trim();
  if (!configured) return true;
  if (typeof code !== "string" || !code.trim()) return false;
  return constantTimeStringEqual(code.trim(), configured);
}

interface RawUserRow {
  id: string;
  username: string;
  display_name: string;
  email: string | null;
  password_hash: string | null;
  auth_provider: string;
  role: string;
  status?: string | null;
  request_note?: string | null;
  created_at: number;
  updated_at: number;
}

function toPublicUser(row: RawUserRow): PublicUser {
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

export async function registerUser(
  db: DatabaseSync,
  input: {
    username?: string;
    displayName?: string;
    password?: string;
    inviteCode?: string;
    requestNote?: string;
  },
): Promise<PublicUser> {
  const access = getEffectiveAccessConfig(db).config;
  const preCountRow = db.prepare("SELECT COUNT(*) AS count FROM users").get() as
    | { count: number }
    | undefined;
  const preUserCount = Number(preCountRow?.count ?? 0);

  if (preUserCount > 0 && !access.allowRegistration) {
    throw new AuthError(
      403,
      "New account registration is currently disabled by the administrator.",
      "REGISTRATION_DISABLED",
    );
  }

  if (Boolean(process.env.INVITE_CODE?.trim()) && !verifyInviteCode(input.inviteCode)) {
    throw new AuthError(403, "Invalid or missing invite code.", "INVALID_INVITE");
  }

  const username = typeof input.username === "string" ? input.username.trim() : "";
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
    throw new AuthError(
      400,
      "Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.",
    );
  }

  const displayName = (
    typeof input.displayName === "string" && input.displayName.trim()
      ? input.displayName.trim()
      : username
  ).slice(0, 60);

  const password = typeof input.password === "string" ? input.password : "";
  validatePasswordStrength(password, { username, displayName });

  const requestNote =
    typeof input.requestNote === "string" && input.requestNote.trim()
      ? input.requestNote.trim().slice(0, 200)
      : null;

  const id = randomUUID();
  const passwordHash = await hashPassword(password);

  db.exec("BEGIN IMMEDIATE;");
  try {
    const countRow = db.prepare("SELECT COUNT(*) AS count FROM users").get() as
      | { count: number }
      | undefined;
    const userCount = Number(countRow?.count ?? 0);

    if (userCount > 0 && !access.allowRegistration) {
      throw new AuthError(
        403,
        "New account registration is currently disabled by the administrator.",
        "REGISTRATION_DISABLED",
      );
    }

    if (userCount > 0 && access.requireApproval && countPendingUsers(db) >= MAX_PENDING_USERS) {
      throw new AuthError(
        429,
        "Too many pending access requests. Please try again later.",
      );
    }

    const role = userCount === 0 ? "admin" : "member";
    const status: UserStatus =
      userCount === 0 ? "approved" : access.requireApproval ? "pending" : "approved";
    const now = Date.now();

    db.prepare(
      `INSERT INTO users (id, username, display_name, email, password_hash, auth_provider, role, status, request_note, created_at, updated_at)
       VALUES (?, ?, ?, NULL, ?, 'local', ?, ?, ?, ?, ?)`,
    ).run(id, username, displayName, passwordHash, role, status, requestNote, now, now);

    db.exec("COMMIT;");
  } catch (error) {
    try {
      db.exec("ROLLBACK;");
    } catch {
      // Ignore rollback errors
    }
    if (error instanceof AuthError) {
      throw error;
    }
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes("unique")) {
      throw new AuthError(409, "That username is already taken.");
    }
    throw error;
  }

  const created = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as RawUserRow;
  return toPublicUser(created);
}

export async function loginUser(
  db: DatabaseSync,
  input: { username?: string; password?: string },
): Promise<PublicUser> {
  const identifier = typeof input.username === "string" ? input.username.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (!identifier || !password) {
    throw new AuthError(400, "Username and password are required.");
  }

  const row = db
    .prepare("SELECT * FROM users WHERE username = ? OR email = ? LIMIT 1")
    .get(identifier, identifier) as unknown as RawUserRow | undefined;

  const passwordValid = await verifyPassword(password, row?.password_hash ?? DUMMY_PASSWORD_HASH);
  if (!row || !row.password_hash || !passwordValid) {
    throw new AuthError(401, "Invalid username or password.");
  }

  const status = sanitizeUserStatus(row.status);
  if (status === "pending") {
    throw new AuthError(
      403,
      "Your account is awaiting administrator approval. Please check back once approved.",
      "ACCOUNT_PENDING",
    );
  }
  if (status === "denied") {
    throw new AuthError(
      403,
      "Your access request was denied by an administrator.",
      "ACCOUNT_DENIED",
    );
  }

  return toPublicUser(row);
}

export function createSession(
  db: DatabaseSync,
  userId: string,
  role?: "admin" | "member",
): { token: string; expiresAt: number; ttlMs: number } {
  const now = Date.now();
  let resolvedRole: "admin" | "member" = role === "admin" ? "admin" : role === "member" ? "member" : "member";
  if (role === undefined) {
    const userRow = db.prepare("SELECT role FROM users WHERE id = ? LIMIT 1").get(userId) as
      | { role?: string }
      | undefined;
    resolvedRole = userRow?.role === "admin" ? "admin" : "member";
  }

  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  db.prepare(
    `DELETE FROM sessions
     WHERE user_id = ?
       AND token_hash NOT IN (
         SELECT token_hash FROM sessions
         WHERE user_id = ?
         ORDER BY last_seen_at DESC, created_at DESC
         LIMIT ?
       )`,
  ).run(userId, userId, MAX_SESSIONS_PER_USER - 1);

  const token = randomBytes(32).toString("base64url");
  const tokenHash = sha256Hex(token);
  const ttlMs = getSessionTtlMs(resolvedRole);
  const expiresAt = now + ttlMs;

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(tokenHash, userId, expiresAt, now, now);

  return { token, expiresAt, ttlMs };
}

export function deleteSession(db: DatabaseSync, token: string | null | undefined): void {
  if (!token) return;
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256Hex(token));
}

export interface UserSessionSummary {
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  current: boolean;
}

function getUserIdleCutoff(db: DatabaseSync, userId: string, now: number): number {
  const userRow = db.prepare("SELECT role FROM users WHERE id = ? LIMIT 1").get(userId) as
    | { role?: string }
    | undefined;
  const role: "admin" | "member" = userRow?.role === "admin" ? "admin" : "member";
  return now - getSessionIdleMs(role);
}

export function countUserActiveSessions(db: DatabaseSync, userId: string): number {
  const now = Date.now();
  const idleCutoff = getUserIdleCutoff(db, userId, now);
  db.prepare("DELETE FROM sessions WHERE user_id = ? AND (expires_at <= ? OR last_seen_at < ?)").run(
    userId,
    now,
    idleCutoff,
  );
  const row = db
    .prepare(
      "SELECT COUNT(*) AS count FROM sessions WHERE user_id = ? AND expires_at > ? AND last_seen_at >= ?",
    )
    .get(userId, now, idleCutoff) as { count: number } | undefined;
  return Number(row?.count || 0);
}

export function listUserSessions(
  db: DatabaseSync,
  userId: string,
  currentToken: string | null,
): UserSessionSummary[] {
  const now = Date.now();
  const idleCutoff = getUserIdleCutoff(db, userId, now);
  db.prepare("DELETE FROM sessions WHERE user_id = ? AND (expires_at <= ? OR last_seen_at < ?)").run(
    userId,
    now,
    idleCutoff,
  );
  const currentHash = currentToken ? sha256Hex(currentToken) : null;
  const rows = db
    .prepare(
      `SELECT token_hash, created_at, last_seen_at, expires_at
       FROM sessions
       WHERE user_id = ? AND expires_at > ? AND last_seen_at >= ?
       ORDER BY last_seen_at DESC, created_at DESC`,
    )
    .all(userId, now, idleCutoff) as unknown as {
    token_hash: string;
    created_at: number;
    last_seen_at: number;
    expires_at: number;
  }[];

  return rows.map((row) => ({
    createdAt: Number(row.created_at),
    lastSeenAt: Number(row.last_seen_at),
    expiresAt: Number(row.expires_at),
    current: Boolean(currentHash && row.token_hash === currentHash),
  }));
}

export function revokeOtherUserSessions(
  db: DatabaseSync,
  userId: string,
  currentToken: string | null,
): number {
  if (!currentToken) return 0;
  const currentHash = sha256Hex(currentToken);
  const result = db
    .prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?")
    .run(userId, currentHash);
  return Number(result.changes || 0);
}

export async function changeUserPassword(
  db: DatabaseSync,
  userId: string,
  input: { currentPassword?: string; newPassword?: string },
): Promise<{
  user: PublicUser;
  token: string;
  expiresAt: number;
  ttlMs: number;
  revokedSessions: number;
}> {
  const row = db.prepare("SELECT * FROM users WHERE id = ? LIMIT 1").get(userId) as unknown as
    | RawUserRow
    | undefined;
  if (!row || sanitizeUserStatus(row.status) !== "approved") {
    throw new AuthError(401, "Authentication required.");
  }
  if (!row.password_hash) {
    throw new AuthError(
      400,
      "Accounts without a local password cannot change passwords here.",
      "NO_LOCAL_PASSWORD",
    );
  }

  const currentPassword = typeof input.currentPassword === "string" ? input.currentPassword : "";
  if (!currentPassword) {
    throw new AuthError(400, "Current password is required.");
  }
  const currentValid = await verifyPassword(currentPassword, row.password_hash);
  if (!currentValid) {
    throw new AuthError(401, "Current password is incorrect.", "INVALID_CURRENT_PASSWORD");
  }

  const newPassword = typeof input.newPassword === "string" ? input.newPassword : "";
  if (newPassword === currentPassword) {
    throw new AuthError(400, "New password must be different from your current password.");
  }
  validatePasswordStrength(newPassword, {
    username: row.username,
    displayName: row.display_name,
    email: row.email,
  });

  const nextHash = await hashPassword(newPassword);
  const now = Date.now();
  const role: "admin" | "member" = row.role === "admin" ? "admin" : "member";

  db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(
    nextHash,
    now,
    row.id,
  );
  const deleted = db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.id);
  const revokedSessions = Number(deleted.changes || 0);
  const session = createSession(db, row.id, role);

  return {
    user: toPublicUser(row),
    token: session.token,
    expiresAt: session.expiresAt,
    ttlMs: session.ttlMs,
    revokedSessions,
  };
}

export function extractSessionToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const name = part.slice(0, eqIndex).trim();
    if (name === SESSION_COOKIE_NAME) {
      const val = part.slice(eqIndex + 1).trim();
      if (!val) return null;
      try {
        return decodeURIComponent(val);
      } catch {
        return null;
      }
    }
  }
  return null;
}

function deriveCloudflareUsername(db: DatabaseSync, email: string): string {
  const localPart = email.split("@")[0] ?? "user";
  const cleaned = localPart.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 24) || "user";
  const base = cleaned.length >= 3 ? cleaned : `${cleaned}_user`;
  let candidate = base;
  let suffix = 1;
  while (db.prepare("SELECT 1 FROM users WHERE username = ?").get(candidate)) {
    candidate = `${base.slice(0, 26)}_${suffix++}`;
  }
  return candidate;
}

function getOrProvisionCloudflareUser(db: DatabaseSync, emailRaw: string): PublicUser | null {
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;

  const existing = db
    .prepare("SELECT * FROM users WHERE email = ? LIMIT 1")
    .get(email) as unknown as RawUserRow | undefined;
  if (existing) {
    if (sanitizeUserStatus(existing.status) !== "approved") {
      return null;
    }
    return toPublicUser(existing);
  }

  const countRow = db.prepare("SELECT COUNT(*) AS count FROM users").get() as
    | { count: number }
    | undefined;
  const role = (countRow?.count ?? 0) === 0 ? "admin" : "member";
  const now = Date.now();
  const id = randomUUID();
  const username = deriveCloudflareUsername(db, email);
  const displayName = (email.split("@")[0] || username).slice(0, 60);

  db.prepare(
    `INSERT INTO users (id, username, display_name, email, password_hash, auth_provider, role, status, request_note, created_at, updated_at)
     VALUES (?, ?, ?, ?, NULL, 'cloudflare', ?, 'approved', NULL, ?, ?)`,
  ).run(id, username, displayName, email, role, now, now);

  const created = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as RawUserRow;
  return toPublicUser(created);
}

export function authenticateRequest(db: DatabaseSync, request: Request): PublicUser | null {
  const token = extractSessionToken(request);
  if (token) {
    const tokenHash = sha256Hex(token);
    const now = Date.now();
    const row = db
      .prepare(
        `SELECT u.*, s.expires_at, s.last_seen_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? LIMIT 1`,
      )
      .get(tokenHash) as unknown as (RawUserRow & { expires_at: number; last_seen_at: number }) | undefined;

    if (row) {
      const role: "admin" | "member" = row.role === "admin" ? "admin" : "member";
      const idleExpired = now - Number(row.last_seen_at || 0) > getSessionIdleMs(role);
      if (row.expires_at < now || idleExpired || sanitizeUserStatus(row.status) !== "approved") {
        db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
      } else {
        if (now - row.last_seen_at > 15 * 60 * 1000) {
          db.prepare("UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?").run(now, tokenHash);
        }
        return toPublicUser(row);
      }
    }
  }

  if (process.env.TRUST_CF_ACCESS === "true") {
    const cfEmail = request.headers.get("cf-access-authenticated-user-email");
    if (cfEmail) {
      return getOrProvisionCloudflareUser(db, cfEmail);
    }
  }

  return null;
}

export function requireAdmin(db: DatabaseSync, request: Request): PublicUser {
  const user = authenticateRequest(db, request);
  if (!user) {
    logSecurityEvent(db, request, {
      action: "security_admin_denied",
      detail: "Unauthenticated request to admin endpoint",
    });
    throw new AuthError(401, "Sign in as an administrator.");
  }
  if (user.role !== "admin") {
    logSecurityEvent(db, request, {
      action: "security_admin_denied",
      userId: user.id,
      username: user.username,
      detail: "Non-admin user attempted admin endpoint",
    });
    throw new AuthError(403, "Admin privileges required.");
  }
  return user;
}

export interface UserSyncSnapshot {
  study: StudyData;
  prefs: SyncedReadingPrefs | null;
  studyUpdatedAt: number;
  prefsUpdatedAt: number;
}

export function getUserSync(db: DatabaseSync, userId: string): UserSyncSnapshot {
  const row = db
    .prepare("SELECT study_json, prefs_json, study_updated_at, prefs_updated_at FROM user_sync WHERE user_id = ?")
    .get(userId) as
    | {
        study_json: string;
        prefs_json: string | null;
        study_updated_at: number;
        prefs_updated_at: number;
      }
    | undefined;

  if (!row) {
    return {
      study: createEmptyStudyData(),
      prefs: null,
      studyUpdatedAt: 0,
      prefsUpdatedAt: 0,
    };
  }

  const parsedStudy = parseStudyData(row.study_json) ?? createEmptyStudyData();
  let parsedPrefs: SyncedReadingPrefs | null = null;
  if (row.prefs_json) {
    try {
      parsedPrefs = sanitizeSyncedReadingPrefs(JSON.parse(row.prefs_json));
    } catch {
      parsedPrefs = null;
    }
  }

  return {
    study: parsedStudy,
    prefs: parsedPrefs,
    studyUpdatedAt: Number(row.study_updated_at || 0),
    prefsUpdatedAt: Number(row.prefs_updated_at || 0),
  };
}

export function putUserSync(
  db: DatabaseSync,
  userId: string,
  payload: { study?: unknown; prefs?: unknown },
): UserSyncSnapshot {
  const existing = getUserSync(db, userId);

  let nextStudy = existing.study;
  let studyUpdatedAt = existing.studyUpdatedAt;
  if (payload.study !== undefined) {
    const incomingStudy = parseStudyData(payload.study);
    if (!incomingStudy) {
      throw new AuthError(400, "Invalid study data payload.");
    }
    nextStudy = mergeStudyData(existing.study, incomingStudy);
    studyUpdatedAt = Date.now();
  }

  const serializedStudy = JSON.stringify(nextStudy);
  if (Buffer.byteLength(serializedStudy, "utf8") > MAX_SYNC_STUDY_BYTES) {
    throw new AuthError(413, "Study sync data exceeds the 2 MB account limit.");
  }

  let nextPrefs = existing.prefs;
  let prefsUpdatedAt = existing.prefsUpdatedAt;
  if (payload.prefs !== undefined && payload.prefs !== null) {
    const incomingPrefs = sanitizeSyncedReadingPrefs(payload.prefs);
    if (!incomingPrefs) {
      throw new AuthError(400, "Invalid reading preferences payload.");
    }
    if (!existing.prefs || incomingPrefs.updatedAt >= existing.prefs.updatedAt) {
      nextPrefs = incomingPrefs;
      prefsUpdatedAt = Math.max(incomingPrefs.updatedAt, Date.now());
    }
  }

  const now = Date.now();
  db.prepare(
    `INSERT INTO user_sync (user_id, study_json, prefs_json, study_updated_at, prefs_updated_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       study_json = excluded.study_json,
       prefs_json = excluded.prefs_json,
       study_updated_at = excluded.study_updated_at,
       prefs_updated_at = excluded.prefs_updated_at,
       updated_at = excluded.updated_at`,
  ).run(
    userId,
    serializedStudy,
    nextPrefs ? JSON.stringify(nextPrefs) : null,
    studyUpdatedAt,
    prefsUpdatedAt,
    now,
  );

  return {
    study: nextStudy,
    prefs: nextPrefs,
    studyUpdatedAt,
    prefsUpdatedAt,
  };
}

export function isHttpsRequest(request: Request): boolean {
  if (process.env.FORCE_SECURE_COOKIES?.trim().toLowerCase() === "true") {
    return true;
  }
  try {
    if (new URL(request.url).protocol === "https:") {
      return true;
    }
  } catch {
    // Ignore invalid request URL
  }
  if (!isTrustedProxyMode()) {
    return false;
  }
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  return proto === "https";
}

export function buildSessionCookie(
  token: string,
  secure: boolean,
  ttlMs = SESSION_TTL_MS,
): string {
  const maxAge = Math.max(60, Math.floor(ttlMs / 1000));
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

export function buildClearSessionCookie(secure: boolean): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure ? "; Secure" : ""}`;
}

function allowedCorsOrigin(request: Request): string | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  if (
    areNativeClientsAllowed() &&
    (origin === "capacitor://localhost" ||
      origin === "http://localhost" ||
      origin === "https://localhost")
  ) {
    return origin;
  }
  const extra = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (extra.includes(origin)) {
    return origin;
  }
  return null;
}

export function corsHeaders(request: Request): Record<string, string> {
  const origin = allowedCorsOrigin(request);
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Auth-Client",
    Vary: "Origin",
  };
}

export function handleCorsPreflight(request: Request): Response {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(request),
  });
}

export function jsonResponse(
  request: Request,
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...getBaseSecurityHeaders(isHttpsRequest(request)),
    ...corsHeaders(request),
    ...(init.headers ?? {}),
  });
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers,
  });
}

export function checkAuthRateLimit(request: Request): number | null {
  return authIpLimiter.checkAndRecord(getClientIp(request));
}

export function checkLoginAccountRateLimit(identifier: string, clientIp?: string): number | null {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return null;
  if (clientIp !== undefined) {
    const ipKey = `${clientIp.trim() || "unknown"}::${normalized}`;
    const ipRetry = loginAccountLimiter.check(ipKey);
    const globalRetry = loginAccountGlobalLimiter.check(normalized);
    if (ipRetry === null) return globalRetry;
    if (globalRetry === null) return ipRetry;
    return Math.max(ipRetry, globalRetry);
  }
  return loginAccountLimiter.check(normalized);
}

export function recordLoginAccountFailure(identifier: string, clientIp?: string): void {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return;
  if (clientIp !== undefined) {
    const ipKey = `${clientIp.trim() || "unknown"}::${normalized}`;
    loginAccountLimiter.record(ipKey);
    loginAccountGlobalLimiter.record(normalized);
    return;
  }
  loginAccountLimiter.record(normalized);
}

export function clearLoginAccountFailures(identifier: string, clientIp?: string): void {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return;
  if (clientIp !== undefined) {
    const ipKey = `${clientIp.trim() || "unknown"}::${normalized}`;
    loginAccountLimiter.clearKey(ipKey);
    return;
  }
  loginAccountLimiter.clearKey(normalized);
}

export function resetRateLimitForTests(): void {
  authIpLimiter.reset();
  loginAccountLimiter.reset();
  loginAccountGlobalLimiter.reset();
  resetSecurityLogThrottleForTests();
}
