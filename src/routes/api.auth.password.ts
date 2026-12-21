import { createFileRoute } from "@tanstack/react-router";
import {
  AuthError,
  authenticateRequest,
  buildSessionCookie,
  changeUserPassword,
  checkAuthRateLimit,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  logActivity,
  logSecurityEvent,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import {
  assertSameOriginForCookieAuth,
  isNativeClientRequest,
  readJsonBody,
} from "@/lib/server/security";

export const Route = createFileRoute("/api/auth/password")({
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
            detail: "Rate limited password change attempt",
            meta: { retryAfter },
          });
          return jsonResponse(
            request,
            { error: "Too many password change attempts. Please try again shortly." },
            { status: 429, headers: { "Retry-After": String(retryAfter) } },
          );
        }

        const https = isHttpsRequest(request);
        let db = null;
        let currentUser: { id: string; username: string } | null = null;
        try {
          const isNative = isNativeClientRequest(request);
          if (!isNative || request.headers.has("cookie")) {
            assertSameOriginForCookieAuth(request, https);
          }

          db = getDb();
          const user = authenticateRequest(db, request);
          if (!user) {
            return jsonResponse(request, { error: "Authentication required." }, { status: 401 });
          }
          currentUser = user;

          const body = await readJsonBody(request, 16 * 1024);
          const result = await changeUserPassword(db, user.id, {
            currentPassword:
              typeof body.currentPassword === "string" ? body.currentPassword : undefined,
            newPassword: typeof body.newPassword === "string" ? body.newPassword : undefined,
          });

          logActivity(db, {
            userId: user.id,
            username: user.username,
            action: "password_change",
            detail: "Changed account password and rotated session",
            meta: { revokedSessions: result.revokedSessions },
          });

          return jsonResponse(
            request,
            {
              ok: true,
              revokedSessions: result.revokedSessions,
              activeSessionCount: 1,
              ...(isNative ? { token: result.token } : {}),
            },
            {
              status: 200,
              headers: {
                "Set-Cookie": buildSessionCookie(result.token, https, result.ttlMs),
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
                detail: "Blocked cross-site password change request",
              });
            } else if (error.code === "INVALID_CURRENT_PASSWORD" && currentUser) {
              logSecurityEvent(db, request, {
                action: "security_password_change_failed",
                userId: currentUser.id,
                username: currentUser.username,
                detail: "Incorrect current password during password change",
              });
            }
            return jsonResponse(
              request,
              { error: error.message, ...(error.code ? { code: error.code } : {}) },
              { status: error.status },
            );
          }
          return jsonResponse(request, { error: "Could not change password." }, { status: 500 });
        }
      },
    },
  },
});
