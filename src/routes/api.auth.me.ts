import { createFileRoute } from "@tanstack/react-router";
import {
  authenticateRequest,
  countPendingUsers,
  countUserActiveSessions,
  getAuthServerConfig,
  handleCorsPreflight,
  jsonResponse,
} from "@/lib/server/auth";
import { getDb, resolveDbPath } from "@/lib/server/db";

export const Route = createFileRoute("/api/auth/me")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      GET: ({ request }) => {
        try {
          const db = getDb();
          const user = authenticateRequest(db, request);
          const config = getAuthServerConfig(db, { authenticated: Boolean(user) });
          const pendingUserCount = user?.role === "admin" ? countPendingUsers(db) : 0;
          const activeSessionCount = user ? countUserActiveSessions(db, user.id) : 0;
          return jsonResponse(request, { user, config, pendingUserCount, activeSessionCount });
        } catch (error) {
          const fallbackConfig = getAuthServerConfig(undefined, { authenticated: false });
          console.error(`[api/auth/me] Failed to open SQLite database at ${resolveDbPath()}:`, error);
          return jsonResponse(
            request,
            {
              user: null,
              config: { ...fallbackConfig, accountsEnabled: false },
              pendingUserCount: 0,
              error: "Account service unavailable.",
            },
            { status: 503 },
          );
        }
      },
    },
  },
});
