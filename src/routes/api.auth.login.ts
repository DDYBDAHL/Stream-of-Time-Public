import { createFileRoute } from "@tanstack/react-router";
import {
  AuthError,
  buildSessionCookie,
  checkAuthRateLimit,
  checkLoginAccountRateLimit,
  clearLoginAccountFailures,
  countPendingUsers,
  countUserActiveSessions,
  createSession,
  getAuthServerConfig,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  logActivity,
  logSecurityEvent,
  loginUser,
  recordLoginAccountFailure,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import {
  assertSameOriginForCookieAuth,
  getClientIp,
  isNativeClientRequest,
  readJsonBody,
} from "@/lib/server/security";

export const Route = createFileRoute("/api/auth/login")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      POST: async ({ request }) => {
        const clientIp = getClientIp(request);
        const retryAfter = checkAuthRateLimit(request);
        if (retryAfter != null) {
          let dbForLog = null;
          try {
            dbForLog = getDb();
          } catch {
            dbForLog = null;
          }
          logSecurityEvent(dbForLog, request, {
            action: "security_rate_limited",
            detail: "Rate limited login attempts from IP",
            meta: { retryAfter },
          });
          return jsonResponse(
            request,
            { error: "Too many sign-in attempts. Please try again shortly." },
            { status: 429, headers: { "Retry-After": String(retryAfter) } },
          );
        }

        const https = isHttpsRequest(request);
        let db = null;
        let usernameAttempt = "";
        try {
          const isNative = isNativeClientRequest(request);
          if (!isNative || request.headers.has("cookie")) {
            assertSameOriginForCookieAuth(request, https);
          }

          const body = await readJsonBody(request, 16 * 1024);
          usernameAttempt = typeof body.username === "string" ? body.username : "";

          db = getDb();
          const accountRetryAfter = checkLoginAccountRateLimit(usernameAttempt, clientIp);
          if (accountRetryAfter != null) {
            logSecurityEvent(db, request, {
              action: "security_rate_limited",
              username: usernameAttempt.slice(0, 64) || null,
              detail: "Rate limited login attempts for account",
              meta: { retryAfter: accountRetryAfter },
            });
            return jsonResponse(
              request,
              { error: "Too many sign-in attempts for this account. Please try again shortly." },
              { status: 429, headers: { "Retry-After": String(accountRetryAfter) } },
            );
          }

          const user = await loginUser(db, {
            username: typeof body.username === "string" ? body.username : undefined,
            password: typeof body.password === "string" ? body.password : undefined,
          });
          clearLoginAccountFailures(usernameAttempt, clientIp);

          const { token, ttlMs } = createSession(db, user.id, user.role);
          const pendingUserCount = user.role === "admin" ? countPendingUsers(db) : 0;
          const activeSessionCount = countUserActiveSessions(db, user.id);
          logActivity(db, {
            userId: user.id,
            username: user.username,
            action: "login",
            detail: "Signed in",
          });
          return jsonResponse(
            request,
            {
              user,
              ...(isNative ? { token } : {}),
              pendingUserCount,
              activeSessionCount,
              config: getAuthServerConfig(db, { authenticated: true }),
            },
            {
              status: 200,
              headers: {
                "Set-Cookie": buildSessionCookie(token, https, ttlMs),
              },
            },
          );
        } catch (error) {
          if (error instanceof AuthError) {
            if (error.status === 401 && usernameAttempt.trim()) {
              recordLoginAccountFailure(usernameAttempt, clientIp);
              logSecurityEvent(db, request, {
                action: "security_login_failed",
                username: usernameAttempt.slice(0, 64),
                detail: "Failed sign-in attempt",
              });
            } else if (error.code === "CSRF_BLOCKED") {
              if (!db) {
                try {
                  db = getDb();
                } catch {
                  db = null;
                }
              }
              logSecurityEvent(db, request, {
                action: "security_csrf_blocked",
                detail: "Blocked cross-site login request",
              });
            }
            return jsonResponse(
              request,
              { error: error.message, ...(error.code ? { code: error.code } : {}) },
              { status: error.status },
            );
          }
          return jsonResponse(
            request,
            { error: "Could not sign in." },
            { status: 500 },
          );
        }
      },
    },
  },
});
