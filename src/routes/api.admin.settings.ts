import { createFileRoute } from "@tanstack/react-router";
import type { AdminAiSettingsInput } from "@/lib/ai-types";
import {
  AiConfigError,
  getAdminAiSettingsView,
  getPublicAiConfig,
  resetAdminAiSettings,
  saveAdminAiSettings,
} from "@/lib/server/ai-config";
import {
  AuthError,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  requireAdmin,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { assertSameOriginForCookieAuth, readJsonBody } from "@/lib/server/security";

export const Route = createFileRoute("/api/admin/settings")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      GET: ({ request }) => {
        try {
          const db = getDb();
          requireAdmin(db, request);
          return jsonResponse(request, getAdminAiSettingsView(db));
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(
            request,
            { error: "Failed to load admin AI settings." },
            { status: 500 },
          );
        }
      },
      PUT: async ({ request }) => {
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          const db = getDb();
          const admin = requireAdmin(db, request);
          const body = await readJsonBody<AdminAiSettingsInput>(request, 64 * 1024);
          const settings = saveAdminAiSettings(db, admin, body);
          return jsonResponse(request, { settings, ai: getPublicAiConfig(db) });
        } catch (error) {
          if (error instanceof AuthError || error instanceof AiConfigError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(
            request,
            { error: "Failed to save AI settings." },
            { status: 500 },
          );
        }
      },
      DELETE: ({ request }) => {
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          const db = getDb();
          const admin = requireAdmin(db, request);
          const settings = resetAdminAiSettings(db, admin);
          return jsonResponse(request, { settings, ai: getPublicAiConfig(db) });
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(
            request,
            { error: "Failed to reset AI settings." },
            { status: 500 },
          );
        }
      },
    },
  },
});
