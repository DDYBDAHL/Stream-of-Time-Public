import { createFileRoute } from "@tanstack/react-router";
import {
  AuthError,
  buildSessionCookie,
  checkAuthRateLimit,
  checkLoginAccountRateLimit,
  clearLoginAccountFailures,
  countPendingUsers,
  createSession,
  getAuthServerConfig,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  logActivity,
  loginUser,
  recordLoginAccountFailure,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import {
  assertSameOriginForCookieAuth,
  isNativeClientRequest,
  readJsonBody,
} from "@/lib/server/security";

export const Route = createFileRoute("/api/auth/login")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      POST: async ({ request }) => {
        const retryAfter = checkAuthRateLimit(request);
        if (retryAfter != null) {
          return jsonResponse(
            request,
            { error: "Too many sign-in attempts. Please try again shortly." },
            { status: 429, headers: { "Retry-After": String(retryAfter) } },
          );
        }

        let usernameAttempt = "";
        try {
          const isNative = isNativeClientRequest(request);
          if (!isNative) {
            assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          }

          const body = await readJsonBody(request, 16 * 1024);
          usernameAttempt = typeof body.username === "string" ? body.username : "";

          const accountRetryAfter = checkLoginAccountRateLimit(usernameAttempt);
          if (accountRetryAfter != null) {
            return jsonResponse(
              request,
              { error: "Too many sign-in attempts for this account. Please try again shortly." },
              { status: 429, headers: { "Retry-After": String(accountRetryAfter) } },
            );
          }

          const db = getDb();
          const user = await loginUser(db, {
            username: typeof body.username === "string" ? body.username : undefined,
            password: typeof body.password === "string" ? body.password : undefined,
          });
          clearLoginAccountFailures(usernameAttempt);

          const { token } = createSession(db, user.id);
          const pendingUserCount = user.role === "admin" ? countPendingUsers(db) : 0;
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
              config: getAuthServerConfig(db, { authenticated: true }),
            },
            {
              status: 200,
              headers: {
                "Set-Cookie": buildSessionCookie(token, isHttpsRequest(request)),
              },
            },
          );
        } catch (error) {
          if (error instanceof AuthError) {
            if (error.status === 401 && usernameAttempt.trim()) {
              recordLoginAccountFailure(usernameAttempt);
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
