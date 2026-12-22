import { useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  KeyRound,
  LogOut,
  RefreshCw,
  Shield,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { AdminModal, type AdminTab } from "@/components/admin-modal";
import { CustomTranslationsModal } from "@/components/custom-translations-modal";
import { useAuthStore } from "@/lib/auth-store";

export interface AuthModalProps {
  onClose: () => void;
  initialMode?: "login" | "register";
}

export function AuthModal({ onClose, initialMode = "login" }: AuthModalProps) {
  const user = useAuthStore((state) => state.user);
  const config = useAuthStore((state) => state.config);
  const pendingUserCount = useAuthStore((state) => state.pendingUserCount);
  const activeSessionCount = useAuthStore((state) => state.activeSessionCount);
  const syncState = useAuthStore((state) => state.syncState);
  const lastSyncedAt = useAuthStore((state) => state.lastSyncedAt);
  const syncError = useAuthStore((state) => state.syncError);
  const serverError = useAuthStore((state) => state.serverError);
  const checkSession = useAuthStore((state) => state.checkSession);
  const login = useAuthStore((state) => state.login);
  const register = useAuthStore((state) => state.register);
  const logout = useAuthStore((state) => state.logout);
  const changePassword = useAuthStore((state) => state.changePassword);
  const revokeOtherSessions = useAuthStore((state) => state.revokeOtherSessions);
  const syncNow = useAuthStore((state) => state.syncNow);

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [requestNote, setRequestNote] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [pendingSuccess, setPendingSuccess] = useState<{
    username: string;
    message: string;
  } | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>(
    pendingUserCount > 0 ? "users" : "ai",
  );
  const [customOpen, setCustomOpen] = useState(false);
  const [passwordFormOpen, setPasswordFormOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [securityBusy, setSecurityBusy] = useState(false);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [securityNotice, setSecurityNotice] = useState<string | null>(null);

  const registrationAllowed = config.hasUsers === false || config.allowRegistration;
  const effectiveMode: "login" | "register" = registrationAllowed ? mode : "login";

  useEffect(() => {
    if (adminOpen || customOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, adminOpen, customOpen]);

  if (customOpen) {
    return (
      <CustomTranslationsModal
        onClose={() => setCustomOpen(false)}
        onOpenAdminScripture={
          user?.role === "admin"
            ? () => {
                setCustomOpen(false);
                setAdminInitialTab("scripture");
                setAdminOpen(true);
              }
            : undefined
        }
      />
    );
  }

  if (adminOpen && user?.role === "admin") {
    return (
      <AdminModal
        initialTab={adminInitialTab}
        onClose={() => setAdminOpen(false)}
      />
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (effectiveMode === "login") {
        const result = await login(username, password);
        if (!result.ok) {
          setError({ message: result.error, code: result.code });
          return;
        }
        onClose();
        return;
      }

      const result = await register({
        username,
        displayName: displayName || undefined,
        password,
        inviteCode: inviteCode || undefined,
        requestNote: requestNote || undefined,
      });
      if (!result.ok) {
        setError({ message: result.error, code: result.code });
        return;
      }
      if (result.pending) {
        setPendingSuccess({
          username: result.username,
          message: result.message,
        });
        setPassword("");
        setRequestNote("");
        return;
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent) {
    event.preventDefault();
    setSecurityError(null);
    setSecurityNotice(null);
    if (newPassword !== confirmNewPassword) {
      setSecurityError("New passwords do not match.");
      return;
    }
    setSecurityBusy(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      if (!result.ok) {
        setSecurityError(result.error);
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPasswordFormOpen(false);
      const otherCount = Math.max(0, result.revokedSessions - 1);
      setSecurityNotice(
        otherCount > 0
          ? `Password updated and ${otherCount} other session${otherCount === 1 ? "" : "s"} signed out.`
          : "Password updated and this session was rotated.",
      );
    } finally {
      setSecurityBusy(false);
    }
  }

  async function handleRevokeOthers() {
    setSecurityError(null);
    setSecurityNotice(null);
    setSecurityBusy(true);
    try {
      const result = await revokeOtherSessions();
      if (!result.ok) {
        setSecurityError(result.error);
        return;
      }
      setSecurityNotice(
        result.revoked > 0
          ? `Signed out ${result.revoked} other device${result.revoked === 1 ? "" : "s"}.`
          : "No other active sessions found.",
      );
    } finally {
      setSecurityBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 desk:items-center desk:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          user
            ? "Account & study sync"
            : effectiveMode === "login"
              ? "Sign in"
              : "Create account"
        }
        data-auth-modal="true"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:rounded-2xl"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-chrome/95 px-4 py-3 backdrop-blur">
          <div className="flex items-center gap-2">
            <User className="size-4 text-accent" aria-hidden="true" />
            <h2 className="font-serif text-xl leading-tight">
              {user
                ? "Study Account"
                : effectiveMode === "login"
                  ? "Sign in"
                  : config.requireApproval && config.hasUsers !== false
                    ? "Request access"
                    : "Create account"}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close account dialog"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        {user ? (
          <div className="space-y-4 p-4">
            <div className="flex items-center gap-3 rounded-xl border border-border bg-inset/70 p-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-solid font-serif text-lg font-semibold text-on-accent uppercase">
                {(user.displayName || user.username).slice(0, 1)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-base font-semibold text-fg">
                  {user.displayName}
                </p>
                <p className="truncate text-xs text-fg-muted">
                  @{user.username}
                  {user.email ? ` · ${user.email}` : ""}
                </p>
              </div>
              {user.authProvider === "cloudflare" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-accent">
                  <ShieldCheck className="size-3" aria-hidden="true" />
                  Cloudflare
                </span>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas/60 px-3 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-fg-soft">
                {syncState === "offline" || syncState === "error" ? (
                  <CloudOff className="size-4 text-accent" aria-hidden="true" />
                ) : syncState === "synced" ? (
                  <Check className="size-4 text-accent" aria-hidden="true" />
                ) : (
                  <Cloud className="size-4 text-fg-muted" aria-hidden="true" />
                )}
                <span>
                  {syncState === "syncing"
                    ? "Syncing notes & reading position…"
                    : syncState === "synced"
                      ? `Synced${lastSyncedAt ? ` · ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}`
                      : syncError || "Ready to sync across devices"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={syncState === "syncing"}
                className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-fg hover:bg-inset disabled:opacity-50"
              >
                <RefreshCw
                  className={`size-3.5 ${syncState === "syncing" ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Sync
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCustomOpen(true)}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-inset text-sm font-semibold text-fg hover:bg-subtle/70"
            >
              <BookOpen className="size-4 text-accent" aria-hidden="true" />
              <span>Custom JSON Translations</span>
            </button>

            {user.role === "admin" ? (
              <button
                type="button"
                onClick={() => {
                  setAdminInitialTab(pendingUserCount > 0 ? "users" : "ai");
                  setAdminOpen(true);
                }}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-accent/40 bg-highlight/40 text-sm font-semibold text-accent hover:bg-highlight/70"
              >
                <Shield className="size-4" aria-hidden="true" />
                <span>Open Admin Console</span>
                {pendingUserCount > 0 ? (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent-solid px-1.5 py-0.5 text-[11px] leading-none font-semibold text-on-accent">
                    {pendingUserCount}
                  </span>
                ) : null}
              </button>
            ) : null}

            {user.authProvider !== "cloudflare" ? (
              <>
                <div className="space-y-2.5 rounded-xl border border-border bg-canvas/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                      <KeyRound className="size-3.5 text-accent" aria-hidden="true" />
                      <span>Account Security</span>
                    </div>
                    <span className="text-[11px] text-fg-muted">
                      {activeSessionCount === 1
                        ? "1 active session"
                        : `${Math.max(1, activeSessionCount)} active sessions`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 desk:grid-cols-2">
                    <button
                      type="button"
                      disabled={securityBusy}
                      onClick={() => {
                        setPasswordFormOpen((prev) => !prev);
                        setSecurityError(null);
                        setSecurityNotice(null);
                      }}
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-fg hover:bg-inset disabled:opacity-50"
                    >
                      <KeyRound className="size-3.5" aria-hidden="true" />
                      {passwordFormOpen ? "Cancel password" : "Change password"}
                    </button>
                    <button
                      type="button"
                      disabled={securityBusy || activeSessionCount <= 1}
                      onClick={() => void handleRevokeOthers()}
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-fg hover:bg-inset disabled:opacity-50"
                    >
                      <LogOut className="size-3.5" aria-hidden="true" />
                      Sign out other devices
                    </button>
                  </div>

                  {passwordFormOpen ? (
                    <form
                      onSubmit={handleChangePassword}
                      className="space-y-2.5 border-t border-border/70 pt-2.5"
                    >
                      <div>
                        <label
                          htmlFor="auth-current-password"
                          className="block text-[11px] font-medium text-fg-soft"
                        >
                          Current password
                        </label>
                        <input
                          id="auth-current-password"
                          type="password"
                          autoComplete="current-password"
                          required
                          value={currentPassword}
                          onChange={(event) => setCurrentPassword(event.target.value)}
                          className="mt-1 w-full rounded-lg border border-border bg-inset px-3 py-1.5 text-xs text-fg"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="auth-new-password"
                          className="block text-[11px] font-medium text-fg-soft"
                        >
                          New password
                        </label>
                        <input
                          id="auth-new-password"
                          type="password"
                          autoComplete="new-password"
                          required
                          minLength={8}
                          maxLength={128}
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                          placeholder="At least 8 characters"
                          className="mt-1 w-full rounded-lg border border-border bg-inset px-3 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="auth-confirm-new-password"
                          className="block text-[11px] font-medium text-fg-soft"
                        >
                          Confirm new password
                        </label>
                        <input
                          id="auth-confirm-new-password"
                          type="password"
                          autoComplete="new-password"
                          required
                          minLength={8}
                          maxLength={128}
                          value={confirmNewPassword}
                          onChange={(event) => setConfirmNewPassword(event.target.value)}
                          className="mt-1 w-full rounded-lg border border-border bg-inset px-3 py-1.5 text-xs text-fg"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={securityBusy}
                        className="min-h-9 w-full rounded-lg bg-accent-solid px-3 text-xs font-semibold text-on-accent hover:opacity-95 disabled:opacity-50"
                      >
                        {securityBusy ? "Updating password…" : "Update password"}
                      </button>
                    </form>
                  ) : null}

                  {securityError ? (
                    <p
                      role="alert"
                      className="rounded-md border border-accent/40 bg-highlight/60 px-2.5 py-1.5 text-xs text-accent"
                    >
                      {securityError}
                    </p>
                  ) : null}
                  {securityNotice ? (
                    <p
                      role="status"
                      className="rounded-md border border-border bg-inset px-2.5 py-1.5 text-xs text-fg-soft"
                    >
                      {securityNotice}
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    onClose();
                  }}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-inset text-sm font-medium text-fg hover:bg-subtle/70"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Sign out
                </button>
              </>
            ) : (
              <p className="text-xs text-fg-muted">
                Signed in via Cloudflare Access. Notes, highlights, bookmarks, and reading place
                sync automatically across your devices.
              </p>
            )}
          </div>
        ) : pendingSuccess ? (
          <div className="space-y-4 p-4">
            <div className="flex items-start gap-3 rounded-xl border border-border bg-inset/70 p-3.5">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
              <div>
                <p className="font-serif text-base font-semibold text-fg">
                  Access Request Submitted
                </p>
                <p className="mt-1 text-xs leading-relaxed text-fg-soft">
                  Account <span className="font-semibold text-fg">@{pendingSuccess.username}</span>{" "}
                  is waiting for admin approval. {pendingSuccess.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setUsername(pendingSuccess.username);
                setPendingSuccess(null);
                setMode("login");
              }}
              className="min-h-10 w-full rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent"
            >
              Back to Sign in
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 p-4">
            {registrationAllowed ? (
              <div
                role="tablist"
                aria-label="Account mode"
                className="grid grid-cols-2 gap-1 rounded-lg bg-inset p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === "login"}
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`min-h-9 rounded-md text-xs font-semibold transition-colors ${
                    effectiveMode === "login"
                      ? "bg-fg text-fg-inverse"
                      : "text-fg-soft hover:text-fg"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === "register"}
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`min-h-9 rounded-md text-xs font-semibold transition-colors ${
                    effectiveMode === "register"
                      ? "bg-fg text-fg-inverse"
                      : "text-fg-soft hover:text-fg"
                  }`}
                >
                  {config.requireApproval && config.hasUsers !== false
                    ? "Request access"
                    : "Create account"}
                </button>
              </div>
            ) : null}

            {!config.accountsEnabled ? (
              <div className="flex items-start justify-between gap-2 rounded-lg border border-border bg-inset/70 px-3 py-2 text-xs text-fg-muted">
                <p className="min-w-0 flex-1">
                  {serverError ||
                    "This build is running offline or without a sync server. Local notes still save on this device."}
                </p>
                {serverError ? (
                  <button
                    type="button"
                    onClick={() => void checkSession()}
                    className="shrink-0 rounded border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold text-fg hover:bg-inset"
                  >
                    Retry
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-fg-muted">
                {effectiveMode === "login"
                  ? "Sign in to sync highlights, bookmarks, notes, and your reading place across iPhone, iPad, and desktop."
                  : config.requireApproval && config.hasUsers !== false
                    ? "Request an account on this server. An administrator will approve your access."
                    : "Create an account on this family server. Any notes already saved on this device will merge automatically."}
              </p>
            )}

            <div>
              <label htmlFor="auth-username" className="block text-xs font-medium text-fg-soft">
                Username
              </label>
              <input
                id="auth-username"
                name="username"
                type="text"
                autoComplete="username"
                required
                minLength={3}
                maxLength={32}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="david"
                className="mt-1 w-full rounded-lg border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted"
              />
            </div>

            {effectiveMode === "register" ? (
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-xs font-medium text-fg-soft"
                >
                  Display name <span className="text-fg-muted">(optional)</span>
                </label>
                <input
                  id="auth-display-name"
                  name="displayName"
                  type="text"
                  autoComplete="name"
                  maxLength={60}
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Uncle Dave"
                  className="mt-1 w-full rounded-lg border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted"
                />
              </div>
            ) : null}

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-fg-soft">
                Password
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={effectiveMode === "login" ? "current-password" : "new-password"}
                required
                minLength={effectiveMode === "register" ? 8 : 1}
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={effectiveMode === "register" ? "At least 8 characters" : "Password"}
                className="mt-1 w-full rounded-lg border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted"
              />
            </div>

            {effectiveMode === "register" && config.requireApproval && config.hasUsers !== false ? (
              <div>
                <label
                  htmlFor="auth-request-note"
                  className="block text-xs font-medium text-fg-soft"
                >
                  Note for admin <span className="text-fg-muted">(optional)</span>
                </label>
                <input
                  id="auth-request-note"
                  name="requestNote"
                  type="text"
                  maxLength={200}
                  value={requestNote}
                  onChange={(event) => setRequestNote(event.target.value)}
                  placeholder="e.g., Hey Derek, it's Uncle Dave"
                  className="mt-1 w-full rounded-lg border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted"
                />
              </div>
            ) : null}

            {effectiveMode === "register" && config.inviteRequired ? (
              <div>
                <label
                  htmlFor="auth-invite-code"
                  className="flex items-center gap-1 text-xs font-medium text-fg-soft"
                >
                  <KeyRound className="size-3.5 text-accent" aria-hidden="true" />
                  <span>Family invite code</span>
                </label>
                <input
                  id="auth-invite-code"
                  name="inviteCode"
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(event) => setInviteCode(event.target.value)}
                  placeholder="Ask your host for the invite code"
                  className="mt-1 w-full rounded-lg border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted"
                />
              </div>
            ) : null}

            {error ? (
              error.code === "ACCOUNT_PENDING" ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-lg border border-accent/40 bg-highlight/60 px-3 py-2 text-xs text-fg"
                >
                  <Clock className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <p className="leading-relaxed">{error.message}</p>
                </div>
              ) : (
                <p
                  role="alert"
                  className="rounded-md border border-accent/40 bg-highlight/60 px-3 py-2 text-xs text-accent"
                >
                  {error.message}
                </p>
              )
            ) : null}

            <button
              type="submit"
              disabled={submitting || !config.accountsEnabled}
              className="min-h-11 w-full rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent hover:opacity-95 disabled:opacity-50"
            >
              {submitting
                ? effectiveMode === "login"
                  ? "Signing in…"
                  : config.requireApproval && config.hasUsers !== false
                    ? "Submitting request…"
                    : "Creating account…"
                : effectiveMode === "login"
                  ? "Sign in"
                  : config.requireApproval && config.hasUsers !== false
                    ? "Request access"
                    : "Create account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
