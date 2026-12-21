import { createFileRoute } from "@tanstack/react-router";
import {
  AuthError,
  buildSessionCookie,
  checkAuthRateLimit,
  countPendingUsers,
  countUserActiveSessions,
  createSession,
  getAuthServerConfig,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  logActivity,
  logSecurityEvent,
  registerUser,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import {
  assertSameOriginForCookieAuth,
  isNativeClientRequest,
  readJsonBody,
} from "@/lib/server/security";

export const Route = createFileRoute("/api/auth/register")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      POST: async ({ request }) => {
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
            detail: "Rate limited registration attempts from IP",
            meta: { retryAfter },
          });
          return jsonResponse(
            request,
            { error: "Too many sign-up attempts. Please try again shortly." },
            { status: 429, headers: { "Retry-After": String(retryAfter) } },
          );
        }

        const https = isHttpsRequest(request);
        let db = null;
        try {
          const isNative = isNativeClientRequest(request);
          if (!isNative || request.headers.has("cookie")) {
            assertSameOriginForCookieAuth(request, https);
          }

          const body = await readJsonBody(request, 16 * 1024);
          db = getDb();
          const user = await registerUser(db, {
            username: typeof body.username === "string" ? body.username : undefined,
            displayName: typeof body.displayName === "string" ? body.displayName : undefined,
            password: typeof body.password === "string" ? body.password : undefined,
            inviteCode: typeof body.inviteCode === "string" ? body.inviteCode : undefined,
            requestNote: typeof body.requestNote === "string" ? body.requestNote : undefined,
          });

          if (user.status === "pending") {
            logActivity(db, {
              userId: user.id,
              username: user.username,
              action: "register",
              detail: "Requested account access (pending approval)",
              meta: { role: user.role, status: user.status },
            });
            return jsonResponse(
              request,
              {
                pending: true,
                user,
                message:
                  "Account request submitted! Wait for an administrator to approve your account before signing in.",
                config: getAuthServerConfig(db, { authenticated: false }),
              },
              { status: 202 },
            );
          }

          const { token, ttlMs } = createSession(db, user.id, user.role);
          const pendingUserCount = user.role === "admin" ? countPendingUsers(db) : 0;
          const activeSessionCount = countUserActiveSessions(db, user.id);
          logActivity(db, {
            userId: user.id,
            username: user.username,
            action: "register",
            detail: `Created ${user.role} account`,
            meta: { role: user.role, status: user.status },
          });
          return jsonResponse(
            request,
            {
              pending: false,
              user,
              ...(isNative ? { token } : {}),
              pendingUserCount,
              activeSessionCount,
              config: getAuthServerConfig(db, { authenticated: true }),
            },
            {
              status: 201,
              headers: {
                "Set-Cookie": buildSessionCookie(token, https, ttlMs),
              },
            },
          );
        } catch (error) {
          if (error instanceof AuthError) {
            if (error.code === "CSRF_BLOCKED") {
              if (!db) {
                try {
                  db = getDb();
                } catch {
                  db = null;
                }
              }
              logSecurityEvent(db, request, {
                action: "security_csrf_blocked",
                detail: "Blocked cross-site registration request",
              });
            } else if (error.code === "INVALID_INVITE") {
              logSecurityEvent(db, request, {
                action: "security_invite_failed",
                detail: "Invalid or missing invite code during sign-up",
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
            { error: "Could not create account." },
            { status: 500 },
          );
        }
      },
    },
  },
});
