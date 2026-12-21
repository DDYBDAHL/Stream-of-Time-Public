import { createFileRoute } from "@tanstack/react-router";
import {
  getAdminAccessSettingsView,
  saveAdminAccessSettings,
} from "@/lib/server/access-config";
import {
  adminDeleteUser,
  adminResetUserPassword,
  adminRevokeUserSessions,
  adminSetUserRole,
  adminSetUserStatus,
  listUsersWithStats,
} from "@/lib/server/admin";
import {
  AuthError,
  getAuthServerConfig,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  requireAdmin,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { assertSameOriginForCookieAuth, readJsonBody } from "@/lib/server/security";

export const Route = createFileRoute("/api/admin/users")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      GET: ({ request }) => {
        try {
          const db = getDb();
          requireAdmin(db, request);
          return jsonResponse(request, {
            ...listUsersWithStats(db),
            access: getAdminAccessSettingsView(db),
          });
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(request, { error: "Failed to load users." }, { status: 500 });
        }
      },
      PATCH: async ({ request }) => {
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          const db = getDb();
          const admin = requireAdmin(db, request);

          const body = await readJsonBody(request, 64 * 1024);

          const action = typeof body.action === "string" ? body.action : "";
          const userId = typeof body.userId === "string" ? body.userId : "";

          if (action === "approve") {
            const user = adminSetUserStatus(db, admin, userId, "approved");
            return jsonResponse(request, { ok: true, user });
          }

          if (action === "deny") {
            const user = adminSetUserStatus(db, admin, userId, "denied");
            return jsonResponse(request, { ok: true, user });
          }

          if (action === "update_access") {
            const access = saveAdminAccessSettings(db, admin, {
              requireLogin: body.requireLogin !== false,
              requireApproval: body.requireApproval !== false,
              allowRegistration: body.allowRegistration !== false,
            });
            return jsonResponse(request, {
              ok: true,
              access,
              config: getAuthServerConfig(db, { authenticated: true }),
            });
          }

          if (action === "set_role") {
            const role = body.role === "admin" ? "admin" : body.role === "member" ? "member" : null;
            if (!role) {
              return jsonResponse(request, { error: "Role must be admin or member." }, { status: 400 });
            }
            const user = adminSetUserRole(db, admin, userId, role);
            return jsonResponse(request, { ok: true, user });
          }

          if (action === "reset_password") {
            const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
            await adminResetUserPassword(db, admin, userId, newPassword);
            return jsonResponse(request, { ok: true });
          }

          if (action === "revoke_sessions") {
            const revoked = adminRevokeUserSessions(db, admin, userId);
            return jsonResponse(request, { ok: true, revoked });
          }

          return jsonResponse(request, { error: "Unknown user action." }, { status: 400 });
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(request, { error: "Failed to update user." }, { status: 500 });
        }
      },
      DELETE: async ({ request }) => {
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          const db = getDb();
          const admin = requireAdmin(db, request);

          const url = new URL(request.url);
          let userId = url.searchParams.get("userId")?.trim() ?? "";
          if (!userId) {
            const ct = request.headers.get("content-type")?.toLowerCase() ?? "";
            if (ct.includes("application/json")) {
              const body = await readJsonBody(request, 16 * 1024);
              if (typeof body.userId === "string") {
                userId = body.userId.trim();
              }
            }
          }

          adminDeleteUser(db, admin, userId);
          return jsonResponse(request, { ok: true });
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(request, { error: "Failed to delete user." }, { status: 500 });
        }
      },
    },
  },
});
