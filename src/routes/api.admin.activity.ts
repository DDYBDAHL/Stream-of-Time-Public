import { createFileRoute } from "@tanstack/react-router";
import { listActivityLogs } from "@/lib/server/admin";
import {
  AuthError,
  handleCorsPreflight,
  jsonResponse,
  requireAdmin,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const Route = createFileRoute("/api/admin/activity")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      GET: ({ request }) => {
        try {
          const db = getDb();
          requireAdmin(db, request);
          const url = new URL(request.url);
          const rawLimit = Number.parseInt(url.searchParams.get("limit") || "", 10);
          const limit = Number.isFinite(rawLimit) ? rawLimit : 80;
          const action = url.searchParams.get("action") || undefined;
          const userId = url.searchParams.get("userId") || undefined;
          return jsonResponse(request, {
            logs: listActivityLogs(db, { limit, action, userId }),
          });
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(request, { error: "Failed to load activity logs." }, { status: 500 });
        }
      },
    },
  },
});
