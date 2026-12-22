import { Capacitor } from "@capacitor/core";
import { create } from "zustand";
import type { AuthServerConfig, PublicUser, SyncedReadingPrefs } from "@/lib/auth-types";
import { clearBibleCache } from "@/lib/bible/load";
import { sanitizeSyncedReadingPrefs } from "@/lib/prefs";
import { clearQuranCache } from "@/lib/quran/load";
import { registerRemoteCatalogFetcher, registerRemoteScriptureFetcher } from "@/lib/scripture-fetch";
import { useScriptureCatalog } from "@/lib/scripture-store";
import { useStream } from "@/lib/store";
import { parseStudyData } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { resolveTheme, setTheme } from "@/lib/theme";

const SERVER_URL_KEY = "stream-of-time-server-url";
const BEARER_TOKEN_KEY = "stream-of-time-auth-token";
const LAST_REQUIRE_LOGIN_KEY = "stream-of-time-require-login";

export type SyncStatus = "idle" | "syncing" | "synced" | "offline" | "error";

const DEFAULT_CONFIG: AuthServerConfig = {
  inviteRequired: false,
  cfAccessEnabled: false,
  accountsEnabled: false,
  requireLogin: false,
  requireApproval: true,
  allowRegistration: true,
  ai: {
    enabled: false,
    requireAuth: true,
    webSearchEnabled: false,
    activeEndpointId: "",
    allowUserEndpointSwitch: false,
    endpoints: [],
  },
};

function isNativeCapacitor(): boolean {
  try {
    return typeof window !== "undefined" && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function readStoredString(key: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeStoredString(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function normalizeServerUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (!/^https?:\/\//i.test(trimmed)) return "";
  return trimmed;
}

interface AuthState {
  user: PublicUser | null;
  config: AuthServerConfig;
  pendingUserCount: number;
  activeSessionCount: number;
  checked: boolean;
  syncState: SyncStatus;
  lastSyncedAt: number | null;
  syncError: string | null;
  serverError: string | null;
  serverUrl: string;
  checkSession: () => Promise<void>;
  login: (
    username: string,
    password: string,
  ) => Promise<{ ok: true } | { ok: false; error: string; code?: string }>;
  register: (input: {
    username: string;
    displayName?: string;
    password: string;
    inviteCode?: string;
    requestNote?: string;
  }) => Promise<
    | { ok: true; pending?: false }
    | { ok: true; pending: true; message: string; username: string }
    | { ok: false; error: string; code?: string }
  >;
  logout: () => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ ok: true; revokedSessions: number } | { ok: false; error: string; code?: string }>;
  revokeOtherSessions: () => Promise<
    { ok: true; revoked: number; activeSessionCount: number } | { ok: false; error: string }
  >;
  syncNow: () => Promise<void>;
  setServerUrl: (url: string) => void;
}

let syncInFlight = false;
let pendingResync = false;
let lastVisibilitySyncAt = 0;
let studySyncTimer: ReturnType<typeof setTimeout> | null = null;
let prefsSyncTimer: ReturnType<typeof setTimeout> | null = null;

function clearPendingSyncTimers(): void {
  if (studySyncTimer) {
    clearTimeout(studySyncTimer);
    studySyncTimer = null;
  }
  if (prefsSyncTimer) {
    clearTimeout(prefsSyncTimer);
    prefsSyncTimer = null;
  }
  pendingResync = false;
}

function buildUrl(path: string, serverUrl: string): string | null {
  if (isNativeCapacitor()) {
    const base = normalizeServerUrl(serverUrl);
    return base ? `${base}${path}` : null;
  }
  return path;
}

async function apiRequest(
  path: string,
  serverUrl: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal; accept?: string } = {},
): Promise<Response | null> {
  const url = buildUrl(path, serverUrl);
  if (!url) return null;

  const headers = new Headers({ Accept: options.accept ?? "application/json" });
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (isNativeCapacitor()) {
    headers.set("X-Auth-Client", "native");
    const token = readStoredString(BEARER_TOKEN_KEY);
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  return fetch(url, {
    method: options.method ?? "GET",
    headers,
    credentials: isNativeCapacitor() ? "omit" : "include",
    signal: options.signal,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

export async function serverApiFetch(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal; accept?: string } = {},
): Promise<Response | null> {
  const serverUrl = useAuthStore.getState().serverUrl;
  return apiRequest(path, serverUrl, options);
}

function currentSyncedPrefsSnapshot(): SyncedReadingPrefs {
  const s = useStream.getState();
  return {
    translation: s.translation,
    compareBibleTranslation: s.compareBibleTranslation,
    reader: s.readerPrefs,
    readingOrder: s.readingOrder,
    bookIndex: s.bookIndex,
    chapter: s.chapter,
    verse: s.verse,
    quranTranslation: s.quranTranslation,
    quranArabic: s.quranArabic,
    surah: s.surah,
    ayah: s.ayah,
    theme: resolveTheme(),
    mobileNavTabs: s.mobileNavTabs,
    updatedAt: s.readingUpdatedAt,
  };
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  config: DEFAULT_CONFIG,
  pendingUserCount: 0,
  activeSessionCount: 0,
  checked: false,
  syncState: "idle",
  lastSyncedAt: null,
  syncError: null,
  serverError: null,
  serverUrl: readStoredString(SERVER_URL_KEY),

  checkSession: async () => {
    if (typeof window === "undefined") return;
    const serverUrl = get().serverUrl;
    if (isNativeCapacitor() && !normalizeServerUrl(serverUrl)) {
      writeStoredString(LAST_REQUIRE_LOGIN_KEY, "");
      useScriptureCatalog.getState().setServerCatalog(null);
      set({
        user: null,
        config: { ...DEFAULT_CONFIG, accountsEnabled: false },
        pendingUserCount: 0,
        activeSessionCount: 0,
        checked: true,
        syncState: "offline",
        serverError: null,
      });
      return;
    }

    try {
      const res = await apiRequest("/api/auth/me", serverUrl);
      if (!res) {
        useScriptureCatalog.getState().setServerCatalog(null);
        set({
          user: null,
          config: { ...DEFAULT_CONFIG, accountsEnabled: false },
          pendingUserCount: 0,
          activeSessionCount: 0,
          checked: true,
          syncState: "offline",
          serverError: null,
        });
        return;
      }
      if (!res.ok) {
        const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
        const isServerFailure = res.status >= 500;
        const wasLocked = readStoredString(LAST_REQUIRE_LOGIN_KEY) === "1";
        useScriptureCatalog.getState().setServerCatalog(null);
        set({
          user: null,
          config: { ...DEFAULT_CONFIG, accountsEnabled: false },
          pendingUserCount: 0,
          activeSessionCount: 0,
          checked: true,
          syncState: isServerFailure ? "error" : "offline",
          serverError: isServerFailure
            ? errPayload.error || "Account service unavailable (server error). Check container logs."
            : wasLocked
              ? "Account server unavailable. Retry when connected."
              : null,
        });
        return;
      }
      const data = (await res.json()) as {
        user?: PublicUser | null;
        config?: AuthServerConfig;
        pendingUserCount?: number;
        activeSessionCount?: number;
      };
      const config = data.config ?? { ...DEFAULT_CONFIG, accountsEnabled: true };
      const user = data.user ?? null;
      writeStoredString(
        LAST_REQUIRE_LOGIN_KEY,
        config.accountsEnabled && config.requireLogin ? "1" : "",
      );
      useScriptureCatalog.getState().setServerCatalog(config.scriptures ?? null);
      set({
        user,
        config,
        pendingUserCount: typeof data.pendingUserCount === "number" ? data.pendingUserCount : 0,
        activeSessionCount:
          user && typeof data.activeSessionCount === "number" ? data.activeSessionCount : 0,
        checked: true,
        syncState: "idle",
        syncError: null,
        serverError: null,
      });
      if (user) {
        await get().syncNow();
      }
    } catch {
      const wasLocked = readStoredString(LAST_REQUIRE_LOGIN_KEY) === "1";
      useScriptureCatalog.getState().setServerCatalog(null);
      set({
        user: null,
        config: { ...DEFAULT_CONFIG, accountsEnabled: false },
        pendingUserCount: 0,
        activeSessionCount: 0,
        checked: true,
        syncState: "offline",
        serverError: wasLocked ? "Offline — reconnect to the server to sign in." : null,
      });
    }
  },

  login: async (username, password) => {
    const serverUrl = get().serverUrl;
    try {
      const res = await apiRequest("/api/auth/login", serverUrl, {
        method: "POST",
        body: { username, password },
      });
      if (!res) {
        return { ok: false, error: "Configure your server URL first." };
      }
      const payload = (await res.json().catch(() => ({}))) as {
        user?: PublicUser;
        token?: string;
        pendingUserCount?: number;
        activeSessionCount?: number;
        config?: AuthServerConfig;
        error?: string;
        code?: string;
      };
      if (!res.ok || !payload.user) {
        return { ok: false, error: payload.error || "Sign in failed.", code: payload.code };
      }
      if (isNativeCapacitor() && payload.token) {
        writeStoredString(BEARER_TOKEN_KEY, payload.token);
      }
      const nextConfig = payload.config ?? get().config;
      writeStoredString(
        LAST_REQUIRE_LOGIN_KEY,
        nextConfig.accountsEnabled && nextConfig.requireLogin ? "1" : "",
      );
      clearBibleCache();
      clearQuranCache();
      useScriptureCatalog.getState().setServerCatalog(nextConfig.scriptures ?? null);
      set({
        user: payload.user,
        config: nextConfig,
        pendingUserCount:
          typeof payload.pendingUserCount === "number" ? payload.pendingUserCount : 0,
        activeSessionCount:
          typeof payload.activeSessionCount === "number" ? payload.activeSessionCount : 1,
        checked: true,
        syncError: null,
        serverError: null,
      });
      await get().syncNow();
      return { ok: true };
    } catch {
      return { ok: false, error: "Could not reach the server." };
    }
  },

  register: async (input) => {
    const serverUrl = get().serverUrl;
    try {
      const res = await apiRequest("/api/auth/register", serverUrl, {
        method: "POST",
        body: input,
      });
      if (!res) {
        return { ok: false, error: "Configure your server URL first." };
      }
      const payload = (await res.json().catch(() => ({}))) as {
        pending?: boolean;
        message?: string;
        user?: PublicUser;
        token?: string;
        pendingUserCount?: number;
        activeSessionCount?: number;
        config?: AuthServerConfig;
        error?: string;
        code?: string;
      };
      if (res.ok && payload.pending) {
        const nextConfig = payload.config ?? get().config;
        set({
          config: nextConfig,
          pendingUserCount: 0,
          activeSessionCount: 0,
          checked: true,
          serverError: null,
        });
        return {
          ok: true,
          pending: true,
          message:
            payload.message ||
            "Account request submitted! Wait for an administrator to approve your account before signing in.",
          username: payload.user?.username || input.username,
        };
      }
      if (!res.ok || !payload.user) {
        return {
          ok: false,
          error: payload.error || "Could not create account.",
          code: payload.code,
        };
      }
      if (isNativeCapacitor() && payload.token) {
        writeStoredString(BEARER_TOKEN_KEY, payload.token);
      }
      const nextConfig = payload.config ?? get().config;
      writeStoredString(
        LAST_REQUIRE_LOGIN_KEY,
        nextConfig.accountsEnabled && nextConfig.requireLogin ? "1" : "",
      );
      clearBibleCache();
      clearQuranCache();
      useScriptureCatalog.getState().setServerCatalog(nextConfig.scriptures ?? null);
      set({
        user: payload.user,
        config: nextConfig,
        pendingUserCount:
          typeof payload.pendingUserCount === "number" ? payload.pendingUserCount : 0,
        activeSessionCount:
          typeof payload.activeSessionCount === "number" ? payload.activeSessionCount : 1,
        checked: true,
        syncError: null,
        serverError: null,
      });
      await get().syncNow();
      return { ok: true };
    } catch {
      return { ok: false, error: "Could not reach the server." };
    }
  },

  logout: async () => {
    clearPendingSyncTimers();
    const serverUrl = get().serverUrl;
    const currentConfig = get().config;
    try {
      await apiRequest("/api/auth/logout", serverUrl, { method: "POST" });
    } catch {
      // Clear local session state even if network fails
    }
    writeStoredString(BEARER_TOKEN_KEY, "");
    clearBibleCache();
    clearQuranCache();
    if (!currentConfig.requireLogin) {
      void useScriptureCatalog.getState().refreshServerCatalog();
    } else {
      useScriptureCatalog.getState().setServerCatalog(null);
    }
    useStudyStore.getState().resetLocalState();
    set({
      user: null,
      pendingUserCount: 0,
      activeSessionCount: 0,
      syncState: "idle",
      lastSyncedAt: null,
      syncError: null,
    });
  },

  changePassword: async (currentPassword, newPassword) => {
    const serverUrl = get().serverUrl;
    try {
      const res = await apiRequest("/api/auth/password", serverUrl, {
        method: "POST",
        body: { currentPassword, newPassword },
      });
      if (!res) {
        return { ok: false, error: "Configure your server URL first." };
      }
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        revokedSessions?: number;
        activeSessionCount?: number;
        error?: string;
        code?: string;
      };
      if (!res.ok || !payload.ok) {
        return {
          ok: false,
          error: payload.error || "Could not change password.",
          code: payload.code,
        };
      }
      if (isNativeCapacitor() && payload.token) {
        writeStoredString(BEARER_TOKEN_KEY, payload.token);
      }
      set({
        activeSessionCount:
          typeof payload.activeSessionCount === "number" ? payload.activeSessionCount : 1,
      });
      return {
        ok: true,
        revokedSessions: typeof payload.revokedSessions === "number" ? payload.revokedSessions : 0,
      };
    } catch {
      return { ok: false, error: "Could not reach the server." };
    }
  },

  revokeOtherSessions: async () => {
    const serverUrl = get().serverUrl;
    try {
      const res = await apiRequest("/api/auth/sessions", serverUrl, {
        method: "DELETE",
      });
      if (!res) {
        return { ok: false, error: "Configure your server URL first." };
      }
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        revoked?: number;
        activeSessionCount?: number;
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        return { ok: false, error: payload.error || "Could not revoke other sessions." };
      }
      const activeSessionCount =
        typeof payload.activeSessionCount === "number" ? payload.activeSessionCount : 1;
      set({ activeSessionCount });
      return {
        ok: true,
        revoked: typeof payload.revoked === "number" ? payload.revoked : 0,
        activeSessionCount,
      };
    } catch {
      return { ok: false, error: "Could not reach the server." };
    }
  },

  syncNow: async () => {
    const { user, serverUrl } = get();
    if (!user || typeof window === "undefined") return;
    if (syncInFlight) {
      pendingResync = true;
      return;
    }

    syncInFlight = true;
    set({ syncState: "syncing", syncError: null });
    try {
      const study = useStudyStore.getState().data;
      const prefs = currentSyncedPrefsSnapshot();
      const res = await apiRequest("/api/sync", serverUrl, {
        method: "PUT",
        body: { study, prefs },
      });

      if (!res) {
        set({ syncState: "offline" });
        return;
      }

      if (res.status === 401 || res.status === 403) {
        clearPendingSyncTimers();
        writeStoredString(BEARER_TOKEN_KEY, "");
        clearBibleCache();
        clearQuranCache();
        if (get().config.requireLogin) {
          useScriptureCatalog.getState().setServerCatalog(null);
        }
        useStudyStore.getState().resetLocalState();
        set({
          user: null,
          pendingUserCount: 0,
          activeSessionCount: 0,
          syncState: "error",
          syncError: "Your session expired. Sign in again to sync.",
        });
        return;
      }

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
        set({
          syncState: "error",
          syncError: errPayload.error || "Sync failed.",
        });
        return;
      }

      const data = (await res.json()) as {
        study?: unknown;
        prefs?: unknown;
      };

      const parsedStudy = parseStudyData(data.study);
      if (parsedStudy) {
        useStudyStore.getState().applySyncedData(parsedStudy);
      }

      const parsedPrefs = sanitizeSyncedReadingPrefs(data.prefs);
      if (parsedPrefs && parsedPrefs.updatedAt > useStream.getState().readingUpdatedAt) {
        useStream.getState().applySyncedReadingPrefs(parsedPrefs);
        if (parsedPrefs.theme !== resolveTheme()) {
          setTheme(parsedPrefs.theme);
        }
      }

      set({
        syncState: "synced",
        lastSyncedAt: Date.now(),
        syncError: null,
      });
    } catch {
      set({
        syncState: "offline",
        syncError: "Offline — changes stay saved on this device.",
      });
    } finally {
      syncInFlight = false;
      if (pendingResync) {
        pendingResync = false;
        void get().syncNow();
      }
    }
  },

  setServerUrl: (url) => {
    const normalized = normalizeServerUrl(url);
    writeStoredString(SERVER_URL_KEY, normalized);
    set({ serverUrl: normalized });
    void get().checkSession();
  },
}));

let listenersInstalled = false;

export function installSyncListeners(): void {
  if (listenersInstalled || typeof window === "undefined") return;
  listenersInstalled = true;

  useStudyStore.subscribe((state, previous) => {
    if (state.localRevision === previous.localRevision) return;
    if (!useAuthStore.getState().user) return;
    if (studySyncTimer) clearTimeout(studySyncTimer);
    studySyncTimer = setTimeout(() => {
      void useAuthStore.getState().syncNow();
    }, 800);
  });

  useStream.subscribe((state, previous) => {
    if (state.readingRevision === previous.readingRevision) return;
    if (!useAuthStore.getState().user) return;
    if (prefsSyncTimer) clearTimeout(prefsSyncTimer);
    prefsSyncTimer = setTimeout(() => {
      void useAuthStore.getState().syncNow();
    }, 2000);
  });

  window.addEventListener("online", () => {
    if (useAuthStore.getState().user) {
      void useAuthStore.getState().syncNow();
    } else if (!useAuthStore.getState().config.accountsEnabled) {
      void useAuthStore.getState().checkSession();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (!useAuthStore.getState().user) return;
    const now = Date.now();
    if (now - lastVisibilitySyncAt < 15_000) return;
    lastVisibilitySyncAt = now;
    void useAuthStore.getState().syncNow();
  });
}

installSyncListeners();
registerRemoteScriptureFetcher((collection, slug) =>
  serverApiFetch(`/api/scripture/${collection}/${slug}`),
);
registerRemoteCatalogFetcher(() => serverApiFetch("/api/scripture/catalog"));
