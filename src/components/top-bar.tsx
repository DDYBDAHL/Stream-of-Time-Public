import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookMarked,
  BookOpen,
  Bookmark,
  CircleHelp,
  Clock,
  CloudOff,
  Columns2,
  Compass,
  History,
  Map,
  MapPin,
  Search,
  Shield,
  User,
} from "lucide-react";
import { AdminModal } from "@/components/admin-modal";
import { AskToggleButton } from "@/components/ask-panel";
import { AuthModal } from "@/components/auth-modal";
import { CustomTranslationsModal } from "@/components/custom-translations-modal";
import { StudyDrawer } from "@/components/study-drawer";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { StreamCrest } from "@/components/ui/stream-crest";
import {
  GUIDED_JOURNEYS,
  JOURNEY_CATEGORIES,
  journeysByCategory,
  type JourneyCategory,
} from "@/data/journeys";
import { useAuthStore } from "@/lib/auth-store";
import { countStudyItems } from "@/lib/study-data";
import { useStudyStore } from "@/lib/study-store";
import type { TranslationId } from "@/lib/bible/load";
import type { QuranTranslationId } from "@/lib/quran/load";
import { useScriptureCatalog } from "@/lib/scripture-store";
import type { ScriptureCollection } from "@/lib/scripture-types";
import { searchChart } from "@/lib/search";
import { useStream } from "@/lib/store";
import { useRovingGroup } from "@/lib/use-roving-group";
import type { ChartSurface, ViewMode } from "@/lib/prefs";

function AccountButton() {
  const [open, setOpen] = useState(false);
  const user = useAuthStore((state) => state.user);
  const config = useAuthStore((state) => state.config);
  const syncState = useAuthStore((state) => state.syncState);
  const serverError = useAuthStore((state) => state.serverError);

  if (!config.accountsEnabled && !user && !serverError) return null;

  const isServerError = !user && !config.accountsEnabled && Boolean(serverError);

  return (
    <>
      <button
        type="button"
        data-account-toggle="true"
        aria-expanded={open}
        aria-label={
          user
            ? `Account (${user.displayName})`
            : isServerError
              ? "Account server error"
              : "Sign in or create account"
        }
        title={
          user
            ? `${user.displayName} (@${user.username})`
            : isServerError
              ? (serverError ?? "Account server error")
              : "Sign in to sync study notes"
        }
        onClick={() => setOpen(true)}
        className={`relative inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-md border px-2 text-xs font-medium transition-colors xlarge:px-3 ${
          open
            ? "border-accent bg-highlight text-accent"
            : "border-border bg-surface text-fg hover:bg-inset"
        }`}
      >
        {user ? (
          <>
            <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-solid font-serif text-xs font-semibold text-on-accent uppercase">
              {(user.displayName || user.username).slice(0, 1)}
            </span>
            <span className="hidden max-w-24 truncate xlarge:inline">{user.displayName}</span>
            {syncState === "synced" ? (
              <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
            ) : null}
          </>
        ) : isServerError ? (
          <>
            <CloudOff className="size-4 shrink-0 text-accent" aria-hidden="true" />
            <span className="hidden xlarge:inline">Sync error</span>
          </>
        ) : (
          <>
            <User className="size-4 shrink-0" aria-hidden="true" />
            <span className="hidden xlarge:inline">Sign in</span>
          </>
        )}
      </button>
      {open ? <AuthModal onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AdminButton() {
  const [open, setOpen] = useState(false);
  const user = useAuthStore((state) => state.user);
  const pendingUserCount = useAuthStore((state) => state.pendingUserCount);
  if (user?.role !== "admin") return null;

  return (
    <>
      <button
        type="button"
        data-admin-toggle="true"
        aria-expanded={open}
        aria-label={
          pendingUserCount > 0
            ? `Open Admin Console (${pendingUserCount} pending approvals)`
            : "Open Admin Console"
        }
        title="Admin Console"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-md border px-2 text-xs font-medium transition-colors xlarge:px-3 ${
          open
            ? "border-accent bg-highlight text-accent"
            : "border-border bg-surface text-fg hover:bg-inset"
        }`}
      >
        <Shield className="size-4 shrink-0 text-accent" aria-hidden="true" />
        <span className="hidden xlarge:inline">Admin</span>
        {pendingUserCount > 0 ? (
          <span
            data-admin-pending-count="true"
            className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent-solid px-2 py-1 text-xs leading-none font-semibold text-on-accent tabular-nums"
          >
            {pendingUserCount}
          </span>
        ) : null}
      </button>
      {open ? (
        <AdminModal
          initialTab={pendingUserCount > 0 ? "users" : "ai"}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

function StudyDrawerButton() {
  const open = useStudyStore((state) => state.studyDrawerOpen);
  const openStudyDrawer = useStudyStore((state) => state.openStudyDrawer);
  const closeStudyDrawer = useStudyStore((state) => state.closeStudyDrawer);
  const studyData = useStudyStore((state) => state.data);
  const itemCount = useMemo(() => countStudyItems(studyData), [studyData]);

  return (
    <>
      <button
        type="button"
        data-study-toggle="true"
        aria-expanded={open}
        aria-label={
          itemCount > 0 ? `Study notes and bookmarks (${itemCount})` : "Study notes and bookmarks"
        }
        title="Study notes and bookmarks"
        onClick={() => openStudyDrawer()}
        className={`relative inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-md border px-2 text-xs font-medium transition-colors xlarge:px-3 ${
          open
            ? "border-accent bg-highlight text-accent"
            : "border-border bg-surface text-fg hover:bg-inset"
        }`}
      >
        <Bookmark className="size-4 shrink-0" aria-hidden="true" />
        <span className="hidden xlarge:inline">Study</span>
        {itemCount > 0 ? (
          <span
            data-study-count="true"
            className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent-solid px-2 py-1 text-xs leading-none font-semibold text-on-accent tabular-nums"
          >
            {itemCount}
          </span>
        ) : null}
      </button>
      {open ? <StudyDrawer onClose={() => closeStudyDrawer()} /> : null}
    </>
  );
}

const ERAS: { label: string; year: number; zoom?: number }[] = [
  { label: "Creation", year: -4004 },
  { label: "Flood", year: -2348 },
  { label: "Abraham", year: -1996 },
  { label: "Exodus", year: -1491 },
  { label: "Judges", year: -1250, zoom: 2.4 },
  { label: "Monarchy", year: -1055 },
  { label: "Divided kingdom", year: -860, zoom: 3.2 },
  { label: "Exile", year: -588, zoom: 3.2 },
  { label: "Greece", year: -490 },
  { label: "Gospels", year: -5 },
  { label: "Early church", year: 33 },
  { label: "Crusades", year: 1095 },
  { label: "Reformation", year: 1517 },
  { label: "Awakening", year: 1741 },
  { label: "1800s", year: 1800 },
];

const SURFACES: {
  id: ChartSurface;
  label: string;
  shortLabel: string;
  icon: typeof Map;
}[] = [
  { id: "timeline", label: "Timeline view", shortLabel: "Timeline", icon: Clock },
  { id: "atlas", label: "Historical map", shortLabel: "Map", icon: Map },
];

const MODES: {
  id: ViewMode;
  label: string;
  shortLabel: string;
  atlasLabel?: string;
  atlasShortLabel?: string;
  quranLabel?: string;
  quranShortLabel?: string;
  icon: typeof Map;
}[] = [
  {
    id: "map",
    label: "Timeline only",
    shortLabel: "Timeline",
    atlasLabel: "Map only",
    atlasShortLabel: "Map",
    icon: Map,
  },
  { id: "split", label: "Split", shortLabel: "Split", icon: Columns2 },
  {
    id: "bible",
    label: "Bible only",
    shortLabel: "Bible",
    quranLabel: "Text only",
    quranShortLabel: "Text",
    icon: BookOpen,
  },
];

export function TopBar() {
  const search = useStream((state) => state.search);
  const searchOpen = useStream((state) => state.searchOpen);
  const setSearch = useStream((state) => state.setSearch);
  const setSearchOpen = useStream((state) => state.setSearchOpen);
  const translation = useStream((state) => state.translation);
  const setTranslation = useStream((state) => state.setTranslation);
  const quranOpen = useStream((state) => state.quranOpen);
  const quranTranslation = useStream((state) => state.quranTranslation);
  const setQuranTranslation = useStream((state) => state.setQuranTranslation);
  const openQuranPassage = useStream((state) => state.openQuranPassage);
  const mode = useStream((state) => state.mode);
  const setMode = useStream((state) => state.setMode);
  const chartSurface = useStream((state) => state.chartSurface);
  const setChartSurface = useStream((state) => state.setChartSurface);
  const openPlaceOnAtlas = useStream((state) => state.openPlaceOnAtlas);
  const selectRecord = useStream((state) => state.selectRecord);
  const openPassage = useStream((state) => state.openPassage);
  const jumpToYear = useStream((state) => state.jumpToYear);
  const recentSpots = useStream((state) => state.recentSpots);
  const jumpToRecentSpot = useStream((state) => state.jumpToRecentSpot);
  const clearRecentSpots = useStream((state) => state.clearRecentSpots);
  const welcomeOpen = useStream((state) => state.welcomeOpen);
  const openWelcome = useStream((state) => state.openWelcome);
  const startJourney = useStream((state) => state.startJourney);
  const activeJourneyId = useStream((state) => state.activeJourneyId);
  const bibleCatalog = useScriptureCatalog((state) => state.bibles);
  const quranCatalog = useScriptureCatalog((state) => state.quran);
  const user = useAuthStore((state) => state.user);
  const [active, setActive] = useState(0);
  const [searchFocused, setSearchFocused] = useState(false);
  const [journeysOpen, setJourneysOpen] = useState(false);
  const [journeyCategory, setJourneyCategory] = useState<JourneyCategory | "all">("all");
  const [customModalCollection, setCustomModalCollection] =
    useState<ScriptureCollection | null>(null);
  const [adminScriptureOpen, setAdminScriptureOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchWrapperRef = useRef<HTMLDivElement>(null);
  const journeysWrapperRef = useRef<HTMLDivElement>(null);
  const journeysToggleRef = useRef<HTMLButtonElement>(null);
  const hits = useMemo(() => searchChart(search), [search]);

  const surfaceIds = useMemo(() => SURFACES.map((item) => item.id), []);
  const { getItemProps: getSurfaceProps } = useRovingGroup(
    surfaceIds,
    chartSurface,
    setChartSurface,
  );
  const modeIds = useMemo(() => MODES.map((item) => item.id), []);
  const { getItemProps: getModeProps } = useRovingGroup(modeIds, mode, setMode);

  const journeyCategoryIds = useMemo<readonly (JourneyCategory | "all")[]>(
    () => ["all", ...JOURNEY_CATEGORIES.map((c) => c.id)],
    [],
  );
  const { getItemProps: getJourneyTabProps } = useRovingGroup(
    journeyCategoryIds,
    journeyCategory,
    setJourneyCategory,
  );

  useEffect(() => {
    const onFocusSearch = () => inputRef.current?.focus();
    window.addEventListener("stream-focus-search", onFocusSearch);
    return () => window.removeEventListener("stream-focus-search", onFocusSearch);
  }, []);

  useEffect(() => {
    if (!searchFocused && !searchOpen && !journeysOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(event.target as Node)) {
        setSearchFocused(false);
        setSearchOpen(false);
      }
      if (journeysWrapperRef.current && !journeysWrapperRef.current.contains(event.target as Node)) {
        setJourneysOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && journeysOpen) {
        event.preventDefault();
        event.stopPropagation();
        setJourneysOpen(false);
        journeysToggleRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [searchFocused, searchOpen, journeysOpen, setSearchOpen]);

  useEffect(() => {
    setActive(0);
  }, [search]);

  function choose(index: number) {
    const hit = hits[index];
    if (!hit) return;
    if (hit.kind === "passage" && hit.bookIndex != null && hit.chapter != null) {
      openPassage(hit.bookIndex, hit.chapter, hit.verse ?? null, { pan: true });
    } else if (hit.kind === "quran-passage" && hit.surah != null) {
      openQuranPassage(hit.surah, hit.ayahStart ?? null, hit.ayahEnd ?? null);
    } else if (hit.kind === "year" && hit.year != null) {
      jumpToYear(hit.year, undefined, hit.title);
    } else if (hit.kind === "place" && hit.placeId) {
      openPlaceOnAtlas(hit.placeId);
    } else if (hit.recordId) {
      selectRecord(hit.recordId);
    }
    setSearchOpen(false);
    setSearchFocused(false);
  }

  return (
    <header className="z-40 border-b border-border bg-chrome">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        {/* Brand (never shrinks or overlaps Search) */}
        <div className="flex shrink-0 items-center gap-2">
          <StreamCrest className="size-8 shrink-0 rounded-lg border border-border" />
          <div className="min-w-0">
            <h1 className="font-serif text-lg leading-none font-semibold whitespace-nowrap text-fg">
              Stream of Time
            </h1>
            <p className="mt-1 hidden text-xs leading-none whitespace-nowrap text-fg-muted xlarge:block">
              Ussher / Hebrew-text tradition
            </p>
          </div>
        </div>

        {/* Search (flex-1 grows cleanly without collapsing Brand) */}
        <div ref={searchWrapperRef} className="relative min-w-40 flex-1">
          <label className="sr-only" htmlFor="chart-search">
            Search names, nations, dates, and events
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
            aria-hidden="true"
          />
          <input
            id="chart-search"
            ref={inputRef}
            value={search}
            role="combobox"
            aria-expanded={
              (searchOpen && hits.length > 0) ||
              (searchFocused && search.trim().length < 2 && recentSpots.length > 0)
            }
            aria-controls="chart-search-list"
            aria-autocomplete="list"
            placeholder="Search names, dates, passages"
            className="min-h-10 w-full rounded-md border border-border bg-surface py-2 pr-3 pl-9 text-sm text-fg placeholder:text-fg-muted"
            onChange={(event) => setSearch(event.target.value)}
            onFocus={() => {
              setSearchFocused(true);
              if (search.trim().length >= 2) setSearchOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((value) => Math.min(value + 1, Math.max(hits.length - 1, 0)));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((value) => Math.max(value - 1, 0));
              } else if (event.key === "Enter") {
                event.preventDefault();
                choose(active);
              } else if (event.key === "Escape") {
                setSearchOpen(false);
                setSearchFocused(false);
              }
            }}
          />
          {searchOpen && hits.length > 0 ? (
            <ul
              id="chart-search-list"
              role="listbox"
              className="absolute top-full right-0 left-0 z-50 mt-1 max-h-80 overflow-y-auto rounded-md border border-border bg-surface shadow-[var(--shadow-popover)]"
            >
              {hits.map((hit, index) => (
                <li key={hit.id} role="option" aria-selected={index === active}>
                  <button
                    type="button"
                    className={`block min-h-11 w-full px-3 py-2 text-left text-fg ${
                      index === active ? "bg-highlight" : "hover:bg-inset"
                    }`}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(index)}
                  >
                    <span className="block text-sm font-semibold">{hit.title}</span>
                    <span className="block text-xs text-fg-muted">{hit.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : searchOpen && search.trim().length >= 2 ? (
            <p className="absolute top-full right-0 left-0 z-50 mt-1 rounded-md border border-border bg-surface px-3 py-3 text-sm text-fg-muted shadow-[var(--shadow-popover)]">
              Nothing on the chart matches that.
            </p>
          ) : searchFocused && recentSpots.length > 0 ? (
            <div
              data-recent-spots="true"
              className="absolute top-full right-0 left-0 z-50 mt-1 rounded-md border border-border bg-surface p-3 text-fg shadow-[var(--shadow-popover)]"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-fg-muted uppercase">
                  <History className="size-4" aria-hidden="true" />
                  Recent spots
                </span>
                <button
                  type="button"
                  onClick={() => clearRecentSpots()}
                  className="min-h-9 rounded-md px-2 text-xs font-medium text-fg-muted hover:bg-inset hover:text-fg"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSpots.map((spot) => (
                  <button
                    key={spot.id}
                    type="button"
                    data-recent-spot-chip={spot.kind}
                    onClick={() => {
                      jumpToRecentSpot(spot);
                      setSearchFocused(false);
                      setSearchOpen(false);
                    }}
                    className="inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-inset px-3 py-1 text-xs text-fg hover:bg-subtle/70"
                  >
                    {spot.kind === "bible" ? (
                      <BookOpen className="size-3 shrink-0 text-accent" aria-hidden="true" />
                    ) : spot.kind === "quran" ? (
                      <BookMarked className="size-3 shrink-0 text-accent" aria-hidden="true" />
                    ) : (
                      <MapPin className="size-3 shrink-0 text-accent" aria-hidden="true" />
                    )}
                    <span className="font-medium">{spot.label}</span>
                    {spot.sublabel ? (
                      <span className="text-xs text-fg-muted">· {spot.sublabel}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Group 2: Translations, Eras, Journeys */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="translation">
            Translation
          </label>
          <select
            id="translation"
            value={translation}
            onChange={(event) => {
              if (event.target.value === "__MANAGE__") {
                setCustomModalCollection("bibles");
                return;
              }
              setTranslation(event.target.value as TranslationId);
            }}
            className="min-h-10 max-w-24 rounded-md border border-border bg-surface px-2 text-xs font-medium text-fg"
          >
            {bibleCatalog.map((item) => (
              <option key={item.id} value={item.id}>
                {item.source === "local" ? `${item.label} (Local)` : item.label}
              </option>
            ))}
            <option value="__MANAGE__">+ Add / manage JSON…</option>
          </select>

          <label className="sr-only" htmlFor="quran-translation">
            Quran translation
          </label>
          <select
            id="quran-translation"
            value={quranOpen ? quranTranslation : "OFF"}
            onChange={(event) => {
              if (event.target.value === "__MANAGE__") {
                setCustomModalCollection("quran");
                return;
              }
              setQuranTranslation(event.target.value as QuranTranslationId | "OFF");
            }}
            className="min-h-10 max-w-28 rounded-md border border-border bg-surface px-2 text-xs font-medium text-fg xlarge:max-w-32"
          >
            <option value="OFF">Quran: Off</option>
            {quranCatalog.map((item) => (
              <option key={item.id} value={item.id}>
                Quran: {item.source === "local" ? `${item.shortLabel} (Local)` : item.shortLabel}
              </option>
            ))}
            <option value="__MANAGE__">+ Add / manage JSON…</option>
          </select>

          <label className="sr-only" htmlFor="era-jump">
            Jump to an era
          </label>
          <select
            id="era-jump"
            value=""
            onChange={(event) => {
              if (!event.target.value) return;
              const era = ERAS.find((item) => String(item.year) === event.target.value);
              if (!era) return;
              jumpToYear(era.year, era.zoom, era.label);
            }}
            className="min-h-10 max-w-28 rounded-md border border-border bg-surface px-2 text-xs font-medium text-fg xlarge:max-w-32"
          >
            <option value="">Jump to era</option>
            {ERAS.map((era) => (
              <option key={era.label} value={era.year}>
                {era.label}
              </option>
            ))}
          </select>

          <div ref={journeysWrapperRef} className="relative">
            <button
              ref={journeysToggleRef}
              type="button"
              data-journeys-toggle="true"
              aria-expanded={journeysOpen}
              aria-haspopup="menu"
              aria-label="Guided journeys"
              title="Start a guided Bible study or history journey"
              onClick={() => setJourneysOpen((open) => !open)}
              className={`inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-md border px-2 text-xs font-medium transition-colors xlarge:px-3 ${
                journeysOpen || activeJourneyId
                  ? "border-accent bg-highlight text-accent"
                  : "border-border bg-surface text-fg hover:bg-inset"
              }`}
            >
              <Compass className="size-4 shrink-0" aria-hidden="true" />
              <span className="hidden xlarge:inline">Journeys</span>
            </button>
            {journeysOpen ? (
              <div
                role="menu"
                aria-label="Guided journeys"
                data-journeys-menu="true"
                className="absolute right-0 z-50 mt-2 flex max-h-[72dvh] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-border bg-surface p-3 text-fg shadow-[var(--shadow-popover)]"
              >
                <p className="px-2 py-1 text-xs font-semibold tracking-wider text-fg-muted uppercase">
                  Guided Journeys &amp; Bible Studies
                </p>
                <div
                  className="mt-2 flex flex-wrap gap-2 pb-2"
                  role="tablist"
                  aria-label="Journey categories"
                >
                  <button
                    type="button"
                    role="tab"
                    {...getJourneyTabProps("all", 0)}
                    aria-selected={journeyCategory === "all"}
                    onClick={() => setJourneyCategory("all")}
                    className={`min-h-9 rounded-full px-3 text-xs font-medium transition-colors ${
                      journeyCategory === "all"
                        ? "bg-fg text-fg-inverse"
                        : "bg-inset text-fg-soft hover:text-fg"
                    }`}
                  >
                    All ({GUIDED_JOURNEYS.length})
                  </button>
                  {JOURNEY_CATEGORIES.map((category, idx) => {
                    const activeCat = journeyCategory === category.id;
                    const count = journeysByCategory(category.id).length;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        role="tab"
                        {...getJourneyTabProps(category.id, idx + 1)}
                        aria-selected={activeCat}
                        onClick={() => setJourneyCategory(category.id)}
                        className={`min-h-9 rounded-full px-3 text-xs font-medium transition-colors ${
                          activeCat
                            ? "bg-fg text-fg-inverse"
                            : "bg-inset text-fg-soft hover:text-fg"
                        }`}
                      >
                        {category.shortLabel} ({count})
                      </button>
                    );
                  })}
                </div>
                <div className="mt-1 max-h-[60dvh] space-y-1 overflow-y-auto overscroll-contain pr-1">
                  {journeysByCategory(journeyCategory).map((journey) => (
                    <button
                      key={journey.id}
                      type="button"
                      role="menuitem"
                      data-journey-option={journey.id}
                      onClick={() => {
                        setJourneysOpen(false);
                        startJourney(journey.id);
                      }}
                      className={`block min-h-11 w-full rounded-lg px-3 py-2 text-left transition-colors ${
                        activeJourneyId === journey.id ? "bg-highlight" : "hover:bg-inset"
                      }`}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="font-serif text-sm font-semibold text-fg">
                          {journey.title}
                        </span>
                        <span className="shrink-0 text-xs font-medium text-fg-muted tabular-nums">
                          {journey.steps.length} steps · {journey.duration}
                        </span>
                      </span>
                      <span className="mt-1 block text-xs leading-4 text-fg-soft">
                        {journey.subtitle}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Group 3: Tools, Preferences, Account, Layout */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <AskToggleButton />
          <StudyDrawerButton />
          <ThemeSwitcher />
          <AccountButton />
          <AdminButton />
          <button
            type="button"
            data-about-toggle="true"
            aria-expanded={welcomeOpen}
            aria-label="About Stream of Time"
            title="About Stream of Time"
            onClick={() => openWelcome()}
            className={`inline-flex size-10 shrink-0 items-center justify-center rounded-md border transition-colors ${
              welcomeOpen
                ? "border-accent bg-highlight text-accent"
                : "border-border bg-surface text-fg-soft hover:bg-inset hover:text-fg"
            }`}
          >
            <CircleHelp className="size-4 shrink-0" aria-hidden="true" />
          </button>
          <div
            role="radiogroup"
            aria-label="Chart view"
            data-chart-surface-toggle="true"
            className="flex items-center rounded-md border border-border bg-surface p-1"
          >
            {SURFACES.map((item, idx) => {
              const Icon = item.icon;
              const checked = chartSurface === item.id;
              return (
                <button
                  key={item.id}
                  {...getSurfaceProps(item.id, idx)}
                  type="button"
                  role="radio"
                  data-surface-option={item.id}
                  aria-checked={checked}
                  aria-label={item.label}
                  title={item.label}
                  className={`inline-flex min-h-8 min-w-8 items-center justify-center gap-1 rounded px-2 text-xs font-medium transition-colors ${
                    checked ? "bg-accent-solid text-on-accent" : "text-fg hover:bg-inset"
                  }`}
                  onClick={() => setChartSurface(item.id)}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="hidden large:inline">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
          <div
            role="radiogroup"
            aria-label="Layout"
            className="flex items-center rounded-md border border-border bg-surface p-1"
          >
            {MODES.map((item, idx) => {
              const Icon = item.icon;
              const checked = mode === item.id;
              const text =
                chartSurface === "atlas" && item.atlasLabel
                  ? item.atlasLabel
                  : quranOpen && item.quranLabel
                    ? item.quranLabel
                    : item.label;
              const shortText =
                chartSurface === "atlas" && item.atlasShortLabel
                  ? item.atlasShortLabel
                  : quranOpen && item.quranShortLabel
                    ? item.quranShortLabel
                    : item.shortLabel;
              return (
                <button
                  key={item.id}
                  {...getModeProps(item.id, idx)}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  aria-label={text}
                  title={text}
                  className={`inline-flex min-h-8 min-w-8 items-center justify-center gap-1 rounded px-2 text-xs font-medium transition-colors ${
                    checked ? "bg-fg text-fg-inverse" : "text-fg hover:bg-inset"
                  }`}
                  onClick={() => setMode(item.id)}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="hidden xlarge:inline">{shortText}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {customModalCollection ? (
        <CustomTranslationsModal
          initialCollection={customModalCollection}
          onClose={() => setCustomModalCollection(null)}
          onOpenAdminScripture={
            user?.role === "admin"
              ? () => {
                  setCustomModalCollection(null);
                  setAdminScriptureOpen(true);
                }
              : undefined
          }
        />
      ) : null}
      {adminScriptureOpen && user?.role === "admin" ? (
        <AdminModal initialTab="scripture" onClose={() => setAdminScriptureOpen(false)} />
      ) : null}
    </header>
  );
}
