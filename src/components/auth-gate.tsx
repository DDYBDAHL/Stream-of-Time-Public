import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import {
  CheckCircle2,
  Clock,
  CloudOff,
  KeyRound,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { StreamCrest } from "@/components/ui/stream-crest";
import { useAuthStore } from "@/lib/auth-store";
import { useRovingGroup } from "@/lib/use-roving-group";

const AUTH_MODES = ["login", "register"] as const;

export interface AuthGateProps {
  loading?: boolean;
}

export function AuthGate({ loading = false }: AuthGateProps) {
  const config = useAuthStore((state) => state.config);
  const serverError = useAuthStore((state) => state.serverError);
  const serverUrl = useAuthStore((state) => state.serverUrl);
  const setServerUrl = useAuthStore((state) => state.setServerUrl);
  const checkSession = useAuthStore((state) => state.checkSession);
  const login = useAuthStore((state) => state.login);
  const register = useAuthStore((state) => state.register);

  const userToggledModeRef = useRef(false);
  const [mode, setMode] = useState<"login" | "register">(
    config.hasUsers === false ? "register" : "login",
  );
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [requestNote, setRequestNote] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [pendingNotice, setPendingNotice] = useState<{ username: string; message: string } | null>(
    null,
  );
  const [serverEditorOpen, setServerEditorOpen] = useState(false);
  const [serverDraft, setServerDraft] = useState(serverUrl);

  const isNative = (() => {
    try {
      return typeof window !== "undefined" && Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  })();

  const registrationAllowed = config.hasUsers === false || config.allowRegistration;

  useEffect(() => {
    setServerDraft(serverUrl);
  }, [serverUrl]);

  useEffect(() => {
    if (userToggledModeRef.current) return;
    if (config.hasUsers === false) {
      setMode("register");
    } else if (!registrationAllowed) {
      setMode("login");
    }
  }, [config.hasUsers, registrationAllowed]);

  const effectiveMode: "login" | "register" = registrationAllowed ? mode : "login";
  const authTabs = useRovingGroup(AUTH_MODES, effectiveMode, (next) => {
    userToggledModeRef.current = true;
    setMode(next);
    setError(null);
  });

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (effectiveMode === "register" && password !== confirmPassword) {
      setError({ message: "Passwords do not match." });
      return;
    }

    setSubmitting(true);
    try {
      if (effectiveMode === "login") {
        const result = await login(username, password);
        if (!result.ok) {
          setError({ message: result.error, code: result.code });
        }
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
        setPendingNotice({
          username: result.username,
          message: result.message,
        });
        setPassword("");
        setConfirmPassword("");
        setRequestNote("");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      data-auth-gate={loading ? "loading" : "true"}
      className="flex min-h-dvh flex-col bg-canvas text-fg pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center justify-end px-4 pt-3">
        <ThemeSwitcher />
      </div>

      <main className="flex flex-1 items-center justify-center px-4 py-6">
        <div className="w-full max-w-md space-y-5">
          <div className="flex flex-col items-center text-center">
            <StreamCrest className="size-10 shrink-0 rounded-lg border border-border shadow-xs" />
            <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-fg">
              Stream of Time
            </h1>
            <p className="mt-1 text-xs text-fg-muted">
              Scripture &amp; Ussher Chronology Study
            </p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-surface p-6 text-sm text-fg-soft shadow-[var(--shadow-popover)]">
              <RefreshCw className="size-4 animate-spin text-accent" aria-hidden="true" />
              <span>Checking session…</span>
            </div>
          ) : serverError && !config.accountsEnabled ? (
            <div className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-popover)]">
              <div className="flex items-start gap-3">
                <CloudOff className="mt-1 size-5 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <h2 className="font-serif text-lg font-semibold text-fg">
                    Server Connection Needed
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-fg-muted">{serverError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void checkSession()}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent hover:opacity-95"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Retry Connection
              </button>
            </div>
          ) : pendingNotice ? (
            <div
              data-auth-request-submitted="true"
              className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-popover)]"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-1 size-5 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <h2 className="font-serif text-lg font-semibold text-fg">
                    Access Request Submitted
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-fg-soft">
                    Account <span className="font-semibold text-fg">@{pendingNotice.username}</span>{" "}
                    is waiting for administrator approval. {pendingNotice.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  userToggledModeRef.current = true;
                  setUsername(pendingNotice.username);
                  setPendingNotice(null);
                  setError(null);
                  setMode("login");
                }}
                className="min-h-11 w-full rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent hover:opacity-95"
              >
                Back to Sign in
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-popover)]"
            >
              <div className="flex items-center gap-2 border-b border-border/70 pb-3">
                <Lock className="size-4 text-accent" aria-hidden="true" />
                <h2 className="font-serif text-lg font-semibold text-fg">
                  {config.hasUsers === false
                    ? "Set Up Host Admin Account"
                    : effectiveMode === "login"
                      ? "Sign in to continue"
                      : config.requireApproval
                        ? "Request access"
                        : "Create account"}
                </h2>
              </div>

              {registrationAllowed ? (
                <div
                  role="tablist"
                  aria-label="Account mode"
                  className="grid grid-cols-2 gap-1 rounded-lg bg-inset p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    data-auth-tab="login"
                    aria-selected={effectiveMode === "login"}
                    onClick={() => {
                      userToggledModeRef.current = true;
                      setMode("login");
                      setError(null);
                    }}
                    {...authTabs.getItemProps("login", 0)}
                    className={`min-h-11 rounded-md text-xs font-semibold transition-colors ${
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
                    data-auth-tab="register"
                    aria-selected={effectiveMode === "register"}
                    onClick={() => {
                      userToggledModeRef.current = true;
                      setMode("register");
                      setError(null);
                    }}
                    {...authTabs.getItemProps("register", 1)}
                    className={`min-h-11 rounded-md text-xs font-semibold transition-colors ${
                      effectiveMode === "register"
                        ? "bg-fg text-fg-inverse"
                        : "text-fg-soft hover:text-fg"
                    }`}
                  >
                    {config.hasUsers === false
                      ? "Create Admin"
                      : config.requireApproval
                        ? "Request access"
                        : "Create account"}
                  </button>
                </div>
              ) : null}

              {config.hasUsers === false && effectiveMode === "register" ? (
                <div className="flex items-start gap-2 rounded-lg border border-accent/35 bg-highlight/40 px-3 py-2 text-xs text-fg">
                  <ShieldCheck className="mt-1 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <p className="leading-relaxed">
                    Welcome! The first account created automatically becomes the{" "}
                    <strong className="font-semibold">administrator</strong> and enters immediately.
                  </p>
                </div>
              ) : effectiveMode === "register" && config.requireApproval ? (
                <p className="text-xs leading-relaxed text-fg-muted">
                  New sign-ups require approval from the administrator before you can open the app.
                </p>
              ) : null}

              <div>
                <label htmlFor="gate-username" className="block text-xs font-medium text-fg-soft">
                  Username
                </label>
                <input
                  id="gate-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={32}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="david"
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-inset px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                />
              </div>

              {effectiveMode === "register" ? (
                <div>
                  <label
                    htmlFor="gate-display-name"
                    className="block text-xs font-medium text-fg-soft"
                  >
                    Display name <span className="text-fg-muted">(optional)</span>
                  </label>
                  <input
                    id="gate-display-name"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    maxLength={60}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    placeholder="Uncle Dave"
                    className="mt-1 min-h-11 w-full rounded-lg border border-border bg-inset px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                  />
                </div>
              ) : null}

              <div>
                <label htmlFor="gate-password" className="block text-xs font-medium text-fg-soft">
                  Password
                </label>
                <input
                  id="gate-password"
                  name="password"
                  type="password"
                  autoComplete={effectiveMode === "login" ? "current-password" : "new-password"}
                  required
                  minLength={effectiveMode === "register" ? 8 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={effectiveMode === "register" ? "At least 8 characters" : "Password"}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-inset px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                />
              </div>

              {effectiveMode === "register" ? (
                <div>
                  <label
                    htmlFor="gate-confirm-password"
                    className="block text-xs font-medium text-fg-soft"
                  >
                    Confirm password
                  </label>
                  <input
                    id="gate-confirm-password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Re-enter password"
                    className="mt-1 min-h-11 w-full rounded-lg border border-border bg-inset px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                  />
                </div>
              ) : null}

              {effectiveMode === "register" && config.requireApproval && config.hasUsers !== false ? (
                <div>
                  <label
                    htmlFor="gate-request-note"
                    className="block text-xs font-medium text-fg-soft"
                  >
                    Note for admin <span className="text-fg-muted">(optional)</span>
                  </label>
                  <input
                    id="gate-request-note"
                    name="requestNote"
                    type="text"
                    maxLength={200}
                    value={requestNote}
                    onChange={(event) => setRequestNote(event.target.value)}
                    placeholder="e.g., Hey Derek, it's Uncle Dave"
                    className="mt-1 min-h-11 w-full rounded-lg border border-border bg-inset px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                  />
                </div>
              ) : null}

              {effectiveMode === "register" && config.inviteRequired ? (
                <div>
                  <label
                    htmlFor="gate-invite-code"
                    className="flex items-center gap-1 text-xs font-medium text-fg-soft"
                  >
                    <KeyRound className="size-4 text-accent" aria-hidden="true" />
                    <span>Family invite code</span>
                  </label>
                  <input
                    id="gate-invite-code"
                    name="inviteCode"
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(event) => setInviteCode(event.target.value)}
                    placeholder="Ask your host for the invite code"
                    className="mt-1 min-h-11 w-full rounded-lg border border-border bg-inset px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                  />
                </div>
              ) : null}

              {error ? (
                error.code === "ACCOUNT_PENDING" ? (
                  <div
                    role="status"
                    data-auth-pending-notice="true"
                    className="flex items-start gap-2 rounded-lg border border-accent/40 bg-highlight/60 px-3 py-3 text-xs text-fg"
                  >
                    <Clock className="mt-1 size-4 shrink-0 text-accent" aria-hidden="true" />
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
                disabled={submitting}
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
                    : config.hasUsers === false
                      ? "Create Admin Account"
                      : config.requireApproval
                        ? "Request Access"
                        : "Create account"}
              </button>
            </form>
          )}

          {isNative ? (
            <div className="text-center">
              <button
                type="button"
                aria-expanded={serverEditorOpen}
                onClick={() => setServerEditorOpen((prev) => !prev)}
                className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-xs text-fg-muted hover:text-fg"
              >
                <Server className="size-4" aria-hidden="true" />
                <span>Change server URL / use offline</span>
              </button>
              {serverEditorOpen ? (
                <form
                  className="mt-2 flex gap-2 rounded-xl border border-border bg-surface p-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setServerUrl(serverDraft);
                    setServerEditorOpen(false);
                  }}
                >
                  <input
                    type="url"
                    value={serverDraft}
                    onChange={(event) => setServerDraft(event.target.value)}
                    placeholder="Leave blank for offline mode"
                    aria-label="Self-hosted server URL"
                    className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-inset px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-11 rounded-md bg-fg px-4 text-xs font-semibold text-fg-inverse"
                  >
                    Apply
                  </button>
                </form>
              ) : null}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
