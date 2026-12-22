import { useEffect, useMemo, useState } from "react";
import { Capacitor } from "@capacitor/core";
import {
  ArrowLeftRight,
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  CircleHelp,
  Cloud,
  CloudOff,
  KeyRound,
  LogOut,
  MessageCircle,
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
import {
  CUSTOMIZABLE_MOBILE_TABS,
  MOBILE_NAV_PRESETS,
  buildMobileBottomTabs,
  sameMobileNavTabs,
  type CustomizableMobileTab,
  type MobileTab,
} from "@/lib/mobile-nav";
import type { QuranTranslationId } from "@/lib/quran/load";
import { useScriptureCatalog } from "@/lib/scripture-store";
import type { ScriptureCollection } from "@/lib/scripture-types";
import { useStream } from "@/lib/store";
import { countStudyItems, type StudyNoteReference, type StudyTarget } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import { useTheme, type ThemeMode } from "@/lib/theme";

const IOS_TIP_DISMISSED_KEY = "stream-of-time-ios-tip-dismissed";

const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: "light", label: "Parchment" },
  { id: "dark", label: "Dark" },
  { id: "darker", label: "OLED Black" },
];

const CUSTOMIZABLE_META: Record<
  CustomizableMobileTab,
  { label: string; description: string; icon: typeof Bookmark }
> = {
  study: {
    label: "Study",
    description: "Bookmarks, highlights & notes",
    icon: Bookmark,
  },
  quran: {
    label: "Quran",
    description: "Surahs & parallels",
    icon: BookMarked,
  },
  ask: {
    label: "Ask",
    description: "Study AI & offline chart Q&A",
    icon: MessageCircle,
  },
};

const ALL_TAB_LABELS: Record<MobileTab, string> = {
  map: "Map",
  bible: "Bible",
  study: "Study",
  quran: "Quran",
  ask: "Ask",
  you: "You",
};

export interface YouPaneProps {
  onNavigateTarget: (target: StudyTarget) => void;
  onNavigateReference?: (ref: StudyNoteReference) => void;
  onViewOnTimeline?: (ref: StudyNoteReference) => void;
  onOpenAuth: (mode: "login" | "register") => void;
  onOpenAbout: () => void;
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
  hasStudyTab = false,
  hiddenTabs = [],
  onOpenTab,
  onOpenAdmin,
  onOpenCustomTranslations,
  editorPresentation = "fullscreen",
}: YouPaneProps) {
  const [subTab, setSubTab] = useState<"study" | "settings">("study");
  const [showIosTip, setShowIosTip] = useState(false);
  const [serverDraft, setServerDraft] = useState("");
  const [serverEditorOpen, setServerEditorOpen] = useState(false);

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
  const mobileNavTabs = useStream((state) => state.mobileNavTabs);
  const setMobileNavTabs = useStream((state) => state.setMobileNavTabs);

  const effectiveSubTab = hasStudyTab ? "settings" : subTab;
  const activeBottomPreview = useMemo(
    () => buildMobileBottomTabs(mobileNavTabs),
    [mobileNavTabs],
  );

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

  function toggleMiddleTab(tabId: CustomizableMobileTab) {
    const isIncluded = mobileNavTabs.includes(tabId);
    if (isIncluded) {
      if (mobileNavTabs.length <= 1) return;
      setMobileNavTabs(mobileNavTabs.filter((t) => t !== tabId));
      return;
    }
    if (mobileNavTabs.length < 2) {
      setMobileNavTabs([...mobileNavTabs, tabId]);
      return;
    }
    setMobileNavTabs([mobileNavTabs[0], tabId]);
  }

  function swapMiddleOrder() {
    if (mobileNavTabs.length === 2) {
      setMobileNavTabs([mobileNavTabs[1], mobileNavTabs[0]]);
    }
  }

  return (
    <section
      id="you-pane"
      aria-label="You: account, study notes, and settings"
      className="flex h-full min-h-0 flex-col bg-surface text-fg"
    >
      <div className="shrink-0 border-b border-border bg-chrome/60 px-4 pt-3 pb-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-serif text-2xl leading-tight">You</h1>
          {!hasStudyTab ? (
            <div
              role="tablist"
              aria-label="You sections"
              className="inline-flex rounded-lg border border-border bg-surface p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={subTab === "study"}
                onClick={() => setSubTab("study")}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                  subTab === "study" ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
                }`}
              >
                <Bookmark className="size-3.5" aria-hidden="true" />
                <span>Study{studyCount > 0 ? ` (${studyCount})` : ""}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={subTab === "settings"}
                onClick={() => setSubTab("settings")}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                  subTab === "settings" ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
                }`}
              >
                <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                <span>Settings</span>
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-3 rounded-xl border border-border bg-surface p-3 shadow-xs">
          {user ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-solid font-serif text-base font-semibold text-on-accent uppercase">
                  {(user.displayName || user.username).slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate font-serif text-base font-semibold text-fg">
                      {user.displayName}
                    </p>
                    {user.authProvider === "cloudflare" ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full border border-border bg-inset px-1.5 py-0.5 text-[10px] font-medium text-accent">
                        <ShieldCheck className="size-2.5" aria-hidden="true" />
                        Cloudflare
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-fg-muted">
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
                <button
                  type="button"
                  aria-label="Sync now"
                  title="Sync now"
                  disabled={syncState === "syncing"}
                  onClick={() => void syncNow()}
                  className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-inset text-fg hover:bg-subtle/70 disabled:opacity-50"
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
                </button>
                {user.authProvider !== "cloudflare" ? (
                  <button
                    type="button"
                    aria-label="Sign out"
                    title="Sign out"
                    onClick={() => void logout()}
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-inset text-fg-soft hover:bg-subtle/70 hover:text-fg"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {user.role === "admin" && onOpenAdmin ? (
                <button
                  type="button"
                  data-you-admin="true"
                  onClick={onOpenAdmin}
                  className="flex min-h-9 w-full items-center justify-between rounded-lg border border-accent/40 bg-highlight/40 px-3 text-xs font-semibold text-accent hover:bg-highlight/70"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Shield className="size-3.5" aria-hidden="true" />
                    <span>Admin Console (AI, Users & Activity)</span>
                    {pendingUserCount > 0 ? (
                      <span
                        data-admin-pending-count="true"
                        className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent-solid px-1.5 py-0.5 text-[10px] leading-none font-semibold text-on-accent"
                      >
                        {pendingUserCount}
                      </span>
                    ) : null}
                  </span>
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}

              {user.authProvider !== "cloudflare" ? (
                <button
                  type="button"
                  data-you-account-security="true"
                  onClick={() => onOpenAuth("login")}
                  className="flex min-h-9 w-full items-center justify-between rounded-lg border border-border bg-inset/60 px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="size-3.5 text-accent" aria-hidden="true" />
                    <span>Account security &amp; password</span>
                    {activeSessionCount > 1 ? (
                      <span className="inline-flex items-center rounded-full border border-border bg-surface px-1.5 py-0.5 text-[10px] leading-none font-semibold text-fg-muted">
                        {activeSessionCount} devices
                      </span>
                    ) : null}
                  </span>
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-inset text-fg-soft">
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
                  <p className="text-xs text-fg-muted">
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
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-you-signin="true"
                    onClick={() => onOpenAuth("login")}
                    className="min-h-9 rounded-lg border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70"
                  >
                    Sign in
                  </button>
                  {config.hasUsers === false || config.allowRegistration ? (
                    <button
                      type="button"
                      data-you-register="true"
                      onClick={() => onOpenAuth("register")}
                      className="min-h-9 rounded-lg bg-accent-solid px-3 text-xs font-semibold text-on-accent"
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
                  className="min-h-9 rounded-lg border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70"
                >
                  Retry
                </button>
              ) : null}
            </div>
          )}

          {isNative ? (
            <div className="mt-2.5 border-t border-border/70 pt-2">
              <button
                type="button"
                onClick={() => setServerEditorOpen((prev) => !prev)}
                className="flex w-full items-center justify-between text-xs font-medium text-fg-muted hover:text-fg"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Server className="size-3.5" aria-hidden="true" />
                  {serverUrl ? `Server: ${serverUrl}` : "Connect self-hosted Unraid server (optional)"}
                </span>
                <Cloud className="size-3.5" aria-hidden="true" />
              </button>
              {serverEditorOpen ? (
                <form
                  className="mt-2 flex gap-1.5"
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
                    placeholder="https://bible.yourdomain.com"
                    aria-label="Self-hosted server URL"
                    className="min-w-0 flex-1 rounded-md border border-border bg-inset px-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                  />
                  <button
                    type="submit"
                    className="rounded-md bg-fg px-2.5 py-1.5 text-xs font-semibold text-fg-inverse"
                  >
                    Save
                  </button>
                </form>
              ) : null}
            </div>
          ) : null}
        </div>

        {showIosTip ? (
          <div className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-accent/30 bg-highlight/50 px-3 py-2.5 text-xs text-fg">
            <Share className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            <p className="min-w-0 flex-1 leading-relaxed">
              <strong className="font-semibold">Install on iPhone / iPad:</strong> Tap Safari’s{" "}
              <span className="font-semibold">Share</span> button, then{" "}
              <span className="font-semibold">Add to Home Screen</span> for full-screen reading and
              long-term storage.
            </p>
            <button
              type="button"
              aria-label="Dismiss iOS install tip"
              onClick={dismissIosTip}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-fg-muted hover:text-fg"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      {effectiveSubTab === "study" ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <StudyPanelContent
            onNavigateTarget={onNavigateTarget}
            onNavigateReference={onNavigateReference}
            onViewOnTimeline={onViewOnTimeline}
            editorPresentation={editorPresentation}
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 pb-6">
          {hiddenTabs.length > 0 && onOpenTab ? (
            <section data-you-more-views="true">
              <h2 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                More views
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {hiddenTabs.map((hiddenId) => {
                  const meta = CUSTOMIZABLE_META[hiddenId];
                  const Icon = meta.icon;
                  return (
                    <button
                      key={hiddenId}
                      type="button"
                      data-open-hidden-tab={hiddenId}
                      onClick={() => onOpenTab(hiddenId)}
                      className="flex min-h-12 items-center gap-2.5 rounded-xl border border-border bg-inset px-3 py-2 text-left transition-colors hover:bg-subtle/70"
                    >
                      <Icon className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-fg">{meta.label}</span>
                        <span className="block truncate text-[11px] text-fg-muted">
                          {meta.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section data-bottom-nav-customizer="true">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                Bottom Navigation Bar
              </h2>
              {mobileNavTabs.length === 2 ? (
                <button
                  type="button"
                  onClick={swapMiddleOrder}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                >
                  <ArrowLeftRight className="size-3" aria-hidden="true" />
                  Swap order
                </button>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-fg-muted">
              Map, Bible, and You stay pinned. Pick 1 or 2 tabs for the middle slots.
            </p>

            <div className="mt-2.5 rounded-xl border border-border bg-canvas/60 px-3 py-2">
              <p className="mb-1.5 text-[10px] font-semibold tracking-wide text-fg-muted uppercase">
                Active bar ({activeBottomPreview.length} tabs)
              </p>
              <div className="flex items-center justify-between gap-1 text-center">
                {activeBottomPreview.map((t) => (
                  <span
                    key={t}
                    className={`flex-1 truncate rounded-md px-1.5 py-1 text-[11px] font-semibold ${
                      t === "map" || t === "bible" || t === "you"
                        ? "bg-inset text-fg-muted"
                        : "bg-highlight text-accent"
                    }`}
                  >
                    {ALL_TAB_LABELS[t]}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {CUSTOMIZABLE_MOBILE_TABS.map((tabId) => {
                const meta = CUSTOMIZABLE_META[tabId];
                const Icon = meta.icon;
                const active = mobileNavTabs.includes(tabId);
                return (
                  <button
                    key={tabId}
                    type="button"
                    data-nav-toggle={tabId}
                    aria-pressed={active}
                    onClick={() => toggleMiddleTab(tabId)}
                    className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-colors ${
                      active
                        ? "border-accent bg-fg text-fg-inverse"
                        : "border-border bg-inset text-fg hover:bg-subtle/70"
                    }`}
                  >
                    <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {MOBILE_NAV_PRESETS.map((preset) => {
                const active = sameMobileNavTabs(mobileNavTabs, preset.tabs);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-nav-preset={preset.id}
                    onClick={() => setMobileNavTabs([...preset.tabs])}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border-accent bg-highlight text-accent"
                        : "border-border bg-surface text-fg-muted hover:text-fg"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">Theme</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((item) => {
                const active = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleThemeSelect(item.id)}
                    className={`min-h-11 rounded-lg border px-2 text-sm font-medium transition-colors ${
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
            <h2 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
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
                    className={`min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors ${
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
            <h2 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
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
                    className={`min-h-11 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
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
            <h2 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
              Quran translation
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {quranCatalog.map((item) => {
                const active = quranTranslation === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setQuranTranslation(item.id as QuranTranslationId)}
                    className={`min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors ${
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
              className={`mt-2 flex min-h-11 w-full items-center justify-between rounded-lg border px-3 text-sm font-medium transition-colors ${
                quranArabic
                  ? "border-accent bg-fg text-fg-inverse"
                  : "border-border bg-inset text-fg hover:bg-subtle/70"
              }`}
            >
              <span>Arabic Uthmani script</span>
              <span dir="rtl" lang="ar" className="text-base leading-none">
                العربية · {quranArabic ? "On" : "Off"}
              </span>
            </button>
            {onOpenCustomTranslations ? (
              <button
                type="button"
                data-you-custom-translations="true"
                onClick={() => onOpenCustomTranslations()}
                className="mt-3 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border bg-inset px-3 text-sm font-medium text-fg hover:bg-subtle/70"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="size-4 text-accent" aria-hidden="true" />
                  <span>Import / manage custom JSON translations</span>
                </span>
                <ChevronRight className="size-4 text-fg-muted" aria-hidden="true" />
              </button>
            ) : null}
          </section>

          <section data-android-reading-comfort="true">
            <h2 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
              Reading comfort
            </h2>
            <div className="mt-2 rounded-xl border border-border bg-canvas/50 p-3">
              <ReaderTypographyControls />
            </div>
          </section>

          <section>
            <h2 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">About</h2>
            <button
              type="button"
              data-you-about="true"
              onClick={onOpenAbout}
              className="mt-2 flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-border bg-inset px-3.5 py-2.5 text-left transition-colors hover:bg-subtle/70"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <CircleHelp className="size-4 shrink-0 text-accent" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-fg">
                    About Stream of Time
                  </span>
                  <span className="block text-xs text-fg-muted">
                    Purpose, inspiration, and quick guide
                  </span>
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-fg-muted" aria-hidden="true" />
            </button>
          </section>
        </div>
      )}
    </section>
  );
}
