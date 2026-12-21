import { createFileRoute } from "@tanstack/react-router";
import {
  AuthError,
  authenticateRequest,
  getUserSync,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  logActivity,
  putUserSync,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { assertSameOriginForCookieAuth, readJsonBody } from "@/lib/server/security";

export const Route = createFileRoute("/api/sync")({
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
          return jsonResponse(request, getUserSync(db, user.id));
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(
            request,
            { error: "Could not load synced study data." },
            { status: 500 },
          );
        }
      },
      PUT: async ({ request }) => {
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          const db = getDb();
          const user = authenticateRequest(db, request);
          if (!user) {
            return jsonResponse(request, { error: "Authentication required." }, { status: 401 });
          }

          const body = await readJsonBody(request, 2 * 1024 * 1024);
          const snapshot = putUserSync(db, user.id, {
            study: body.study,
            prefs: body.prefs,
          });
          logActivity(db, {
            userId: user.id,
            username: user.username,
            action: "sync",
            detail: "Synced study notes & preferences",
            throttleMs: 10 * 60 * 1000,
          });
          return jsonResponse(request, snapshot);
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(
            request,
            { error: "Could not save synced study data." },
            { status: 500 },
          );
        }
      },
    },
  },
});
