import { useEffect, useMemo, useState } from "react";
import { Capacitor } from "@capacitor/core";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  CircleHelp,
  Cloud,
  CloudOff,
  KeyRound,
  LogOut,
  RefreshCw,
  Server,
  Share,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from "lucide-react";
import { ReaderTypographyControls } from "@/components/reader-typography-popover";
import { StudyPanelContent } from "@/components/study-drawer";
import { useAuthStore } from "@/lib/auth-store";
import type { TranslationId } from "@/lib/bible/load";
import type { CustomizableMobileTab, MobileTab } from "@/lib/mobile-nav";
import type { QuranTranslationId } from "@/lib/quran/load";
import { useScriptureCatalog } from "@/lib/scripture-store";
import type { ScriptureCollection } from "@/lib/scripture-types";
import { useStream } from "@/lib/store";
import { countStudyItems, type StudyNoteReference, type StudyTarget } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { useTheme, type ThemeMode } from "@/lib/theme";
import { useRovingGroup } from "@/lib/use-roving-group";

const IOS_TIP_DISMISSED_KEY = "stream-of-time-ios-tip-dismissed";

const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: "light", label: "Parchment" },
  { id: "dark", label: "Dark" },
  { id: "darker", label: "OLED Black" },
];

const SUB_TABS = ["study", "settings"] as const;

export interface YouPaneProps {
  onNavigateTarget: (target: StudyTarget) => void;
  onNavigateReference?: (ref: StudyNoteReference) => void;
  onViewOnTimeline?: (ref: StudyNoteReference) => void;
  onOpenAuth: (mode: "login" | "register") => void;
  onOpenAbout: () => void;
  onBack?: () => void;
  hasStudyTab?: boolean;
  hiddenTabs?: CustomizableMobileTab[];
  onOpenTab?: (tab: MobileTab) => void;
  onOpenAdmin?: () => void;
  onOpenCustomTranslations?: (collection?: ScriptureCollection) => void;
  editorPresentation?: "inline" | "fullscreen" | "external";
}

export function YouPane({
  onNavigateTarget,
  onNavigateReference,
  onViewOnTimeline,
  onOpenAuth,
  onOpenAbout,
  onBack,
  hasStudyTab = true,
  onOpenTab,
  onOpenAdmin,
  onOpenCustomTranslations,
  editorPresentation = "fullscreen",
}: YouPaneProps) {
  const [subTab, setSubTab] = useState<"study" | "settings">("study");
  const [showIosTip, setShowIosTip] = useState(false);
  const [serverDraft, setServerDraft] = useState("");
  const [serverEditorOpen, setServerEditorOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const user = useAuthStore((state) => state.user);
  const config = useAuthStore((state) => state.config);
  const pendingUserCount = useAuthStore((state) => state.pendingUserCount);
  const activeSessionCount = useAuthStore((state) => state.activeSessionCount);
  const syncState = useAuthStore((state) => state.syncState);
  const lastSyncedAt = useAuthStore((state) => state.lastSyncedAt);
  const syncError = useAuthStore((state) => state.syncError);
  const serverError = useAuthStore((state) => state.serverError);
  const serverUrl = useAuthStore((state) => state.serverUrl);
  const setServerUrl = useAuthStore((state) => state.setServerUrl);
  const checkSession = useAuthStore((state) => state.checkSession);
  const syncNow = useAuthStore((state) => state.syncNow);
  const logout = useAuthStore((state) => state.logout);

  const studyData = useStudyStore((state) => state.data);
  const studyCount = useMemo(() => countStudyItems(studyData), [studyData]);
  const bibleCatalog = useScriptureCatalog((state) => state.bibles);
  const quranCatalog = useScriptureCatalog((state) => state.quran);

  const [theme, setTheme] = useTheme();
  const translation = useStream((state) => state.translation);
  const setTranslation = useStream((state) => state.setTranslation);
  const readingOrder = useStream((state) => state.readingOrder);
  const setReadingOrder = useStream((state) => state.setReadingOrder);
  const quranTranslation = useStream((state) => state.quranTranslation);
  const setQuranTranslation = useStream((state) => state.setQuranTranslation);
  const quranArabic = useStream((state) => state.quranArabic);
  const toggleQuranArabic = useStream((state) => state.toggleQuranArabic);

  const effectiveSubTab = hasStudyTab ? "settings" : subTab;
  const { getItemProps: getSubTabProps } = useRovingGroup(SUB_TABS, subTab, setSubTab);

  const isNative = (() => {
    try {
      return typeof window !== "undefined" && Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  })();

  useEffect(() => {
    setServerDraft(serverUrl);
  }, [serverUrl]);

  useEffect(() => {
    setConfirmSignOut(false);
  }, [user?.id]);

  useEffect(() => {
    if (typeof window === "undefined" || isNative) return;
    try {
      if (window.localStorage.getItem(IOS_TIP_DISMISSED_KEY) === "1") return;
      const ua = window.navigator.userAgent || "";
      const isIos =
        /iphone|ipad|ipod/i.test(ua) ||
        (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
      const isStandalone =
        Boolean((window.navigator as { standalone?: boolean }).standalone) ||
        window.matchMedia?.("(display-mode: standalone)").matches;
      if (isIos && !isStandalone) {
        setShowIosTip(true);
      }
    } catch {
      // Ignore storage / UA read errors
    }
  }, [isNative]);

  function dismissIosTip() {
    setShowIosTip(false);
    try {
      window.localStorage.setItem(IOS_TIP_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }

  function handleThemeSelect(nextTheme: ThemeMode) {
    setTheme(nextTheme);
    useStream.setState((cur) => ({
      readingRevision: cur.readingRevision + 1,
      readingUpdatedAt: Date.now(),
    }));
  }

  return (
    <section
      id="you-pane"
      aria-label="You: account and settings"
      className="flex h-full min-h-0 flex-col bg-surface text-fg"
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-chrome px-3 medium:px-4">
        <div className="flex min-w-0 items-center gap-2">
          {onBack ? (
            <button
              type="button"
              data-you-back="true"
              aria-label="Back to previous view"
              onClick={onBack}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-inset active:bg-inset medium:hidden"
            >
              <ArrowLeft className="size-5" aria-hidden="true" />
            </button>
          ) : null}
          <h1 className="truncate font-serif text-xl leading-tight font-semibold text-fg">
            You
          </h1>
        </div>

        {!hasStudyTab ? (
          <div
            role="tablist"
            aria-label="You sections"
            className="inline-flex rounded-lg border border-border bg-surface p-1"
          >
            <button
              type="button"
              role="tab"
              {...getSubTabProps("study", 0)}
              aria-selected={subTab === "study"}
              onClick={() => setSubTab("study")}
              className={`inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors active:opacity-80 ${
                subTab === "study" ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
              }`}
            >
              <Bookmark className="size-4" aria-hidden="true" />
              <span>Study{studyCount > 0 ? ` (${studyCount})` : ""}</span>
            </button>
            <button
              type="button"
              role="tab"
              {...getSubTabProps("settings", 1)}
              aria-selected={subTab === "settings"}
              onClick={() => setSubTab("settings")}
              className={`inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors active:opacity-80 ${
                subTab === "settings" ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
              }`}
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              <span>Settings</span>
            </button>
          </div>
        ) : null}
      </header>

      {effectiveSubTab === "study" ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <StudyPanelContent
            inMobileTab
            onNavigateTarget={onNavigateTarget}
            onNavigateReference={onNavigateReference}
            onViewOnTimeline={onViewOnTimeline}
            onPlanStarted={() => onOpenTab?.("bible")}
            onJourneyStarted={() => onOpenTab?.("map")}
            editorPresentation={editorPresentation}
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 pb-8 medium:pb-[calc(2rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-2xl space-y-6">
          <div className="rounded-xl border border-border bg-inset/50 p-4">
            {user ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-solid font-serif text-base font-semibold text-on-accent uppercase">
                    {(user.displayName || user.username).slice(0, 1)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-serif text-base font-semibold text-fg">
                        {user.displayName}
                      </p>
                      {user.authProvider === "cloudflare" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-1 text-xs font-medium text-accent">
                          <ShieldCheck className="size-3" aria-hidden="true" />
                          Cloudflare
                        </span>
                      ) : null}
                    </div>
                    <p className="truncate text-xs leading-4 text-fg-muted">
                      @{user.username}
                      {syncState === "synced" && lastSyncedAt
                        ? ` · Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
                        : syncState === "syncing"
                          ? " · Syncing…"
                          : syncError
                            ? ` · ${syncError}`
                            : ""}
                    </p>
                  </div>
                </div>

                {confirmSignOut ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2"
                  >
                    <span className="text-xs font-medium text-fg">Sign out of this device?</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmSignOut(false)}
                        className="min-h-11 rounded-lg border border-border bg-inset px-3 text-xs font-medium text-fg hover:bg-subtle/70 active:bg-subtle"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmSignOut(false);
                          void logout();
                        }}
                        className="min-h-11 rounded-lg bg-accent-solid px-3 text-xs font-semibold text-on-accent active:opacity-80"
                      >
                        Sign out
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={user.authProvider !== "cloudflare" ? "grid grid-cols-2 gap-2" : "flex"}>
                    <button
                      type="button"
                      disabled={syncState === "syncing"}
                      onClick={() => void syncNow()}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-fg transition-colors hover:bg-subtle/70 active:bg-subtle disabled:opacity-50"
                    >
                      {syncState === "offline" || syncState === "error" ? (
                        <CloudOff className="size-4 text-accent" aria-hidden="true" />
                      ) : syncState === "synced" ? (
                        <Check className="size-4 text-accent" aria-hidden="true" />
                      ) : (
                        <RefreshCw
                          className={`size-4 ${syncState === "syncing" ? "animate-spin" : ""}`}
                          aria-hidden="true"
                        />
                      )}
                      <span>{syncState === "syncing" ? "Syncing…" : "Sync now"}</span>
                    </button>
                    {user.authProvider !== "cloudflare" ? (
                      <button
                        type="button"
                        onClick={() => setConfirmSignOut(true)}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-subtle/70 hover:text-fg active:bg-subtle"
                      >
                        <LogOut className="size-4" aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    ) : null}
                  </div>
                )}

                {user.role === "admin" && onOpenAdmin ? (
                  <button
                    type="button"
                    data-you-admin="true"
                    onClick={onOpenAdmin}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-accent/50 bg-highlight/50 px-3 text-sm font-semibold text-accent transition-colors hover:bg-highlight/70 active:bg-highlight"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Shield className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">Admin Console (AI, Users &amp; Activity)</span>
                      {pendingUserCount > 0 ? (
                        <span
                          data-admin-pending-count="true"
                          className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-accent-solid px-2 py-1 text-xs leading-none font-semibold text-on-accent tabular-nums"
                        >
                          {pendingUserCount}
                        </span>
                      ) : null}
                    </span>
                    <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                  </button>
                ) : null}

                {user.authProvider !== "cloudflare" ? (
                  <button
                    type="button"
                    data-you-account-security="true"
                    onClick={() => onOpenAuth("login")}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-fg transition-colors hover:bg-inset active:bg-inset"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <KeyRound className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      <span className="truncate">Account security &amp; password</span>
                      {activeSessionCount > 1 ? (
                        <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-inset px-2 py-1 text-xs leading-none font-semibold text-fg-muted tabular-nums">
                          {activeSessionCount} devices
                        </span>
                      ) : null}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-fg-muted" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-fg-soft">
                    {serverError ? (
                      <CloudOff className="size-5 text-accent" aria-hidden="true" />
                    ) : (
                      <User className="size-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-fg">
                      {config.accountsEnabled
                        ? "Sync your study notes"
                        : serverError
                          ? "Account sync unavailable"
                          : "Saved on this device"}
                    </p>
                    <p className="text-xs leading-4 text-fg-muted">
                      {config.accountsEnabled
                        ? "Sign in to back up highlights, notes, and reading place."
                        : serverError
                          ? serverError
                          : isNative
                            ? "Works offline. Connect a family server to sync."
                            : "Highlights and notes stay on this device."}
                    </p>
                  </div>
                </div>
                {config.accountsEnabled ? (
                  <div className={config.hasUsers === false || config.allowRegistration ? "grid grid-cols-2 gap-2" : "flex"}>
                    <button
                      type="button"
                      data-you-signin="true"
                      onClick={() => onOpenAuth("login")}
                      className="min-h-11 flex-1 rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-fg transition-colors hover:bg-subtle/70 active:bg-subtle"
                    >
                      Sign in
                    </button>
                    {config.hasUsers === false || config.allowRegistration ? (
                      <button
                        type="button"
                        data-you-register="true"
                        onClick={() => onOpenAuth("register")}
                        className="min-h-11 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 active:opacity-80"
                      >
                        {config.requireApproval && config.hasUsers !== false
                          ? "Request access"
                          : "Create account"}
                      </button>
                    ) : null}
                  </div>
                ) : serverError ? (
                  <button
                    type="button"
                    onClick={() => void checkSession()}
                    className="min-h-11 w-full rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-fg hover:bg-subtle/70 active:bg-subtle"
                  >
                    Retry
                  </button>
                ) : null}
              </div>
            )}

            {isNative ? (
              <div className="mt-3 border-t border-border pt-3">
                <button
                  type="button"
                  aria-expanded={serverEditorOpen}
                  onClick={() => setServerEditorOpen((prev) => !prev)}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-xs font-medium text-fg-muted transition-colors hover:bg-surface hover:text-fg active:bg-surface"
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <Server className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {serverUrl ? `Server: ${serverUrl}` : "Connect self-hosted Unraid server"}
                    </span>
                  </span>
                  <Cloud className="size-4 shrink-0" aria-hidden="true" />
                </button>
                {serverEditorOpen ? (
                  <form
                    className="mt-2 flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      setServerUrl(serverDraft);
                      setServerEditorOpen(false);
                    }}
                  >
                    <input
                      type="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      inputMode="url"
                      enterKeyHint="done"
                      value={serverDraft}
                      onChange={(event) => setServerDraft(event.target.value)}
                      placeholder="https://bible.yourdomain.com"
                      aria-label="Self-hosted server URL"
                      className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:text-sm"
                    />
                    <button
                      type="submit"
                      className="min-h-11 rounded-lg bg-fg px-4 text-sm font-semibold text-fg-inverse active:opacity-80"
                    >
                      Save
                    </button>
                  </form>
                ) : null}
              </div>
            ) : null}
          </div>

          {showIosTip ? (
            <div className="flex items-start gap-3 rounded-xl border border-accent/40 bg-highlight/50 p-4 text-xs leading-5 text-fg">
              <Share className="mt-1 size-4 shrink-0 text-accent" aria-hidden="true" />
              <p className="min-w-0 flex-1">
                <strong className="font-semibold">Install on iPhone / iPad:</strong> Tap Safari’s{" "}
                <span className="font-semibold">Share</span> button, then{" "}
                <span className="font-semibold">Add to Home Screen</span> for full-screen reading
                and long-term storage.
              </p>
              <button
                type="button"
                aria-label="Dismiss iOS install tip"
                onClick={dismissIosTip}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-surface hover:text-fg active:bg-surface"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <section>
            <h2 className="text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
              Theme
            </h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((item) => {
                const active = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleThemeSelect(item.id)}
                    className={`min-h-11 rounded-lg border px-2 text-sm font-medium transition-colors active:opacity-80 ${
                      active
                        ? "border-accent bg-fg text-fg-inverse"
                        : "border-border bg-inset text-fg hover:bg-subtle/70"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
              Bible reading order
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  { id: "canonical", label: "Canonical" },
                  { id: "chronological", label: "Chronological" },
                ] as const
              ).map((item) => {
                const active = readingOrder === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setReadingOrder(item.id)}
                    className={`min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors active:opacity-80 ${
                      active
                        ? "border-accent bg-fg text-fg-inverse"
                        : "border-border bg-inset text-fg hover:bg-subtle/70"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
              Bible translation
            </h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {bibleCatalog.map((item) => {
                const active = translation === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTranslation(item.id as TranslationId)}
                    className={`min-h-11 rounded-lg border px-4 text-sm font-medium transition-colors active:opacity-80 ${
                      active
                        ? "border-accent bg-fg text-fg-inverse"
                        : "border-border bg-inset text-fg hover:bg-subtle/70"
                    }`}
                  >
                    {item.source === "local" ? `${item.label} (Local)` : item.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
              Quran translation
            </h2>
            <div className="mt-2 grid grid-cols-1 gap-2 medium:grid-cols-2">
              {quranCatalog.map((item) => {
                const active = quranTranslation === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setQuranTranslation(item.id as QuranTranslationId)}
                    className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors active:opacity-80 ${
                      active
                        ? "border-accent bg-fg text-fg-inverse"
                        : "border-border bg-inset text-fg hover:bg-subtle/70"
                    }`}
                  >
                    {item.source === "local" ? `${item.label} (Local)` : item.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              data-android-quran-arabic="true"
              aria-pressed={quranArabic}
              onClick={toggleQuranArabic}
              className={`mt-2 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 text-sm font-medium transition-colors active:opacity-80 ${
                quranArabic
                  ? "border-accent bg-fg text-fg-inverse"
                  : "border-border bg-inset text-fg hover:bg-subtle/70"
              }`}
            >
              <span className="flex items-center gap-2">
                <span>Arabic Uthmani script</span>
                <span dir="rtl" lang="ar" className="font-arabic text-base leading-none">
                  العربية
                </span>
              </span>
              <span className="shrink-0 rounded-full border border-current/25 px-2 py-1 text-xs font-semibold">
                {quranArabic ? "On" : "Off"}
              </span>
            </button>
          </section>

          {onOpenCustomTranslations ? (
            <section>
              <h2 className="text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
                Custom translations
              </h2>
              <button
                type="button"
                data-you-custom-translations="true"
                onClick={() => onOpenCustomTranslations()}
                className="mt-2 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border bg-inset px-3 text-sm font-medium text-fg transition-colors hover:bg-subtle/70 active:bg-subtle"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <BookOpen className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span className="truncate">Manage custom JSON translations</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-fg-muted" aria-hidden="true" />
              </button>
            </section>
          ) : null}

          <section data-android-reading-comfort="true">
            <h2 className="text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
              Reading comfort
            </h2>
            <div className="mt-2 rounded-xl border border-border bg-canvas/50 p-4">
              <ReaderTypographyControls showPreview />
            </div>
          </section>

          <section>
            <h2 className="text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase">
              About
            </h2>
            <button
              type="button"
              data-you-about="true"
              onClick={onOpenAbout}
              className="mt-2 flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-border bg-inset px-4 py-3 text-left transition-colors hover:bg-subtle/70 active:bg-subtle"
            >
              <span className="flex min-w-0 items-center gap-3">
                <CircleHelp className="size-5 shrink-0 text-accent" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-fg">
                    About Stream of Time
                  </span>
                  <span className="block text-xs leading-4 text-fg-muted">
                    Purpose, inspiration, and quick guide
                  </span>
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-fg-muted" aria-hidden="true" />
            </button>
          </section>
          </div>
        </div>
      )}
    </section>
  );
}
