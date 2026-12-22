import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Check,
  Database,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { AdminScriptureTab } from "@/components/admin-scripture-tab";
import {
  deleteAdminUser,
  fetchAdminActivity,
  fetchAdminSettings,
  fetchAdminUsers,
  patchAdminUser,
  resetAdminSettings,
  saveAdminSettings,
  testAdminEndpoint,
} from "@/lib/ai-client";
import type {
  ActivityLogEntry,
  AdminAiEndpoint,
  AdminAiEndpointInput,
  AdminAiSettingsView,
  AdminOverviewStats,
  AdminUserSummary,
  AiProviderKind,
  AiThinkingMode,
} from "@/lib/ai-types";
import { useAuthStore } from "@/lib/auth-store";

export type AdminTab = "ai" | "scripture" | "users" | "activity";

interface EditableEndpoint extends AdminAiEndpointInput {
  hasApiKey: boolean;
  apiKeyPreview: string;
}

interface EndpointTestFeedback {
  loading?: boolean;
  ok?: boolean;
  message?: string;
  models?: string[];
}

export interface AdminModalProps {
  onClose: () => void;
  initialTab?: AdminTab;
}

function toEditableEndpoint(ep: AdminAiEndpoint): EditableEndpoint {
  return {
    id: ep.id,
    label: ep.label,
    provider: ep.provider,
    baseUrl: ep.baseUrl,
    model: ep.model,
    apiKey: "",
    clearApiKey: false,
    thinking: ep.thinking,
    numCtx: ep.numCtx,
    hasApiKey: ep.hasApiKey,
    apiKeyPreview: ep.apiKeyPreview,
  };
}

function formatDateTime(ts: number | null | undefined): string {
  if (!ts) return "Never";
  try {
    return new Date(ts).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export function AdminModal({ onClose, initialTab = "ai" }: AdminModalProps) {
  const currentUser = useAuthStore((state) => state.user);
  const storePendingCount = useAuthStore((state) => state.pendingUserCount);
  const checkSession = useAuthStore((state) => state.checkSession);

  const [tab, setTab] = useState<AdminTab>(initialTab);

  // AI & Search settings state
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [source, setSource] = useState<"database" | "env" | "none">("none");
  const [envConfigured, setEnvConfigured] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [updatedBy, setUpdatedBy] = useState<string | null>(null);

  const [enabled, setEnabled] = useState(false);
  const [requireAuth, setRequireAuth] = useState(true);
  const [allowUserEndpointSwitch, setAllowUserEndpointSwitch] = useState(false);
  const [activeEndpointId, setActiveEndpointId] = useState("");
  const [endpoints, setEndpoints] = useState<EditableEndpoint[]>([]);
  const [searxngEnabled, setSearxngEnabled] = useState(false);
  const [searxngUrl, setSearxngUrl] = useState("");
  const [maxTurns, setMaxTurns] = useState(6);
  const [maxTokens, setMaxTokens] = useState(1024);
  const [systemPromptExtra, setSystemPromptExtra] = useState("");

  const [endpointTests, setEndpointTests] = useState<Record<string, EndpointTestFeedback>>({});
  const [searxTest, setSearxTest] = useState<EndpointTestFeedback>({});

  // Users & Access state
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [usersNotice, setUsersNotice] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [accessRequireLogin, setAccessRequireLogin] = useState(true);
  const [accessRequireApproval, setAccessRequireApproval] = useState(true);
  const [accessAllowRegistration, setAccessAllowRegistration] = useState(true);
  const [accessSource, setAccessSource] = useState<"database" | "env">("env");
  const [savingAccess, setSavingAccess] = useState(false);
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);
  const [resetPasswordDraft, setResetPasswordDraft] = useState("");
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Activity state
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [activityFilter, setActivityFilter] = useState<string>("all");
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);

  function applySettingsView(view: AdminAiSettingsView) {
    setSource(view.source);
    setEnvConfigured(view.envConfigured);
    setUpdatedAt(view.updatedAt);
    setUpdatedBy(view.updatedBy);
    setEnabled(view.enabled);
    setRequireAuth(view.requireAuth);
    setAllowUserEndpointSwitch(view.allowUserEndpointSwitch);
    setActiveEndpointId(view.activeEndpointId);
    setEndpoints(view.endpoints.map(toEditableEndpoint));
    setSearxngEnabled(view.searxngEnabled);
    setSearxngUrl(view.searxngUrl);
    setMaxTurns(view.maxTurns);
    setMaxTokens(view.maxTokens);
    setSystemPromptExtra(view.systemPromptExtra);
  }

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true);
    setSettingsError(null);
    try {
      const view = await fetchAdminSettings();
      applySettingsView(view);
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : "Failed to load AI settings.");
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const data = await fetchAdminUsers();
      setUsers(data.users);
      setOverview(data.overview);
      if (data.access) {
        setAccessSource(data.access.source);
        setAccessRequireLogin(data.access.requireLogin);
        setAccessRequireApproval(data.access.requireApproval);
        setAccessAllowRegistration(data.access.allowRegistration);
      }
    } catch (error) {
      setUsersError(error instanceof Error ? error.message : "Failed to load users.");
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const loadActivity = useCallback(async (actionFilter: string) => {
    setActivityLoading(true);
    setActivityError(null);
    try {
      const data = await fetchAdminActivity({ action: actionFilter, limit: 100 });
      setLogs(data.logs);
    } catch (error) {
      setActivityError(error instanceof Error ? error.message : "Failed to load activity.");
    } finally {
      setActivityLoading(false);
    }
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (tab === "ai") {
      void loadSettings();
    } else if (tab === "users") {
      void loadUsers();
    } else if (tab === "activity") {
      void loadActivity(activityFilter);
    }
  }, [tab, activityFilter, loadSettings, loadUsers, loadActivity]);

  function addEndpointPreset(provider: AiProviderKind) {
    const id = `${provider}-${Date.now().toString(36)}`;
    const next: EditableEndpoint = {
      id,
      label: provider === "ollama" ? "Local Ollama" : "LiteLLM / OpenAI",
      provider,
      baseUrl: provider === "ollama" ? "http://192.168.1.50:11434" : "http://192.168.1.50:4000",
      model: provider === "ollama" ? "qwen3.5:9b" : "gpt-5.5",
      apiKey: "",
      clearApiKey: false,
      thinking: provider === "ollama" ? "off" : "default",
      numCtx: 8192,
      hasApiKey: false,
      apiKeyPreview: "",
    };
    setEndpoints((prev) => [...prev, next]);
    if (!activeEndpointId || endpoints.length === 0) {
      setActiveEndpointId(id);
    }
    setEnabled(true);
    setSettingsNotice(null);
    setSettingsError(null);
  }

  function updateEndpoint(id: string, patch: Partial<EditableEndpoint>) {
    setEndpoints((prev) => prev.map((ep) => (ep.id === id ? { ...ep, ...patch } : ep)));
  }

  function removeEndpoint(id: string) {
    setEndpoints((prev) => {
      const remaining = prev.filter((ep) => ep.id !== id);
      if (activeEndpointId === id) {
        setActiveEndpointId(remaining[0]?.id ?? "");
      }
      if (remaining.length === 0) {
        setEnabled(false);
      }
      return remaining;
    });
  }

  async function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault();
    setSavingSettings(true);
    setSettingsError(null);
    setSettingsNotice(null);
    try {
      const result = await saveAdminSettings({
        enabled,
        activeEndpointId,
        allowUserEndpointSwitch,
        endpoints: endpoints.map((ep) => ({
          id: ep.id,
          label: ep.label,
          provider: ep.provider,
          baseUrl: ep.baseUrl,
          model: ep.model,
          apiKey: ep.apiKey || undefined,
          clearApiKey: ep.clearApiKey,
          thinking: ep.thinking,
          numCtx: ep.numCtx,
        })),
        searxngUrl,
        searxngEnabled,
        requireAuth,
        maxTurns,
        maxTokens,
        systemPromptExtra,
      });
      applySettingsView(result.settings);
      setSettingsNotice("AI & search settings saved.");
      await checkSession();
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : "Failed to save settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleResetSettings() {
    setSavingSettings(true);
    setSettingsError(null);
    setSettingsNotice(null);
    try {
      const result = await resetAdminSettings();
      applySettingsView(result.settings);
      setSettingsNotice("Reverted to environment variable defaults.");
      await checkSession();
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : "Failed to reset settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleTestEndpoint(ep: EditableEndpoint, kind: "llm" | "models") {
    setEndpointTests((prev) => ({
      ...prev,
      [ep.id]: { ...prev[ep.id], loading: true, ok: undefined, message: undefined },
    }));
    try {
      const result = await testAdminEndpoint({
        kind,
        storedEndpointId: ep.id,
        endpoint: {
          id: ep.id,
          label: ep.label,
          provider: ep.provider,
          baseUrl: ep.baseUrl,
          model: ep.model,
          apiKey: ep.apiKey || undefined,
          clearApiKey: ep.clearApiKey,
          thinking: ep.thinking,
          numCtx: ep.numCtx,
        },
      });
      if (kind === "models") {
        setEndpointTests((prev) => ({
          ...prev,
          [ep.id]: {
            loading: false,
            ok: result.ok,
            models: result.models ?? [],
            message: result.ok
              ? `Found ${result.models?.length ?? 0} model${result.models?.length === 1 ? "" : "s"} (${result.latencyMs ?? 0}ms)`
              : result.error || "Could not fetch models.",
          },
        }));
      } else {
        setEndpointTests((prev) => ({
          ...prev,
          [ep.id]: {
            ...prev[ep.id],
            loading: false,
            ok: result.ok,
            message: result.ok
              ? `Connected (${result.latencyMs ?? 0}ms): "${result.reply || "OK"}"`
              : result.error || "Connection test failed.",
          },
        }));
      }
    } catch (error) {
      setEndpointTests((prev) => ({
        ...prev,
        [ep.id]: {
          ...prev[ep.id],
          loading: false,
          ok: false,
          message: error instanceof Error ? error.message : "Test failed.",
        },
      }));
    }
  }

  async function handleTestSearxng() {
    setSearxTest({ loading: true });
    try {
      const result = await testAdminEndpoint({ kind: "searxng", url: searxngUrl });
      setSearxTest({
        loading: false,
        ok: result.ok,
        message: result.ok
          ? `SearXNG OK (${result.latencyMs ?? 0}ms · ${result.resultCount ?? 0} results${result.sampleTitle ? ` · e.g. "${result.sampleTitle}"` : ""})`
          : result.error || "SearXNG test failed.",
      });
    } catch (error) {
      setSearxTest({
        loading: false,
        ok: false,
        message: error instanceof Error ? error.message : "SearXNG test failed.",
      });
    }
  }

  async function handleApproveUser(target: AdminUserSummary) {
    setBusyUserId(target.id);
    setUsersError(null);
    setUsersNotice(null);
    try {
      await patchAdminUser({ action: "approve", userId: target.id });
      setUsersNotice(`Approved @${target.username}.`);
      await Promise.all([loadUsers(), checkSession()]);
    } catch (error) {
      setUsersError(error instanceof Error ? error.message : "Could not approve user.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleDenyUser(target: AdminUserSummary) {
    setBusyUserId(target.id);
    setUsersError(null);
    setUsersNotice(null);
    try {
      await patchAdminUser({ action: "deny", userId: target.id });
      setUsersNotice(`Denied access for @${target.username} and cleared sessions.`);
      await Promise.all([loadUsers(), checkSession()]);
    } catch (error) {
      setUsersError(error instanceof Error ? error.message : "Could not deny user.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleSaveAccessPolicy() {
    setSavingAccess(true);
    setUsersError(null);
    setUsersNotice(null);
    try {
      const res = await patchAdminUser({
        action: "update_access",
        requireLogin: accessRequireLogin,
        requireApproval: accessRequireApproval,
        allowRegistration: accessAllowRegistration,
      });
      if (res.access) {
        setAccessSource(res.access.source);
        setAccessRequireLogin(res.access.requireLogin);
        setAccessRequireApproval(res.access.requireApproval);
        setAccessAllowRegistration(res.access.allowRegistration);
      }
      setUsersNotice("Access policy saved.");
      await checkSession();
    } catch (error) {
      setUsersError(error instanceof Error ? error.message : "Could not save access policy.");
    } finally {
      setSavingAccess(false);
    }
  }

  async function handleToggleRole(target: AdminUserSummary) {
    const nextRole = target.role === "admin" ? "member" : "admin";
    setBusyUserId(target.id);
    setUsersError(null);
    setUsersNotice(null);
    try {
      await patchAdminUser({ action: "set_role", userId: target.id, role: nextRole });
      setUsersNotice(`Updated @${target.username} to ${nextRole}.`);
      await loadUsers();
    } catch (error) {
      setUsersError(error instanceof Error ? error.message : "Could not change role.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleResetPassword(target: AdminUserSummary) {
    if (resetPasswordDraft.length < 8) {
      setUsersError("Password must be at least 8 characters.");
      return;
    }
    setBusyUserId(target.id);
    setUsersError(null);
    setUsersNotice(null);
    try {
      await patchAdminUser({
        action: "reset_password",
        userId: target.id,
        newPassword: resetPasswordDraft,
      });
      setResettingUserId(null);
      setResetPasswordDraft("");
      setUsersNotice(`Password reset and sessions cleared for @${target.username}.`);
      await loadUsers();
    } catch (error) {
      setUsersError(error instanceof Error ? error.message : "Could not reset password.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleRevokeSessions(target: AdminUserSummary) {
    setBusyUserId(target.id);
    setUsersError(null);
    setUsersNotice(null);
    try {
      const res = await patchAdminUser({ action: "revoke_sessions", userId: target.id });
      setUsersNotice(
        `Signed out ${res.revoked ?? 0} session${res.revoked === 1 ? "" : "s"} for @${target.username}.`,
      );
      await loadUsers();
    } catch (error) {
      setUsersError(error instanceof Error ? error.message : "Could not revoke sessions.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleDeleteUser(target: AdminUserSummary) {
    setBusyUserId(target.id);
    setUsersError(null);
    setUsersNotice(null);
    try {
      await deleteAdminUser(target.id);
      setConfirmDeleteUserId(null);
      setUsersNotice(`Deleted @${target.username}.`);
      await Promise.all([loadUsers(), checkSession()]);
    } catch (error) {
      setUsersError(error instanceof Error ? error.message : "Could not delete user.");
    } finally {
      setBusyUserId(null);
    }
  }

  const livePendingCount = overview ? overview.pendingUsers : storePendingCount;
  const pendingUsers = users.filter((u) => u.status === "pending");
  const managedUsers = users.filter((u) => u.status !== "pending");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 desk:items-center desk:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Admin Console"
        data-admin-modal="true"
        onClick={(event) => event.stopPropagation()}
        className="flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:h-auto desk:max-h-[88dvh] desk:rounded-2xl"
      >
        <header className="shrink-0 border-b border-border bg-chrome/70 px-4 pt-3 pb-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield className="size-4 text-accent" aria-hidden="true" />
              <h2 className="font-serif text-xl leading-tight">Admin Console</h2>
            </div>
            <button
              type="button"
              aria-label="Close admin console"
              onClick={onClose}
              className="inline-flex size-9 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Admin sections"
            className="mt-2.5 grid grid-cols-4 gap-1 rounded-lg bg-inset p-1"
          >
            {(
              [
                { id: "ai", label: "AI & Search", shortLabel: "AI", icon: Sparkles },
                { id: "scripture", label: "Scripture", shortLabel: "Scripture", icon: BookOpen },
                { id: "users", label: "Users", shortLabel: "Users", icon: Users },
                { id: "activity", label: "Activity", shortLabel: "Activity", icon: Activity },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-1.5 text-xs font-semibold transition-colors ${
                    active ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
                  }`}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  {item.id === "users" && livePendingCount > 0 ? (
                    <span
                      className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent-solid px-1.5 py-0.5 text-[10px] leading-none font-semibold text-on-accent"
                    >
                      {livePendingCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </header>

        {tab === "scripture" ? (
          <AdminScriptureTab />
        ) : tab === "ai" ? (
          <form onSubmit={handleSaveSettings} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              {settingsLoading ? (
                <p className="text-sm text-fg-muted">Loading server AI configuration…</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-inset/60 px-3 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <Database className="size-4 text-accent" aria-hidden="true" />
                      <div>
                        <span className="font-semibold text-fg">
                          Config source:{" "}
                          {source === "database"
                            ? "Saved in Database (Web UI override)"
                            : source === "env"
                              ? "Environment Variables"
                              : "Not Configured"}
                        </span>
                        {updatedAt ? (
                          <p className="text-[11px] text-fg-muted">
                            Updated {formatDateTime(updatedAt)}
                            {updatedBy ? ` by @${updatedBy}` : ""}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    {source === "database" ? (
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() => void handleResetSettings()}
                        className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-fg hover:bg-inset disabled:opacity-50"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        {envConfigured ? "Reset to Env Defaults" : "Clear Saved Config"}
                      </button>
                    ) : null}
                  </div>

                  <section className="space-y-3 rounded-xl border border-border bg-canvas/50 p-3.5">
                    <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                      General AI Behavior
                    </h3>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(event) => setEnabled(event.target.checked)}
                          className="size-4 accent-current"
                        />
                        <span>Enable AI Ask for users</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={requireAuth}
                          onChange={(event) => setRequireAuth(event.target.checked)}
                          className="size-4 accent-current"
                        />
                        <span>Require signed-in account</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-sm sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={allowUserEndpointSwitch}
                          onChange={(event) => setAllowUserEndpointSwitch(event.target.checked)}
                          className="size-4 accent-current"
                        />
                        <span>Allow non-admin members to switch between endpoints</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="admin-max-turns"
                          className="block text-xs font-medium text-fg-soft"
                        >
                          Max chat turns (memory)
                        </label>
                        <input
                          id="admin-max-turns"
                          type="number"
                          min={1}
                          max={20}
                          value={maxTurns}
                          onChange={(event) =>
                            setMaxTurns(Number.parseInt(event.target.value || "6", 10))
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-inset px-2.5 py-1.5 text-sm text-fg"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="admin-max-tokens"
                          className="block text-xs font-medium text-fg-soft"
                        >
                          Max reply tokens
                        </label>
                        <input
                          id="admin-max-tokens"
                          type="number"
                          min={128}
                          max={8192}
                          step={64}
                          value={maxTokens}
                          onChange={(event) => {
                            const parsed = Number.parseInt(event.target.value, 10);
                            setMaxTokens(Number.isFinite(parsed) ? parsed : 1024);
                          }}
                          className="mt-1 w-full rounded-lg border border-border bg-inset px-2.5 py-1.5 text-sm text-fg"
                        />
                        <p className="mt-1 text-[11px] text-fg-muted">128–8,192 tokens</p>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-system-extra"
                        className="block text-xs font-medium text-fg-soft"
                      >
                        Extra system instructions <span className="text-fg-muted">(optional)</span>
                      </label>
                      <textarea
                        id="admin-system-extra"
                        rows={2}
                        maxLength={1000}
                        value={systemPromptExtra}
                        onChange={(event) => setSystemPromptExtra(event.target.value)}
                        placeholder="e.g., Prefer WEB quotes when citing verses; keep answers concise."
                        className="mt-1 w-full resize-none rounded-lg border border-border bg-inset px-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                      />
                    </div>
                  </section>

                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                          Model Endpoints
                        </h3>
                        <p className="text-xs text-fg-muted">
                          Add both Ollama and LiteLLM to compare latency and answers live.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => addEndpointPreset("ollama")}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-inset px-2.5 text-xs font-semibold text-fg hover:bg-subtle/70"
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                          Ollama
                        </button>
                        <button
                          type="button"
                          onClick={() => addEndpointPreset("openai")}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-inset px-2.5 text-xs font-semibold text-fg hover:bg-subtle/70"
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                          LiteLLM / OpenAI
                        </button>
                      </div>
                    </div>

                    {endpoints.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border bg-inset/40 p-4 text-center text-xs text-fg-muted">
                        No model endpoints added yet. Click <strong>+ Ollama</strong> or{" "}
                        <strong>+ LiteLLM / OpenAI</strong> above to connect your server.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {endpoints.map((ep, index) => {
                          const isActive =
                            activeEndpointId === ep.id ||
                            (!activeEndpointId && index === 0);
                          const testState = endpointTests[ep.id];
                          return (
                            <div
                              key={ep.id}
                              className={`space-y-3 rounded-xl border p-3.5 ${
                                isActive
                                  ? "border-accent bg-highlight/20"
                                  : "border-border bg-canvas/40"
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setActiveEndpointId(ep.id)}
                                    className={`inline-flex min-h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold ${
                                      isActive
                                        ? "bg-accent-solid text-on-accent"
                                        : "border border-border bg-surface text-fg-soft hover:text-fg"
                                    }`}
                                  >
                                    {isActive ? <Check className="size-3" aria-hidden="true" /> : null}
                                    {isActive ? "Default" : "Set Default"}
                                  </button>
                                  <input
                                    type="text"
                                    value={ep.label}
                                    onChange={(event) =>
                                      updateEndpoint(ep.id, { label: event.target.value })
                                    }
                                    aria-label="Endpoint label"
                                    placeholder="Display label (e.g. Quadro P5000 Ollama)"
                                    className="min-w-0 flex-1 rounded-md border border-border bg-surface px-2.5 py-1 text-sm font-semibold text-fg"
                                  />
                                </div>
                                <button
                                  type="button"
                                  aria-label={`Remove ${ep.label}`}
                                  onClick={() => removeEndpoint(ep.id)}
                                  className="inline-flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-inset hover:text-fg"
                                >
                                  <Trash2 className="size-4" aria-hidden="true" />
                                </button>
                              </div>

                              <div className="grid gap-2.5 sm:grid-cols-2">
                                <div>
                                  <label className="block text-[11px] font-medium text-fg-soft">
                                    Provider API
                                  </label>
                                  <select
                                    value={ep.provider}
                                    onChange={(event) => {
                                      const nextProvider = event.target.value as AiProviderKind;
                                      updateEndpoint(ep.id, {
                                        provider: nextProvider,
                                        thinking: nextProvider === "ollama" ? "off" : "default",
                                      });
                                    }}
                                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg"
                                  >
                                    <option value="ollama">Ollama (native /api/chat)</option>
                                    <option value="openai">
                                      LiteLLM / OpenAI (/v1/chat/completions)
                                    </option>
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-fg-soft">
                                    Base URL
                                  </label>
                                  <input
                                    type="url"
                                    required
                                    value={ep.baseUrl}
                                    onChange={(event) =>
                                      updateEndpoint(ep.id, { baseUrl: event.target.value })
                                    }
                                    placeholder={
                                      ep.provider === "ollama"
                                        ? "http://192.168.1.50:11434"
                                        : "http://192.168.1.50:4000"
                                    }
                                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-fg-soft">
                                    Model Name
                                  </label>
                                  <div className="mt-1 flex gap-1.5">
                                    <input
                                      type="text"
                                      required
                                      value={ep.model}
                                      onChange={(event) =>
                                        updateEndpoint(ep.id, { model: event.target.value })
                                      }
                                      placeholder={
                                        ep.provider === "ollama" ? "qwen3.5:9b" : "gpt-5.5"
                                      }
                                      className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                                    />
                                    <button
                                      type="button"
                                      disabled={testState?.loading || !ep.baseUrl.trim()}
                                      onClick={() => void handleTestEndpoint(ep, "models")}
                                      className="shrink-0 rounded-lg border border-border bg-inset px-2.5 text-[11px] font-semibold text-fg hover:bg-subtle/70 disabled:opacity-50"
                                    >
                                      Fetch Models
                                    </button>
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-fg-soft">
                                    API Key{" "}
                                    <span className="text-fg-muted">
                                      (optional for local Ollama)
                                    </span>
                                  </label>
                                  <div className="mt-1 flex gap-1.5">
                                    <input
                                      type="password"
                                      value={ep.apiKey ?? ""}
                                      disabled={Boolean(ep.clearApiKey)}
                                      onChange={(event) =>
                                        updateEndpoint(ep.id, {
                                          apiKey: event.target.value,
                                          clearApiKey: false,
                                        })
                                      }
                                      placeholder={
                                        ep.clearApiKey
                                          ? "Key will be cleared on save"
                                          : ep.hasApiKey
                                            ? `Saved (${ep.apiKeyPreview}) — blank keeps it`
                                            : "Bearer token / virtual key"
                                      }
                                      className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted disabled:opacity-60"
                                    />
                                    {ep.hasApiKey ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateEndpoint(ep.id, {
                                            clearApiKey: !ep.clearApiKey,
                                            apiKey: "",
                                          })
                                        }
                                        className="shrink-0 rounded-lg border border-border bg-inset px-2 text-[11px] text-fg-soft hover:text-fg"
                                      >
                                        {ep.clearApiKey ? "Keep" : "Clear"}
                                      </button>
                                    ) : null}
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-fg-soft">
                                    Thinking Mode
                                  </label>
                                  <select
                                    value={ep.thinking}
                                    onChange={(event) =>
                                      updateEndpoint(ep.id, {
                                        thinking: event.target.value as AiThinkingMode,
                                      })
                                    }
                                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg"
                                  >
                                    <option value="off">Off (Fastest — best for Q&A)</option>
                                    <option value="default">Model Default</option>
                                    <option value="on">On (Deep Reasoning)</option>
                                  </select>
                                </div>

                                {ep.provider === "ollama" ? (
                                  <div>
                                    <label className="block text-[11px] font-medium text-fg-soft">
                                      Context Window (num_ctx)
                                    </label>
                                    <select
                                      value={ep.numCtx ?? 8192}
                                      onChange={(event) =>
                                        updateEndpoint(ep.id, {
                                          numCtx: Number.parseInt(event.target.value, 10),
                                        })
                                      }
                                      className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg"
                                    >
                                      <option value={4096}>4,096 (Lowest VRAM)</option>
                                      <option value={8192}>8,192 (Recommended for 16GB)</option>
                                      <option value={16384}>16,384</option>
                                      <option value={32768}>32,768</option>
                                    </select>
                                  </div>
                                ) : null}
                              </div>

                              {testState?.models && testState.models.length > 0 ? (
                                <div className="space-y-1">
                                  <p className="text-[11px] text-fg-muted">
                                    Available models (tap to select):
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {testState.models.slice(0, 20).map((modelName) => (
                                      <button
                                        key={modelName}
                                        type="button"
                                        onClick={() => updateEndpoint(ep.id, { model: modelName })}
                                        className={`rounded-md border px-2 py-0.5 text-[11px] ${
                                          ep.model === modelName
                                            ? "border-accent bg-highlight font-semibold text-accent"
                                            : "border-border bg-surface text-fg hover:bg-inset"
                                        }`}
                                      >
                                        {modelName}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ) : null}

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={
                                    testState?.loading || !ep.baseUrl.trim() || !ep.model.trim()
                                  }
                                  onClick={() => void handleTestEndpoint(ep, "llm")}
                                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-fg hover:bg-inset disabled:opacity-50"
                                >
                                  <Server className="size-3.5" aria-hidden="true" />
                                  {testState?.loading ? "Testing…" : "Test Endpoint"}
                                </button>

                                {testState?.message ? (
                                  <p
                                    className={`text-xs ${
                                      testState.ok ? "text-fg-soft" : "text-accent"
                                    }`}
                                  >
                                    {testState.ok ? "✓ " : "⚠ "}
                                    {testState.message}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section className="space-y-3 rounded-xl border border-border bg-canvas/50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Globe className="size-4 text-accent" aria-hidden="true" />
                        <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                          SearXNG Web Search
                        </h3>
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={searxngEnabled}
                          onChange={(event) => setSearxngEnabled(event.target.checked)}
                          className="size-4 accent-current"
                        />
                        <span>Enable Web Search toggle</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="url"
                        value={searxngUrl}
                        onChange={(event) => setSearxngUrl(event.target.value)}
                        placeholder="http://192.168.1.50:8080"
                        aria-label="SearXNG Base URL"
                        className="min-w-48 flex-1 rounded-lg border border-border bg-inset px-3 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                      />
                      <button
                        type="button"
                        disabled={searxTest.loading || !searxngUrl.trim()}
                        onClick={() => void handleTestSearxng()}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-fg hover:bg-inset disabled:opacity-50"
                      >
                        {searxTest.loading ? "Testing…" : "Test SearXNG"}
                      </button>
                    </div>

                    {searxTest.message ? (
                      <p className={`text-xs ${searxTest.ok ? "text-fg-soft" : "text-accent"}`}>
                        {searxTest.ok ? "✓ " : "⚠ "}
                        {searxTest.message}
                      </p>
                    ) : (
                      <p className="text-[11px] text-fg-muted">
                        SearXNG must allow JSON format under <code>search.formats</code> in{" "}
                        <code>settings.yml</code>.
                      </p>
                    )}
                  </section>
                </>
              )}
            </div>

            <footer className="shrink-0 border-t border-border bg-chrome/70 px-4 py-3">
              {settingsError ? (
                <p
                  role="alert"
                  className="mb-2 rounded-md border border-accent/40 bg-highlight/50 px-3 py-1.5 text-xs text-accent"
                >
                  {settingsError}
                </p>
              ) : settingsNotice ? (
                <p className="mb-2 rounded-md border border-border bg-inset px-3 py-1.5 text-xs text-fg">
                  ✓ {settingsNotice}
                </p>
              ) : null}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-10 rounded-lg border border-border bg-surface px-4 text-xs font-semibold text-fg hover:bg-inset"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={savingSettings || settingsLoading}
                  className="min-h-10 rounded-lg bg-accent-solid px-4 text-xs font-semibold text-on-accent hover:opacity-95 disabled:opacity-50"
                >
                  {savingSettings ? "Saving…" : "Save AI Settings"}
                </button>
              </div>
            </footer>
          </form>
        ) : tab === "users" ? (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-fg-muted">
                Manage login gate, account approvals, roles, active sessions, and password resets.
              </p>
              <button
                type="button"
                disabled={usersLoading}
                onClick={() => void loadUsers()}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70 disabled:opacity-50"
              >
                <RefreshCw
                  className={`size-3.5 ${usersLoading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Refresh
              </button>
            </div>

            <section
              data-admin-access-policy="true"
              className="space-y-2.5 rounded-xl border border-border bg-canvas/50 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Lock className="size-3.5 text-accent" aria-hidden="true" />
                  <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                    App Access &amp; Sign-up Policy
                  </h3>
                </div>
                <span className="text-[11px] text-fg-muted">
                  Source: {accessSource === "database" ? "Saved in Database" : "Environment Defaults"}
                </span>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-fg sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={accessRequireLogin}
                    onChange={(event) => setAccessRequireLogin(event.target.checked)}
                    className="size-4 accent-current"
                  />
                  <span>Require sign-in before viewing the application</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-fg">
                  <input
                    type="checkbox"
                    checked={accessRequireApproval}
                    onChange={(event) => setAccessRequireApproval(event.target.checked)}
                    className="size-4 accent-current"
                  />
                  <span>Require admin approval for new sign-ups</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-fg">
                  <input
                    type="checkbox"
                    checked={accessAllowRegistration}
                    onChange={(event) => setAccessAllowRegistration(event.target.checked)}
                    className="size-4 accent-current"
                  />
                  <span>Allow new users to sign up / request access</span>
                </label>
              </div>

              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  disabled={savingAccess || usersLoading}
                  onClick={() => void handleSaveAccessPolicy()}
                  className="min-h-8 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-fg hover:bg-inset disabled:opacity-50"
                >
                  {savingAccess ? "Saving…" : "Save Access Policy"}
                </button>
              </div>
            </section>

            {overview ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <div className="rounded-xl border border-border bg-inset/60 p-3">
                  <p className="text-[11px] text-fg-muted uppercase">Users</p>
                  <p className="mt-0.5 font-serif text-xl font-semibold">{overview.totalUsers}</p>
                </div>
                <div
                  className={`rounded-xl border p-3 ${
                    overview.pendingUsers > 0
                      ? "border-accent bg-highlight/40"
                      : "border-border bg-inset/60"
                  }`}
                >
                  <p className="text-[11px] text-fg-muted uppercase">Pending</p>
                  <p
                    className={`mt-0.5 font-serif text-xl font-semibold ${
                      overview.pendingUsers > 0 ? "text-accent" : ""
                    }`}
                  >
                    {overview.pendingUsers}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-inset/60 p-3">
                  <p className="text-[11px] text-fg-muted uppercase">Active Sessions</p>
                  <p className="mt-0.5 font-serif text-xl font-semibold">
                    {overview.activeSessions}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-inset/60 p-3">
                  <p className="text-[11px] text-fg-muted uppercase">Study Items</p>
                  <p className="mt-0.5 font-serif text-xl font-semibold">
                    {overview.totalStudyItems}
                  </p>
                </div>
                <div className="col-span-2 rounded-xl border border-border bg-inset/60 p-3 sm:col-span-1">
                  <p className="text-[11px] text-fg-muted uppercase">AI Asks (24h / All)</p>
                  <p className="mt-0.5 font-serif text-xl font-semibold">
                    {overview.aiAsks24h} / {overview.aiAsksTotal}
                  </p>
                </div>
              </div>
            ) : null}

            {usersError ? (
              <p
                role="alert"
                className="rounded-md border border-accent/40 bg-highlight/50 px-3 py-2 text-xs text-accent"
              >
                {usersError}
              </p>
            ) : usersNotice ? (
              <p className="rounded-md border border-border bg-inset px-3 py-2 text-xs text-fg">
                ✓ {usersNotice}
              </p>
            ) : null}

            {usersLoading && users.length === 0 ? (
              <p className="text-sm text-fg-muted">Loading accounts…</p>
            ) : (
              <div className="space-y-4">
                {pendingUsers.length > 0 ? (
                  <section data-admin-pending-list="true" className="space-y-2.5">
                    <h3 className="text-xs font-semibold tracking-wide text-accent uppercase">
                      Pending Approval ({pendingUsers.length})
                    </h3>
                    {pendingUsers.map((u) => {
                      const busy = busyUserId === u.id;
                      return (
                        <div
                          key={u.id}
                          className="space-y-2.5 rounded-xl border border-accent/45 bg-highlight/25 p-3.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-solid font-serif text-sm font-semibold text-on-accent uppercase">
                                {(u.displayName || u.username).slice(0, 1)}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate font-serif text-base font-semibold">
                                    {u.displayName}
                                  </span>
                                  <span className="rounded-full bg-highlight px-2 py-0.5 text-[10px] font-semibold text-accent uppercase">
                                    Pending
                                  </span>
                                </div>
                                <p className="truncate text-xs text-fg-muted">@{u.username}</p>
                              </div>
                            </div>
                            <div className="text-right text-[11px] text-fg-muted">
                              <p>Requested: {formatDateTime(u.createdAt)}</p>
                            </div>
                          </div>

                          {u.requestNote ? (
                            <p className="rounded-lg border border-border/70 bg-surface px-3 py-2 text-xs text-fg-soft">
                              “{u.requestNote}”
                            </p>
                          ) : null}

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              data-admin-approve={u.username}
                              disabled={busy}
                              onClick={() => void handleApproveUser(u)}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-95 disabled:opacity-50"
                            >
                              <UserCheck className="size-3.5" aria-hidden="true" />
                              Approve
                            </button>
                            <button
                              type="button"
                              data-admin-deny={u.username}
                              disabled={busy}
                              onClick={() => void handleDenyUser(u)}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-accent hover:bg-inset disabled:opacity-50"
                            >
                              <UserX className="size-3.5" aria-hidden="true" />
                              Deny
                            </button>
                            {confirmDeleteUserId === u.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeleteUser(u)}
                                  className="inline-flex min-h-8 items-center rounded-lg bg-accent-solid px-2.5 text-xs font-semibold text-on-accent disabled:opacity-50"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="inline-flex min-h-8 items-center rounded-lg border border-border bg-surface px-2 text-xs text-fg-muted"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmDeleteUserId(u.id)}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-fg-muted hover:bg-inset hover:text-fg disabled:opacity-50"
                              >
                                <Trash2 className="size-3" aria-hidden="true" />
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </section>
                ) : null}

                <div className="space-y-2.5">
                  {managedUsers.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    const busy = busyUserId === u.id;
                    const isDenied = u.status === "denied";
                    return (
                      <div
                        key={u.id}
                        className="space-y-2.5 rounded-xl border border-border bg-canvas/50 p-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-solid font-serif text-sm font-semibold text-on-accent uppercase">
                              {(u.displayName || u.username).slice(0, 1)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate font-serif text-base font-semibold">
                                  {u.displayName}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                    u.role === "admin"
                                      ? "bg-highlight text-accent"
                                      : "border border-border bg-surface text-fg-muted"
                                  }`}
                                >
                                  {u.role}
                                </span>
                                {isDenied ? (
                                  <span className="rounded-full border border-accent/40 bg-highlight/50 px-2 py-0.5 text-[10px] font-semibold text-accent uppercase">
                                    Denied
                                  </span>
                                ) : null}
                                {u.authProvider === "cloudflare" ? (
                                  <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] text-fg-muted">
                                    Cloudflare
                                  </span>
                                ) : null}
                                {isSelf ? (
                                  <span className="rounded-full border border-border bg-inset px-2 py-0.5 text-[10px] text-fg-muted">
                                    You
                                  </span>
                                ) : null}
                              </div>
                              <p className="truncate text-xs text-fg-muted">
                                @{u.username}
                                {u.email ? ` · ${u.email}` : ""}
                              </p>
                            </div>
                          </div>

                          <div className="text-right text-[11px] text-fg-muted">
                            <p>Last seen: {formatDateTime(u.lastSeenAt)}</p>
                            <p>Joined: {formatDateTime(u.createdAt)}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 text-[11px] text-fg-soft">
                          <span className="rounded-md bg-inset px-2 py-0.5">
                            {u.activeSessions} session{u.activeSessions === 1 ? "" : "s"}
                          </span>
                          <span className="rounded-md bg-inset px-2 py-0.5">
                            {u.bookmarkCount} bookmarks · {u.highlightCount} highlights ·{" "}
                            {u.noteCount} notes
                          </span>
                          <span className="rounded-md bg-inset px-2 py-0.5">
                            {u.aiAskCount} AI asks
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {isDenied ? (
                            <button
                              type="button"
                              data-admin-approve={u.username}
                              disabled={busy}
                              onClick={() => void handleApproveUser(u)}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-accent-solid px-2.5 text-xs font-semibold text-on-accent disabled:opacity-50"
                            >
                              <UserCheck className="size-3" aria-hidden="true" />
                              Approve
                            </button>
                          ) : (
                            <>
                              {!isSelf ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleToggleRole(u)}
                                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-fg hover:bg-inset disabled:opacity-50"
                                >
                                  <Shield className="size-3" aria-hidden="true" />
                                  {u.role === "admin" ? "Demote to Member" : "Make Admin"}
                                </button>
                              ) : null}

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setResettingUserId((cur) => (cur === u.id ? null : u.id));
                                  setResetPasswordDraft("");
                                }}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-fg hover:bg-inset disabled:opacity-50"
                              >
                                <KeyRound className="size-3" aria-hidden="true" />
                                Reset Password
                              </button>

                              {u.activeSessions > 0 ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleRevokeSessions(u)}
                                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-fg hover:bg-inset disabled:opacity-50"
                                >
                                  <LogOut className="size-3" aria-hidden="true" />
                                  Revoke Sessions
                                </button>
                              ) : null}

                              {!isSelf ? (
                                <button
                                  type="button"
                                  data-admin-deny={u.username}
                                  disabled={busy}
                                  onClick={() => void handleDenyUser(u)}
                                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-accent hover:bg-inset disabled:opacity-50"
                                >
                                  <UserX className="size-3" aria-hidden="true" />
                                  Deny
                                </button>
                              ) : null}
                            </>
                          )}

                          {!isSelf ? (
                            confirmDeleteUserId === u.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeleteUser(u)}
                                  className="inline-flex min-h-8 items-center rounded-lg bg-accent-solid px-2.5 text-xs font-semibold text-on-accent disabled:opacity-50"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="inline-flex min-h-8 items-center rounded-lg border border-border bg-surface px-2 text-xs text-fg-muted"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmDeleteUserId(u.id)}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-accent hover:bg-inset disabled:opacity-50"
                              >
                                <Trash2 className="size-3" aria-hidden="true" />
                                Delete
                              </button>
                            )
                          ) : null}
                        </div>

                        {resettingUserId === u.id ? (
                          <div className="flex flex-wrap gap-2 border-t border-border/70 pt-2">
                            <input
                              type="password"
                              minLength={8}
                              maxLength={128}
                              value={resetPasswordDraft}
                              onChange={(event) => setResetPasswordDraft(event.target.value)}
                              placeholder="New password (8+ chars)"
                              aria-label={`New password for ${u.username}`}
                              className="min-w-44 flex-1 rounded-lg border border-border bg-inset px-2.5 py-1.5 text-xs text-fg"
                            />
                            <button
                              type="button"
                              disabled={busy || resetPasswordDraft.length < 8}
                              onClick={() => void handleResetPassword(u)}
                              className="min-h-8 rounded-lg bg-fg px-3 text-xs font-semibold text-fg-inverse disabled:opacity-50"
                            >
                              Save Password
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "ask_ai", label: "AI Ask" },
                    { id: "auth", label: "Auth" },
                    { id: "security", label: "Security" },
                    { id: "sync", label: "Sync" },
                    { id: "admin", label: "Admin" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivityFilter(item.id)}
                    className={`min-h-8 rounded-full px-3 text-xs font-semibold transition-colors ${
                      activityFilter === item.id
                        ? "bg-fg text-fg-inverse"
                        : "border border-border bg-inset text-fg-soft hover:text-fg"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={activityLoading}
                onClick={() => void loadActivity(activityFilter)}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70 disabled:opacity-50"
              >
                <RefreshCw
                  className={`size-3.5 ${activityLoading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Refresh
              </button>
            </div>

            {activityError ? (
              <p
                role="alert"
                className="rounded-md border border-accent/40 bg-highlight/50 px-3 py-2 text-xs text-accent"
              >
                {activityError}
              </p>
            ) : null}

            {activityLoading && logs.length === 0 ? (
              <p className="text-sm text-fg-muted">Loading activity logs…</p>
            ) : logs.length === 0 ? (
              <p className="rounded-xl border border-border bg-inset/40 p-4 text-center text-xs text-fg-muted">
                No activity recorded for this filter yet.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border bg-canvas/40">
                {logs.map((entry) => (
                  <li key={entry.id} className="space-y-1 px-3.5 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-inset px-2 py-0.5 text-[10px] font-semibold tracking-wide text-accent uppercase">
                          {entry.action}
                        </span>
                        <span className="font-semibold text-fg">
                          {entry.username ? `@${entry.username}` : "anonymous"}
                        </span>
                      </div>
                      <span className="text-[11px] text-fg-muted">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                    {entry.detail ? (
                      <p className="text-xs leading-relaxed text-fg-soft">{entry.detail}</p>
                    ) : null}
                    {entry.meta ? (
                      <div className="flex flex-wrap gap-1.5 text-[10px] text-fg-muted">
                        {typeof entry.meta.ip === "string" ? (
                          <span className="rounded bg-inset px-1.5 py-0.5 font-mono">
                            {entry.meta.ip}
                          </span>
                        ) : null}
                        {typeof entry.meta.model === "string" ? (
                          <span className="rounded bg-inset px-1.5 py-0.5">{entry.meta.model}</span>
                        ) : null}
                        {typeof entry.meta.durationMs === "number" ? (
                          <span className="rounded bg-inset px-1.5 py-0.5">
                            {(entry.meta.durationMs / 1000).toFixed(1)}s
                          </span>
                        ) : null}
                        {entry.meta.webSearch === true ? (
                          <span className="rounded bg-inset px-1.5 py-0.5">web search</span>
                        ) : null}
                        {entry.meta.ok === false && typeof entry.meta.error === "string" ? (
                          <span className="rounded bg-highlight/60 px-1.5 py-0.5 text-accent">
                            {entry.meta.error}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
