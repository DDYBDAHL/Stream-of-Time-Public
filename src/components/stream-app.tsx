import { useEffect } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { AskPanel } from "@/components/ask-panel";
import { AuthGate } from "@/components/auth-gate";
import { BibleReader } from "@/components/bible-reader";
import { GeoAtlas } from "@/components/geo-atlas";
import { MobileShell } from "@/components/mobile-shell";
import { TimelineMap } from "@/components/timeline-map";
import { TopBar } from "@/components/top-bar";
import { WelcomeModal } from "@/components/welcome-modal";
import { useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import { parseDeepLink } from "@/lib/deep-link";
import { useScriptureCatalog } from "@/lib/scripture-store";
import { useStream } from "@/lib/store";
import { useStudyStore } from "@/lib/study-store";

export function StreamApp() {
  const mode = useStream((state) => state.mode);
  const chartSurface = useStream((state) => state.chartSurface);
  const split = useStream((state) => state.split);
  const setSplit = useStream((state) => state.setSplit);
  const narrow = useStream((state) => state.narrow);
  const quranOpen = useStream((state) => state.quranOpen);
  const welcomeOpen = useStream((state) => state.welcomeOpen);
  const hydrate = useStream((state) => state.hydrate);
  const initWelcome = useStream((state) => state.initWelcome);

  const user = useAuthStore((state) => state.user);
  const config = useAuthStore((state) => state.config);
  const checked = useAuthStore((state) => state.checked);
  const serverError = useAuthStore((state) => state.serverError);
  const authBlocked =
    (config.accountsEnabled && config.requireLogin && !user) ||
    (Boolean(serverError) && !user);

  useEffect(() => {
    hydrate();
    const deepLink =
      typeof window !== "undefined" ? parseDeepLink(window.location.search) : null;
    if (deepLink) {
      useStream.getState().applyDeepLink(deepLink);
    }
    initWelcome({ suppressAutoOpen: Boolean(deepLink) });
    useAskWindow.getState().hydrate();
    useStudyStore.getState().hydrate();
    void useScriptureCatalog.getState().hydrateLocal();
    void useAuthStore.getState().checkSession();
  }, [hydrate, initWelcome]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 839px)");
    const apply = () => useStream.getState().setNarrow(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const auth = useAuthStore.getState();
      const blocked =
        !auth.checked ||
        (auth.config.accountsEnabled && auth.config.requireLogin && !auth.user) ||
        (Boolean(auth.serverError) && !auth.user);
      if (blocked) return;

      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (event.key === "/" && !typing) {
        event.preventDefault();
        window.dispatchEvent(new Event("stream-focus-search"));
        return;
      }
      if (event.key === "Escape") {
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
        const store = useStream.getState();
        if (store.welcomeOpen) return;
        if (useStudyStore.getState().activeDraft) return;
        if (store.pickingCompare) {
          store.cancelPickingCompare();
        } else if (store.pinnedYear != null) {
          store.setPinnedYear(null);
        } else {
          store.closeDetail();
          store.setSearchOpen(false);
        }
        return;
      }
      if (typing || event.defaultPrevented) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        useStream.getState().stepChapter(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        useStream.getState().stepChapter(-1);
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        useStream.getState().requestZoom(1.25);
      } else if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        useStream.getState().requestZoom(0.8);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!checked) {
    return <AuthGate loading />;
  }

  if (authBlocked) {
    return <AuthGate />;
  }

  if (narrow) {
    return <MobileShell />;
  }

  const showMap = mode !== "bible";
  const showBible = mode !== "map";
  const chartPane = chartSurface === "atlas" ? <GeoAtlas /> : <TimelineMap />;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-fg">
      <a
        href="#bible-reader"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:border focus:border-border focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-fg focus:shadow-[var(--shadow-popover)]"
      >
        {quranOpen ? "Skip to reader" : "Skip to Bible"}
      </a>
      <TopBar />
      <div className="relative flex min-h-0 flex-1 flex-row overflow-hidden">
        <div className="order-2 min-h-0 min-w-0 flex-1">
          {mode === "split" ? (
            <Group
              orientation="horizontal"
              className="h-full"
              defaultLayout={{ map: split, bible: 100 - split }}
              onLayoutChanged={(layout, meta) => {
                if (!meta.isUserInteraction) return;
                if (typeof layout.map === "number") setSplit(layout.map);
              }}
            >
              <Panel id="map" defaultSize={`${split}%`} minSize="28%" maxSize="72%" style={{ overflow: "hidden" }}>
                {chartPane}
              </Panel>
              <Separator className="split-handle" />
              <Panel id="bible" minSize="28%" style={{ overflow: "hidden" }}>
                <BibleReader />
              </Panel>
            </Group>
          ) : (
            <div className="h-full min-h-0">
              {showMap ? chartPane : null}
              {showBible ? <BibleReader /> : null}
            </div>
          )}
        </div>
        <AskPanel />
      </div>
      {welcomeOpen ? <WelcomeModal /> : null}
    </div>
  );
}
