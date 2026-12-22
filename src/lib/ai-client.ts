import type {
  ActivityLogEntry,
  AdminAiEndpointInput,
  AdminAiSettingsInput,
  AdminAiSettingsView,
  AdminOverviewStats,
  AdminUserSummary,
  AskChatMessage,
  AskContextPayload,
  AskWebSource,
  PublicAiConfig,
} from "@/lib/ai-types";
import type { AdminAccessSettingsView } from "@/lib/auth-types";
import { serverApiFetch } from "@/lib/auth-store";
import type { ChartSource } from "@/lib/chart-notes";
import type {
  AdminScriptureUpdateInput,
  AdminScriptureUploadInput,
  AdminScripturesView,
  BibleTranslationMeta,
  QuranTranslationMeta,
  ScriptureCatalogPayload,
  ScriptureCollection,
} from "@/lib/scripture-types";

export interface AskAiMetaEvent {
  endpointId: string;
  endpointLabel: string;
  model: string;
  chartSources: ChartSource[];
  webSources: AskWebSource[];
  webSearchError?: string;
}

export interface AskAiDoneEvent {
  durationMs?: number;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (typeof data.error === "string" && data.error.trim()) {
      return data.error.trim();
    }
  } catch {
    // Ignore JSON parse errors
  }
  return fallback;
}

export async function streamAskAi(opts: {
  messages: AskChatMessage[];
  context?: AskContextPayload;
  endpointId?: string;
  useWebSearch?: boolean;
  signal?: AbortSignal;
  onMeta?: (meta: AskAiMetaEvent) => void;
  onDelta: (text: string) => void;
  onDone?: (done: AskAiDoneEvent) => void;
  onError: (message: string) => void;
}): Promise<void> {
  let res: Response | null;
  try {
    res = await serverApiFetch("/api/ask", {
      method: "POST",
      accept: "text/event-stream",
      signal: opts.signal,
      body: {
        messages: opts.messages,
        context: opts.context,
        endpointId: opts.endpointId,
        useWebSearch: Boolean(opts.useWebSearch),
      },
    });
  } catch (error) {
    if (opts.signal?.aborted) return;
    opts.onError(error instanceof Error ? error.message : "Could not reach the server.");
    return;
  }

  if (!res) {
    opts.onError("Configure your self-hosted server URL under You first.");
    return;
  }

  if (!res.ok) {
    opts.onError(await readErrorMessage(res, `Request failed (HTTP ${res.status}).`));
    return;
  }

  if (!res.body) {
    opts.onError("Server returned an empty response stream.");
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let completed = false;

  const dispatchBlock = (block: string) => {
    const lines = block.split("\n");
    let eventName = "message";
    const dataLines: string[] = [];
    for (const line of lines) {
      if (!line || line.startsWith(":")) continue;
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;
    const rawData = dataLines.join("\n");
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawData) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === "meta") {
      opts.onMeta?.({
        endpointId: String(parsed.endpointId ?? ""),
        endpointLabel: String(parsed.endpointLabel ?? ""),
        model: String(parsed.model ?? ""),
        chartSources: Array.isArray(parsed.chartSources)
          ? (parsed.chartSources as ChartSource[])
          : [],
        webSources: Array.isArray(parsed.webSources)
          ? (parsed.webSources as AskWebSource[])
          : [],
        webSearchError:
          typeof parsed.webSearchError === "string" ? parsed.webSearchError : undefined,
      });
    } else if (eventName === "delta") {
      if (typeof parsed.text === "string" && parsed.text.length > 0) {
        opts.onDelta(parsed.text);
      }
    } else if (eventName === "done") {
      completed = true;
      opts.onDone?.({
        durationMs: typeof parsed.durationMs === "number" ? parsed.durationMs : undefined,
      });
    } else if (eventName === "error") {
      completed = true;
      opts.onError(
        typeof parsed.error === "string" ? parsed.error : "AI endpoint failed to respond.",
      );
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let sepIndex = buffer.indexOf("\n\n");
      while (sepIndex >= 0) {
        const block = buffer.slice(0, sepIndex);
        buffer = buffer.slice(sepIndex + 2);
        if (block.trim()) dispatchBlock(block);
        sepIndex = buffer.indexOf("\n\n");
      }
    }
    buffer += decoder.decode().replace(/\r\n/g, "\n");
    if (buffer.trim()) {
      for (const block of buffer.split("\n\n")) {
        if (block.trim()) dispatchBlock(block);
      }
    }
    if (!completed && !opts.signal?.aborted) {
      opts.onDone?.({});
    }
  } catch (error) {
    if (opts.signal?.aborted) return;
    opts.onError(error instanceof Error ? error.message : "Connection interrupted.");
  }
}

export async function fetchAdminSettings(): Promise<AdminAiSettingsView> {
  const res = await serverApiFetch("/api/admin/settings");
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to load admin settings."));
  return (await res.json()) as AdminAiSettingsView;
}

export async function saveAdminSettings(
  input: AdminAiSettingsInput,
): Promise<{ settings: AdminAiSettingsView; ai: PublicAiConfig }> {
  const res = await serverApiFetch("/api/admin/settings", {
    method: "PUT",
    body: input,
  });
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to save admin settings."));
  return (await res.json()) as { settings: AdminAiSettingsView; ai: PublicAiConfig };
}

export async function resetAdminSettings(): Promise<{
  settings: AdminAiSettingsView;
  ai: PublicAiConfig;
}> {
  const res = await serverApiFetch("/api/admin/settings", {
    method: "DELETE",
  });
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to reset admin settings."));
  return (await res.json()) as { settings: AdminAiSettingsView; ai: PublicAiConfig };
}

export async function testAdminEndpoint(
  payload:
    | { kind: "searxng"; url: string }
    | { kind: "llm" | "models"; endpoint: AdminAiEndpointInput; storedEndpointId?: string },
): Promise<{
  ok: boolean;
  latencyMs?: number;
  reply?: string;
  models?: string[];
  resultCount?: number;
  sampleTitle?: string | null;
  error?: string;
}> {
  const res = await serverApiFetch("/api/admin/test-endpoint", {
    method: "POST",
    body: payload,
  });
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Endpoint test failed."));
  return (await res.json()) as {
    ok: boolean;
    latencyMs?: number;
    reply?: string;
    models?: string[];
    resultCount?: number;
    sampleTitle?: string | null;
    error?: string;
  };
}

export async function fetchAdminUsers(): Promise<{
  users: AdminUserSummary[];
  overview: AdminOverviewStats;
  access: AdminAccessSettingsView;
}> {
  const res = await serverApiFetch("/api/admin/users");
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to load users."));
  return (await res.json()) as {
    users: AdminUserSummary[];
    overview: AdminOverviewStats;
    access: AdminAccessSettingsView;
  };
}

export type PatchAdminUserPayload =
  | { action: "approve" | "deny" | "revoke_sessions"; userId: string }
  | { action: "set_role"; userId: string; role: "admin" | "member" }
  | { action: "reset_password"; userId: string; newPassword: string }
  | {
      action: "update_access";
      requireLogin: boolean;
      requireApproval: boolean;
      allowRegistration: boolean;
    };

export async function patchAdminUser(
  payload: PatchAdminUserPayload,
): Promise<{ ok: boolean; revoked?: number; access?: AdminAccessSettingsView }> {
  const res = await serverApiFetch("/api/admin/users", {
    method: "PATCH",
    body: payload,
  });
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to update user."));
  return (await res.json()) as {
    ok: boolean;
    revoked?: number;
    access?: AdminAccessSettingsView;
  };
}

export async function deleteAdminUser(userId: string): Promise<{ ok: boolean }> {
  const res = await serverApiFetch(`/api/admin/users?userId=${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to delete user."));
  return (await res.json()) as { ok: boolean };
}

export async function fetchAdminActivity(
  opts: { limit?: number; action?: string; userId?: string } = {},
): Promise<{ logs: ActivityLogEntry[] }> {
  const params = new URLSearchParams();
  if (opts.limit) params.set("limit", String(opts.limit));
  if (opts.action && opts.action !== "all") params.set("action", opts.action);
  if (opts.userId) params.set("userId", opts.userId);
  const qs = params.toString();
  const res = await serverApiFetch(`/api/admin/activity${qs ? `?${qs}` : ""}`);
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to load activity logs."));
  return (await res.json()) as { logs: ActivityLogEntry[] };
}

export async function fetchScriptureCatalog(): Promise<ScriptureCatalogPayload> {
  const res = await serverApiFetch("/api/scripture/catalog");
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to load scripture catalog."));
  return (await res.json()) as ScriptureCatalogPayload;
}

export async function fetchAdminScriptures(
  opts: { refresh?: boolean } = {},
): Promise<AdminScripturesView> {
  const qs = opts.refresh ? "?refresh=1" : "";
  const res = await serverApiFetch(`/api/admin/scriptures${qs}`);
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to load custom scriptures."));
  return (await res.json()) as AdminScripturesView;
}

export async function uploadAdminScripture(input: AdminScriptureUploadInput): Promise<{
  ok: boolean;
  item: BibleTranslationMeta | QuranTranslationMeta;
  view: AdminScripturesView;
  catalog: ScriptureCatalogPayload;
}> {
  const res = await serverApiFetch("/api/admin/scriptures", {
    method: "POST",
    body: input,
  });
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to upload scripture JSON."));
  return (await res.json()) as {
    ok: boolean;
    item: BibleTranslationMeta | QuranTranslationMeta;
    view: AdminScripturesView;
    catalog: ScriptureCatalogPayload;
  };
}

export async function updateAdminScripture(input: AdminScriptureUpdateInput): Promise<{
  ok: boolean;
  item: BibleTranslationMeta | QuranTranslationMeta;
  view: AdminScripturesView;
  catalog: ScriptureCatalogPayload;
}> {
  const res = await serverApiFetch("/api/admin/scriptures", {
    method: "PATCH",
    body: input,
  });
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to update scripture metadata."));
  return (await res.json()) as {
    ok: boolean;
    item: BibleTranslationMeta | QuranTranslationMeta;
    view: AdminScripturesView;
    catalog: ScriptureCatalogPayload;
  };
}

export async function deleteAdminScripture(
  collection: ScriptureCollection,
  id: string,
): Promise<{
  ok: boolean;
  view: AdminScripturesView;
  catalog: ScriptureCatalogPayload;
}> {
  const params = new URLSearchParams({ collection, id });
  const res = await serverApiFetch(`/api/admin/scriptures?${params.toString()}`, {
    method: "DELETE",
  });
  if (!res) throw new Error("Server URL is not configured.");
  if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to delete custom scripture."));
  return (await res.json()) as {
    ok: boolean;
    view: AdminScripturesView;
    catalog: ScriptureCatalogPayload;
  };
}

