import { createFileRoute } from "@tanstack/react-router";
import { jsonResponse } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: ({ request }) => {
        try {
          const db = getDb();
          db.prepare("SELECT 1").get();
          return jsonResponse(request, { ok: true, db: "sqlite", version: "1.0.0" });
        } catch (error) {
          console.error("[api/health] Database check failed:", error);
          return jsonResponse(
            request,
            {
              ok: false,
              error: "Database unavailable",
            },
            { status: 500 },
          );
        }
      },
    },
  },
});
