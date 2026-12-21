import { createFileRoute } from "@tanstack/react-router";
import {
  AuthError,
  authenticateRequest,
  countUserActiveSessions,
  extractSessionToken,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  listUserSessions,
  logActivity,
  logSecurityEvent,
  revokeOtherUserSessions,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { assertSameOriginForCookieAuth, isNativeClientRequest } from "@/lib/server/security";

export const Route = createFileRoute("/api/auth/sessions")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      GET: ({ request }) => {
        try {
          const db = getDb();
          const user = authenticateRequest(db, request);
          if (!user) {
            return jsonResponse(request, { error: "Authentication required." }, { status: 401 });
          }
          const token = extractSessionToken(request);
          const sessions = listUserSessions(db, user.id, token);
          return jsonResponse(request, {
            activeSessionCount: sessions.length,
            sessions,
          });
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(
              request,
              { error: error.message, ...(error.code ? { code: error.code } : {}) },
              { status: error.status },
            );
          }
          return jsonResponse(request, { error: "Could not load sessions." }, { status: 500 });
        }
      },
      DELETE: ({ request }) => {
        let db = null;
        try {
          const https = isHttpsRequest(request);
          if (!isNativeClientRequest(request) || request.headers.has("cookie")) {
            assertSameOriginForCookieAuth(request, https);
          }
          db = getDb();
          const user = authenticateRequest(db, request);
          if (!user) {
            return jsonResponse(request, { error: "Authentication required." }, { status: 401 });
          }
          const token = extractSessionToken(request);
          const revoked = revokeOtherUserSessions(db, user.id, token);
          const activeSessionCount = countUserActiveSessions(db, user.id);
          if (revoked > 0) {
            logActivity(db, {
              userId: user.id,
              username: user.username,
              action: "sessions_revoked_others",
              detail: `Signed out ${revoked} other active session${revoked === 1 ? "" : "s"}`,
              meta: { revoked },
            });
          }
          return jsonResponse(request, { ok: true, revoked, activeSessionCount });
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
                detail: "Blocked cross-site session revocation request",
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
            { error: "Could not revoke other sessions." },
            { status: 500 },
          );
        }
      },
    },
  },
});
