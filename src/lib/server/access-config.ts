import type { DatabaseSync } from "node:sqlite";
import type {
  AdminAccessSettingsInput,
  AdminAccessSettingsView,
  PublicUser,
} from "../auth-types.ts";
import { logActivity } from "./activity.ts";

export const ACCESS_SETTINGS_KEY = "access_config";

export interface StoredAccessConfig {
  requireLogin: boolean;
  requireApproval: boolean;
  allowRegistration: boolean;
}

export interface EffectiveAccessConfigResult {
  config: StoredAccessConfig;
  source: "database" | "env";
  updatedAt: number | null;
  updatedBy: string | null;
}

export function getEnvAccessConfig(): StoredAccessConfig {
  return {
    requireLogin: process.env.REQUIRE_LOGIN?.trim().toLowerCase() !== "false",
    requireApproval: process.env.REQUIRE_APPROVAL?.trim().toLowerCase() !== "false",
    allowRegistration: process.env.ALLOW_REGISTRATION?.trim().toLowerCase() !== "false",
  };
}

function parseStoredAccessConfig(raw: unknown): StoredAccessConfig | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  return {
    requireLogin: obj.requireLogin !== false,
    requireApproval: obj.requireApproval !== false,
    allowRegistration: obj.allowRegistration !== false,
  };
}

export function getEffectiveAccessConfig(db?: DatabaseSync): EffectiveAccessConfigResult {
  const envConfig = getEnvAccessConfig();

  if (db) {
    try {
      const row = db
        .prepare("SELECT value_json, updated_at, updated_by FROM app_settings WHERE key = ? LIMIT 1")
        .get(ACCESS_SETTINGS_KEY) as
        | { value_json: string; updated_at: number; updated_by: string | null }
        | undefined;
      if (row) {
        const parsed = parseStoredAccessConfig(JSON.parse(row.value_json));
        if (parsed) {
          return {
            config: parsed,
            source: "database",
            updatedAt: Number(row.updated_at || 0) || null,
            updatedBy: row.updated_by ? String(row.updated_by) : null,
          };
        }
      }
    } catch {
      // Fall back to environment defaults
    }
  }

  return {
    config: envConfig,
    source: "env",
    updatedAt: null,
    updatedBy: null,
  };
}

export function getAdminAccessSettingsView(db: DatabaseSync): AdminAccessSettingsView {
  const effective = getEffectiveAccessConfig(db);
  return {
    source: effective.source,
    requireLogin: effective.config.requireLogin,
    requireApproval: effective.config.requireApproval,
    allowRegistration: effective.config.allowRegistration,
    updatedAt: effective.updatedAt,
    updatedBy: effective.updatedBy,
  };
}

export function saveAdminAccessSettings(
  db: DatabaseSync,
  actor: PublicUser,
  input: AdminAccessSettingsInput,
): AdminAccessSettingsView {
  const next: StoredAccessConfig = {
    requireLogin: Boolean(input.requireLogin),
    requireApproval: Boolean(input.requireApproval),
    allowRegistration: Boolean(input.allowRegistration),
  };

  const now = Date.now();
  db.prepare(
    `INSERT INTO app_settings (key, value_json, updated_at, updated_by)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value_json = excluded.value_json,
       updated_at = excluded.updated_at,
       updated_by = excluded.updated_by`,
  ).run(ACCESS_SETTINGS_KEY, JSON.stringify(next), now, actor.username);

  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_access_config",
    detail: `Access policy: login=${next.requireLogin ? "required" : "optional"}, approval=${next.requireApproval ? "required" : "auto"}, signup=${next.allowRegistration ? "open" : "closed"}`,
    meta: { ...next },
  });

  return getAdminAccessSettingsView(db);
}
