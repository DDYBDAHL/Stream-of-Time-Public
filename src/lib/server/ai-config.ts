import type { DatabaseSync } from "node:sqlite";
import type {
  AdminAiEndpoint,
  AdminAiEndpointInput,
  AdminAiSettingsInput,
  AdminAiSettingsView,
  AiProviderKind,
  AiThinkingMode,
  PublicAiConfig,
} from "../ai-types.ts";
import type { PublicUser } from "../auth-types.ts";
import { logActivity } from "./activity.ts";

export const AI_SETTINGS_KEY = "ai_config";
export const MIN_AI_REPLY_TOKENS = 128;
export const MAX_AI_REPLY_TOKENS = 8192;

export class AiConfigError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface StoredAiEndpoint {
  id: string;
  label: string;
  provider: AiProviderKind;
  baseUrl: string;
  model: string;
  apiKey: string;
  thinking: AiThinkingMode;
  numCtx: number;
}

export interface StoredAiConfig {
  enabled: boolean;
  activeEndpointId: string;
  allowUserEndpointSwitch: boolean;
  endpoints: StoredAiEndpoint[];
  searxngUrl: string;
  searxngEnabled: boolean;
  requireAuth: boolean;
  maxTurns: number;
  maxTokens: number;
  systemPromptExtra: string;
}

export interface EffectiveAiConfigResult {
  config: StoredAiConfig;
  source: "database" | "env" | "none";
  envConfigured: boolean;
  updatedAt: number | null;
  updatedBy: string | null;
}

const BLOCKED_METADATA_HOSTS = new Set([
  "169.254.169.254",
  "169.254.170.2",
  "metadata.google.internal",
  "metadata.goog",
  "fd00:ec2::254",
  "::ffff:169.254.169.254",
  "::ffff:169.254.170.2",
  "::ffff:a9fe:a9fe",
  "::ffff:a9fe:aa02",
]);

function getAllowedAiHosts(): string[] {
  const raw = process.env.AI_ALLOWED_HOSTS?.trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function canReuseStoredApiKey(
  storedBaseUrl: string | undefined,
  targetBaseUrl: string,
): boolean {
  if (!storedBaseUrl || !targetBaseUrl) return false;
  try {
    return new URL(storedBaseUrl).origin === new URL(targetBaseUrl).origin;
  } catch {
    return false;
  }
}

export function normalizeHttpUrl(raw: string, fieldLabel = "URL"): string {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) {
    throw new AiConfigError(`${fieldLabel} is required.`);
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AiConfigError(`${fieldLabel} must be a valid http:// or https:// URL.`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AiConfigError(`${fieldLabel} must start with http:// or https://.`);
  }
  if (parsed.username || parsed.password) {
    throw new AiConfigError(`${fieldLabel} must not include embedded credentials.`);
  }

  const rawHostname = parsed.hostname.toLowerCase();
  const bareHostname = rawHostname.replace(/^\[|\]$/g, "");
  if (BLOCKED_METADATA_HOSTS.has(bareHostname) || BLOCKED_METADATA_HOSTS.has(rawHostname)) {
    throw new AiConfigError(`${fieldLabel} cannot target cloud metadata endpoints.`);
  }

  const allowedHosts = getAllowedAiHosts();
  if (allowedHosts.length > 0) {
    const hostWithPort = parsed.host.toLowerCase();
    if (
      !allowedHosts.includes(bareHostname) &&
      !allowedHosts.includes(rawHostname) &&
      !allowedHosts.includes(hostWithPort)
    ) {
      throw new AiConfigError(`${fieldLabel} host is not in AI_ALLOWED_HOSTS.`);
    }
  }

  return parsed.toString().replace(/\/+$/, "");
}

function tryNormalizeOptionalHttpUrl(raw: string | undefined): string {
  if (!raw || !raw.trim()) return "";
  try {
    return normalizeHttpUrl(raw);
  } catch {
    return "";
  }
}

export function maskApiKey(key?: string | null): { hasApiKey: boolean; apiKeyPreview: string } {
  const trimmed = typeof key === "string" ? key.trim() : "";
  if (!trimmed) {
    return { hasApiKey: false, apiKeyPreview: "" };
  }
  if (trimmed.length >= 10) {
    return {
      hasApiKey: true,
      apiKeyPreview: `${trimmed.slice(0, 3)}••••${trimmed.slice(-4)}`,
    };
  }
  return { hasApiKey: true, apiKeyPreview: "••••" };
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  const parsed =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim()
        ? Number.parseInt(raw.trim(), 10)
        : Number.NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.round(parsed), min), max);
}

function sanitizeProvider(raw: unknown, baseUrl: string): AiProviderKind {
  if (raw === "ollama" || raw === "openai") return raw;
  const lower = baseUrl.toLowerCase();
  if (lower.includes(":11434") || lower.includes("ollama")) return "ollama";
  return "openai";
}

function sanitizeThinking(raw: unknown, provider: AiProviderKind): AiThinkingMode {
  if (raw === "off" || raw === "default" || raw === "on") return raw;
  return provider === "ollama" ? "off" : "default";
}

function sanitizeEndpointId(raw: unknown, fallbackIndex: number, used: Set<string>): string {
  const cleaned = (typeof raw === "string" ? raw : "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const base = cleaned || `endpoint-${fallbackIndex + 1}`;
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base.slice(0, 34)}-${suffix++}`;
  }
  used.add(candidate);
  return candidate;
}

function parseEnvEndpoint(opts: {
  id: string;
  defaultLabel: string;
  baseUrlEnv: string | undefined;
  providerEnv: string | undefined;
  modelEnv: string | undefined;
  apiKeyEnv: string | undefined;
  labelEnv: string | undefined;
  thinkingEnv: string | undefined;
  numCtxEnv: string | undefined;
}): StoredAiEndpoint | null {
  const baseUrl = tryNormalizeOptionalHttpUrl(opts.baseUrlEnv);
  const model = (opts.modelEnv ?? "").trim();
  if (!baseUrl || !model) return null;

  const provider = sanitizeProvider(opts.providerEnv?.trim().toLowerCase(), baseUrl);
  const thinking = sanitizeThinking(opts.thinkingEnv?.trim().toLowerCase(), provider);
  const label = (opts.labelEnv ?? "").trim().slice(0, 60) || opts.defaultLabel;
  const apiKey = (opts.apiKeyEnv ?? "").trim();
  const numCtx = clampInt(opts.numCtxEnv, 8192, 1024, 262144);

  return {
    id: opts.id,
    label,
    provider,
    baseUrl,
    model: model.slice(0, 120),
    apiKey,
    thinking,
    numCtx,
  };
}

export function getEnvAiConfig(): StoredAiConfig {
  const endpoints: StoredAiEndpoint[] = [];
  const primary = parseEnvEndpoint({
    id: "primary",
    defaultLabel: "Primary AI",
    baseUrlEnv: process.env.AI_BASE_URL,
    providerEnv: process.env.AI_PROVIDER,
    modelEnv: process.env.AI_MODEL,
    apiKeyEnv: process.env.AI_API_KEY,
    labelEnv: process.env.AI_LABEL,
    thinkingEnv: process.env.AI_THINKING,
    numCtxEnv: process.env.AI_NUM_CTX,
  });
  if (primary) endpoints.push(primary);

  const secondary = parseEnvEndpoint({
    id: "secondary",
    defaultLabel: "Secondary AI",
    baseUrlEnv: process.env.AI_SECONDARY_BASE_URL,
    providerEnv: process.env.AI_SECONDARY_PROVIDER,
    modelEnv: process.env.AI_SECONDARY_MODEL,
    apiKeyEnv: process.env.AI_SECONDARY_API_KEY,
    labelEnv: process.env.AI_SECONDARY_LABEL,
    thinkingEnv: process.env.AI_SECONDARY_THINKING,
    numCtxEnv: process.env.AI_SECONDARY_NUM_CTX,
  });
  if (secondary) endpoints.push(secondary);

  const searxngUrl = tryNormalizeOptionalHttpUrl(process.env.AI_SEARXNG_URL);
  const searxngEnabled =
    Boolean(searxngUrl) && process.env.AI_SEARXNG_ENABLED?.trim().toLowerCase() !== "false";

  const enabledEnv = process.env.AI_ENABLED?.trim().toLowerCase();
  const enabled =
    enabledEnv === "false"
      ? false
      : enabledEnv === "true"
        ? endpoints.length > 0
        : endpoints.length > 0;

  return {
    enabled,
    activeEndpointId: endpoints[0]?.id ?? "",
    allowUserEndpointSwitch: process.env.AI_ALLOW_ENDPOINT_SWITCH?.trim().toLowerCase() === "true",
    endpoints,
    searxngUrl,
    searxngEnabled,
    requireAuth: process.env.AI_REQUIRE_AUTH?.trim().toLowerCase() !== "false",
    maxTurns: clampInt(process.env.AI_MAX_TURNS, 6, 1, 20),
    maxTokens: clampInt(
      process.env.AI_MAX_TOKENS,
      1024,
      MIN_AI_REPLY_TOKENS,
      MAX_AI_REPLY_TOKENS,
    ),
    systemPromptExtra: (process.env.AI_SYSTEM_PROMPT_EXTRA ?? "").trim().slice(0, 1000),
  };
}

function parseStoredAiConfig(raw: unknown): StoredAiConfig | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const usedIds = new Set<string>();
  const endpoints: StoredAiEndpoint[] = [];

  if (Array.isArray(obj.endpoints)) {
    for (let i = 0; i < obj.endpoints.length; i += 1) {
      const item = obj.endpoints[i];
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const baseUrl = tryNormalizeOptionalHttpUrl(typeof rec.baseUrl === "string" ? rec.baseUrl : "");
      const model = typeof rec.model === "string" ? rec.model.trim().slice(0, 120) : "";
      if (!baseUrl || !model) continue;
      const provider = sanitizeProvider(rec.provider, baseUrl);
      const id = sanitizeEndpointId(rec.id, i, usedIds);
      const label =
        (typeof rec.label === "string" ? rec.label.trim().slice(0, 60) : "") ||
        (provider === "ollama" ? "Local Ollama" : "LiteLLM / OpenAI");
      endpoints.push({
        id,
        label,
        provider,
        baseUrl,
        model,
        apiKey: typeof rec.apiKey === "string" ? rec.apiKey.trim() : "",
        thinking: sanitizeThinking(rec.thinking, provider),
        numCtx: clampInt(rec.numCtx, 8192, 1024, 262144),
      });
    }
  }

  const activeEndpointId =
    typeof obj.activeEndpointId === "string" &&
    endpoints.some((ep) => ep.id === obj.activeEndpointId)
      ? obj.activeEndpointId
      : (endpoints[0]?.id ?? "");

  const searxngUrl = tryNormalizeOptionalHttpUrl(
    typeof obj.searxngUrl === "string" ? obj.searxngUrl : "",
  );

  return {
    enabled: Boolean(obj.enabled) && endpoints.length > 0,
    activeEndpointId,
    allowUserEndpointSwitch: Boolean(obj.allowUserEndpointSwitch),
    endpoints,
    searxngUrl,
    searxngEnabled: Boolean(obj.searxngEnabled) && Boolean(searxngUrl),
    requireAuth: obj.requireAuth !== false,
    maxTurns: clampInt(obj.maxTurns, 6, 1, 20),
    maxTokens: clampInt(obj.maxTokens, 1024, MIN_AI_REPLY_TOKENS, MAX_AI_REPLY_TOKENS),
    systemPromptExtra:
      typeof obj.systemPromptExtra === "string"
        ? obj.systemPromptExtra.trim().slice(0, 1000)
        : "",
  };
}

export function getEffectiveAiConfig(db?: DatabaseSync): EffectiveAiConfigResult {
  const envConfig = getEnvAiConfig();
  const envConfigured = envConfig.endpoints.length > 0 || Boolean(envConfig.searxngUrl);

  if (db) {
    try {
      const row = db
        .prepare("SELECT value_json, updated_at, updated_by FROM app_settings WHERE key = ? LIMIT 1")
        .get(AI_SETTINGS_KEY) as
        | { value_json: string; updated_at: number; updated_by: string | null }
        | undefined;
      if (row) {
        const parsed = parseStoredAiConfig(JSON.parse(row.value_json));
        if (parsed) {
          return {
            config: parsed,
            source: "database",
            envConfigured,
            updatedAt: Number(row.updated_at || 0) || null,
            updatedBy: row.updated_by ? String(row.updated_by) : null,
          };
        }
      }
    } catch {
      // Fall back to env config if app_settings cannot be read
    }
  }

  return {
    config: envConfig,
    source: envConfigured ? "env" : "none",
    envConfigured,
    updatedAt: null,
    updatedBy: null,
  };
}

export function getPublicAiConfig(db?: DatabaseSync): PublicAiConfig {
  const { config } = getEffectiveAiConfig(db);
  const endpoints = config.endpoints.map((ep) => ({
    id: ep.id,
    label: ep.label,
    provider: ep.provider,
    model: ep.model,
  }));
  const activeEndpointId = endpoints.some((ep) => ep.id === config.activeEndpointId)
    ? config.activeEndpointId
    : (endpoints[0]?.id ?? "");

  return {
    enabled: config.enabled && endpoints.length > 0,
    requireAuth: config.requireAuth,
    webSearchEnabled: Boolean(config.searxngEnabled && config.searxngUrl),
    activeEndpointId,
    allowUserEndpointSwitch: config.allowUserEndpointSwitch,
    endpoints,
  };
}

function toAdminEndpointView(ep: StoredAiEndpoint): AdminAiEndpoint {
  const masked = maskApiKey(ep.apiKey);
  return {
    id: ep.id,
    label: ep.label,
    provider: ep.provider,
    baseUrl: ep.baseUrl,
    model: ep.model,
    hasApiKey: masked.hasApiKey,
    apiKeyPreview: masked.apiKeyPreview,
    thinking: ep.thinking,
    numCtx: ep.numCtx,
  };
}

export function getAdminAiSettingsView(db: DatabaseSync): AdminAiSettingsView {
  const effective = getEffectiveAiConfig(db);
  const c = effective.config;
  return {
    source: effective.source,
    envConfigured: effective.envConfigured,
    enabled: c.enabled,
    activeEndpointId: c.activeEndpointId,
    allowUserEndpointSwitch: c.allowUserEndpointSwitch,
    endpoints: c.endpoints.map(toAdminEndpointView),
    searxngUrl: c.searxngUrl,
    searxngEnabled: c.searxngEnabled,
    requireAuth: c.requireAuth,
    maxTurns: c.maxTurns,
    maxTokens: c.maxTokens,
    systemPromptExtra: c.systemPromptExtra,
    updatedAt: effective.updatedAt,
    updatedBy: effective.updatedBy,
  };
}

export function getStoredEndpointById(
  db: DatabaseSync,
  endpointId: string,
): StoredAiEndpoint | undefined {
  const { config } = getEffectiveAiConfig(db);
  return config.endpoints.find((ep) => ep.id === endpointId);
}

export function saveAdminAiSettings(
  db: DatabaseSync,
  actor: PublicUser,
  input: AdminAiSettingsInput,
): AdminAiSettingsView {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AiConfigError("Invalid settings payload.");
  }

  const previous = getEffectiveAiConfig(db).config;
  const previousById = new Map(previous.endpoints.map((ep) => [ep.id, ep]));

  const rawEndpoints = Array.isArray(input.endpoints) ? input.endpoints : [];
  if (rawEndpoints.length > 10) {
    throw new AiConfigError("At most 10 endpoints can be configured.");
  }

  const usedIds = new Set<string>();
  const endpoints: StoredAiEndpoint[] = rawEndpoints.map((rawEp: AdminAiEndpointInput, idx) => {
    if (!rawEp || typeof rawEp !== "object") {
      throw new AiConfigError(`Endpoint #${idx + 1} is invalid.`);
    }
    const label = (typeof rawEp.label === "string" ? rawEp.label.trim() : "").slice(0, 60);
    const baseUrl = normalizeHttpUrl(rawEp.baseUrl, label || `Endpoint #${idx + 1} URL`);
    const model = (typeof rawEp.model === "string" ? rawEp.model.trim() : "").slice(0, 120);
    if (!model) {
      throw new AiConfigError(`Model name is required for ${label || `Endpoint #${idx + 1}`}.`);
    }
    const provider = sanitizeProvider(rawEp.provider, baseUrl);
    const id = sanitizeEndpointId(rawEp.id, idx, usedIds);
    const incomingKey = typeof rawEp.apiKey === "string" ? rawEp.apiKey.trim() : "";
    const prev = previousById.get(id);
    const apiKey = rawEp.clearApiKey
      ? ""
      : incomingKey || (prev && canReuseStoredApiKey(prev.baseUrl, baseUrl) ? prev.apiKey : "");

    return {
      id,
      label: label || (provider === "ollama" ? "Local Ollama" : "LiteLLM / OpenAI"),
      provider,
      baseUrl,
      model,
      apiKey,
      thinking: sanitizeThinking(rawEp.thinking, provider),
      numCtx: clampInt(rawEp.numCtx, 8192, 1024, 262144),
    };
  });

  const enabled = Boolean(input.enabled);
  if (enabled && endpoints.length === 0) {
    throw new AiConfigError("Add at least one endpoint before enabling AI Ask.");
  }

  const searxngRaw = typeof input.searxngUrl === "string" ? input.searxngUrl.trim() : "";
  const searxngUrl = searxngRaw ? normalizeHttpUrl(searxngRaw, "SearXNG URL") : "";
  const searxngEnabled = Boolean(input.searxngEnabled) && Boolean(searxngUrl);
  if (input.searxngEnabled && !searxngUrl) {
    throw new AiConfigError("Enter a SearXNG URL before enabling web search.");
  }

  const activeEndpointId =
    typeof input.activeEndpointId === "string" &&
    endpoints.some((ep) => ep.id === input.activeEndpointId)
      ? input.activeEndpointId
      : (endpoints[0]?.id ?? "");

  const next: StoredAiConfig = {
    enabled: enabled && endpoints.length > 0,
    activeEndpointId,
    allowUserEndpointSwitch: Boolean(input.allowUserEndpointSwitch),
    endpoints,
    searxngUrl,
    searxngEnabled,
    requireAuth: input.requireAuth !== false,
    maxTurns: clampInt(input.maxTurns, 6, 1, 20),
    maxTokens: clampInt(input.maxTokens, 1024, MIN_AI_REPLY_TOKENS, MAX_AI_REPLY_TOKENS),
    systemPromptExtra:
      typeof input.systemPromptExtra === "string"
        ? input.systemPromptExtra.trim().slice(0, 1000)
        : "",
  };

  const now = Date.now();
  db.prepare(
    `INSERT INTO app_settings (key, value_json, updated_at, updated_by)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value_json = excluded.value_json,
       updated_at = excluded.updated_at,
       updated_by = excluded.updated_by`,
  ).run(AI_SETTINGS_KEY, JSON.stringify(next), now, actor.username);

  const activeEp = endpoints.find((ep) => ep.id === activeEndpointId);
  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_ai_config",
    detail: next.enabled
      ? `Saved AI config (${endpoints.length} endpoint${endpoints.length === 1 ? "" : "s"}, active: ${activeEp?.label ?? activeEndpointId})`
      : "Disabled AI Ask in server settings",
    meta: {
      enabled: next.enabled,
      endpointCount: endpoints.length,
      activeModel: activeEp?.model ?? null,
      searxngEnabled: next.searxngEnabled,
    },
  });

  return getAdminAiSettingsView(db);
}

export function resetAdminAiSettings(db: DatabaseSync, actor: PublicUser): AdminAiSettingsView {
  db.prepare("DELETE FROM app_settings WHERE key = ?").run(AI_SETTINGS_KEY);
  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_ai_config",
    detail: "Reset AI settings to environment defaults",
  });
  return getAdminAiSettingsView(db);
}
