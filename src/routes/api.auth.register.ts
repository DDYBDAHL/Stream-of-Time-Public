import { createFileRoute } from "@tanstack/react-router";
import {
  AuthError,
  buildSessionCookie,
  checkAuthRateLimit,
  countPendingUsers,
  createSession,
  getAuthServerConfig,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  logActivity,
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
          return jsonResponse(
            request,
            { error: "Too many sign-up attempts. Please try again shortly." },
            { status: 429, headers: { "Retry-After": String(retryAfter) } },
          );
        }

        try {
          const isNative = isNativeClientRequest(request);
          if (!isNative) {
            assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          }

          const body = await readJsonBody(request, 16 * 1024);
          const db = getDb();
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

          const { token } = createSession(db, user.id);
          const pendingUserCount = user.role === "admin" ? countPendingUsers(db) : 0;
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
              config: getAuthServerConfig(db, { authenticated: true }),
            },
            {
              status: 201,
              headers: {
                "Set-Cookie": buildSessionCookie(token, isHttpsRequest(request)),
              },
            },
          );
        } catch (error) {
          if (error instanceof AuthError) {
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
