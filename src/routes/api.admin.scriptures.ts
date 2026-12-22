import { createFileRoute } from "@tanstack/react-router";
import { MAX_SCRIPTURE_FILE_BYTES } from "@/lib/scripture-import";
import type {
  AdminScriptureUpdateInput,
  AdminScriptureUploadInput,
} from "@/lib/scripture-types";
import {
  AuthError,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  requireAdmin,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { assertSameOriginForCookieAuth, readJsonBody } from "@/lib/server/security";
import {
  deleteAdminCustomScripture,
  getAdminScripturesView,
  getPublicScriptureCatalog,
  saveAdminCustomScripture,
  updateAdminCustomScripture,
} from "@/lib/server/scripture";

export const Route = createFileRoute("/api/admin/scriptures")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      GET: ({ request }) => {
        try {
          const db = getDb();
          requireAdmin(db, request);
          const url = new URL(request.url);
          const refresh = url.searchParams.get("refresh") === "1";
          return jsonResponse(request, getAdminScripturesView(db, { refresh }));
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          console.error("[api/admin/scriptures] Failed to list scriptures:", error);
          return jsonResponse(
            request,
            { error: "Failed to load custom scripture translations." },
            { status: 500 },
          );
        }
      },
      POST: async ({ request }) => {
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          const db = getDb();
          const admin = requireAdmin(db, request);
          const body = await readJsonBody<AdminScriptureUploadInput>(
            request,
            MAX_SCRIPTURE_FILE_BYTES + 256 * 1024,
          );
          const item = saveAdminCustomScripture(db, admin, body);
          return jsonResponse(
            request,
            {
              ok: true,
              item,
              view: getAdminScripturesView(db),
              catalog: getPublicScriptureCatalog(db, { includeCustom: true }),
            },
            { status: 201 },
          );
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          console.error("[api/admin/scriptures] Failed to save scripture:", error);
          return jsonResponse(
            request,
            { error: "Failed to save custom scripture translation." },
            { status: 500 },
          );
        }
      },
      PATCH: async ({ request }) => {
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          const db = getDb();
          const admin = requireAdmin(db, request);
          const body = await readJsonBody<AdminScriptureUpdateInput>(request, 32 * 1024);
          const item = updateAdminCustomScripture(db, admin, body);
          return jsonResponse(request, {
            ok: true,
            item,
            view: getAdminScripturesView(db),
            catalog: getPublicScriptureCatalog(db, { includeCustom: true }),
          });
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          console.error("[api/admin/scriptures] Failed to update scripture:", error);
          return jsonResponse(
            request,
            { error: "Failed to update custom scripture metadata." },
            { status: 500 },
          );
        }
      },
      DELETE: async ({ request }) => {
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          const db = getDb();
          const admin = requireAdmin(db, request);

          const url = new URL(request.url);
          let collection = url.searchParams.get("collection")?.trim() ?? "";
          let id = url.searchParams.get("id")?.trim() ?? "";
          if (!collection || !id) {
            const ct = request.headers.get("content-type")?.toLowerCase() ?? "";
            if (ct.includes("application/json")) {
              const body = await readJsonBody<{ collection?: string; id?: string }>(
                request,
                16 * 1024,
              );
              if (!collection && typeof body.collection === "string") {
                collection = body.collection.trim();
              }
              if (!id && typeof body.id === "string") {
                id = body.id.trim();
              }
            }
          }

          deleteAdminCustomScripture(db, admin, collection, id);
          return jsonResponse(request, {
            ok: true,
            view: getAdminScripturesView(db),
            catalog: getPublicScriptureCatalog(db, { includeCustom: true }),
          });
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          console.error("[api/admin/scriptures] Failed to delete scripture:", error);
          return jsonResponse(
            request,
            { error: "Failed to delete custom scripture translation." },
            { status: 500 },
          );
        }
      },
    },
  },
});
