import { createFileRoute } from "@tanstack/react-router";
import {
  AuthError,
  authenticateRequest,
  buildClearSessionCookie,
  deleteSession,
  extractSessionToken,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  logActivity,
  logSecurityEvent,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { assertSameOriginForCookieAuth } from "@/lib/server/security";

export const Route = createFileRoute("/api/auth/logout")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      POST: ({ request }) => {
        let db = null;
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          db = getDb();
          const user = authenticateRequest(db, request);
          const token = extractSessionToken(request);
          deleteSession(db, token);
          if (user) {
            logActivity(db, {
              userId: user.id,
              username: user.username,
              action: "logout",
              detail: "Signed out",
            });
          }
          return jsonResponse(
            request,
            { ok: true },
            {
              status: 200,
              headers: {
                "Set-Cookie": buildClearSessionCookie(isHttpsRequest(request)),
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
                detail: "Blocked cross-site logout request",
              });
            }
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(request, { error: "Could not sign out." }, { status: 500 });
        }
      },
    },
  },
});
