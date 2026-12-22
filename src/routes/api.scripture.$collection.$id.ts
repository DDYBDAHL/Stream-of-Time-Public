import { createFileRoute } from "@tanstack/react-router";
import { AuthError, handleCorsPreflight, jsonResponse } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { authorizeScriptureRequest, serveScriptureResponse } from "@/lib/server/scripture";

export const Route = createFileRoute("/api/scripture/$collection/$id")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      GET: async ({ request, params }) => {
        try {
          const db = getDb();
          authorizeScriptureRequest(db, request);
          return await serveScriptureResponse(request, params.collection, params.id, { db });
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(
              request,
              { error: error.message, ...(error.code ? { code: error.code } : {}) },
              { status: error.status },
            );
          }
          console.error("[api/scripture] Failed to serve scripture:", error);
          return jsonResponse(
            request,
            { error: "Could not load scripture text." },
            { status: 500 },
          );
        }
      },
    },
  },
});
