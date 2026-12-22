import { createFileRoute } from "@tanstack/react-router";
import { AuthError, handleCorsPreflight, jsonResponse } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { authorizeScriptureRequest, getPublicScriptureCatalog } from "@/lib/server/scripture";

export const Route = createFileRoute("/api/scripture/catalog")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      GET: ({ request }) => {
        try {
          const db = getDb();
          authorizeScriptureRequest(db, request);
          return jsonResponse(request, getPublicScriptureCatalog(db, { includeCustom: true }));
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(
              request,
              { error: error.message, ...(error.code ? { code: error.code } : {}) },
              { status: error.status },
            );
          }
          console.error("[api/scripture/catalog] Failed to load catalog:", error);
          return jsonResponse(
            request,
            { error: "Could not load scripture catalog." },
            { status: 500 },
          );
        }
      },
    },
  },
});
