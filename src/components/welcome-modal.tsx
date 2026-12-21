import { useEffect, useState } from "react";
import { Bookmark, ChevronRight, Columns2, Compass, X } from "lucide-react";
import {
  GUIDED_JOURNEYS,
  JOURNEY_CATEGORIES,
  journeysByCategory,
  type JourneyCategory,
} from "@/data/journeys";
import { useStream } from "@/lib/store";

const CAPABILITIES = [
  {
    title: "Follow the Timeline",
    description:
      "Browse eras to see biblical history alongside surrounding events, world context, and ancient epics.",
    icon: Compass,
  },
  {
    title: "Read & Compare",
    description:
      "Move between BSB, WEB, ASV, and KJV translations, Quranic parallels, and side-by-side views.",
    icon: Columns2,
  },
  {
    title: "Study & Save Notes",
    description:
      "Use personal accounts, offline lookups, shareable links, and note import/export.",
    icon: Bookmark,
  },
] as const;

export function WelcomeModal() {
  const welcomeFirstVisit = useStream((state) => state.welcomeFirstVisit);
  const welcomeDontShow = useStream((state) => state.welcomeDontShow);
  const setWelcomeDontShow = useStream((state) => state.setWelcomeDontShow);
  const closeWelcome = useStream((state) => state.closeWelcome);
  const startJourney = useStream((state) => state.startJourney);
  const [journeyCategory, setJourneyCategory] = useState<JourneyCategory | "all">("all");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeWelcome();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeWelcome]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 sm:items-center sm:p-4"
      role="presentation"
      onClick={closeWelcome}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-modal-title"
        aria-describedby="welcome-modal-subtitle"
        data-welcome-modal="true"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] sm:max-w-2xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 justify-center bg-chrome/70 pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-border-strong" />
        </div>

        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-chrome/70 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <svg
              viewBox="0 0 32 32"
              className="size-9 shrink-0 rounded-lg border border-border"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="7" fill="var(--bg-inset)" />
              <rect x="3" y="20" width="26" height="2.4" rx="0.4" fill="var(--text-primary)" />
              <rect x="6" y="12" width="2" height="8" fill="var(--accent)" />
              <rect x="12" y="9" width="2" height="11" fill="var(--band-patriarchs-accent)" />
              <rect x="18" y="13" width="2" height="7" fill="var(--band-israel-accent)" />
              <rect x="24" y="11" width="2" height="9" fill="var(--band-egypt-accent)" />
            </svg>
            <div className="min-w-0">
              <h2
                id="welcome-modal-title"
                className="font-serif text-xl leading-tight text-fg sm:text-2xl"
              >
                Welcome to Stream of Time
              </h2>
              <p
                id="welcome-modal-subtitle"
                className="mt-0.5 text-xs font-medium text-accent sm:text-sm"
              >
                Where Scripture Meets World History
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close welcome dialog"
            onClick={closeWelcome}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-fg-soft transition-colors hover:bg-inset hover:text-fg"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">
          <section
            aria-labelledby="welcome-inspiration-heading"
            className="rounded-xl border border-border bg-inset/50 p-3.5 sm:p-4"
          >
            <h3
              id="welcome-inspiration-heading"
              className="text-[11px] font-semibold tracking-wider text-accent uppercase"
            >
              Inspiration
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-soft">
              Stream of Time grew out of a simple personal curiosity while reading the Bible. I
              wanted a visual timeline right beside the text so I could see what else was happening
              in the world at the same time—which empires were rising, who overlapped, and where
              each passage fits in history.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-fg-soft">
              That same curiosity led to exploring how shared stories, figures, and teachings
              compare with traditions like the Quran, alongside classic epics and folklore. What
              started as a personal study aid became a quiet, offline-ready place to read, connect
              the dots, and keep your own notes.
            </p>
          </section>

          <section aria-labelledby="welcome-capabilities-heading">
            <h3
              id="welcome-capabilities-heading"
              className="text-[11px] font-semibold tracking-wider text-fg-muted uppercase"
            >
              What You Can Do
            </h3>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {CAPABILITIES.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="flex items-start gap-3 rounded-xl border border-border bg-inset/70 p-3 sm:flex-col sm:gap-2"
                  >
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="font-serif text-sm font-semibold text-fg">{item.title}</h4>
                      <p className="mt-0.5 text-xs leading-relaxed text-fg-soft">
                        {item.description}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="welcome-journeys-heading">
            <h3
              id="welcome-journeys-heading"
              className="text-[11px] font-semibold tracking-wider text-accent uppercase"
            >
              Guided Journeys &amp; Bible Studies
            </h3>
            <div
              className="mt-2 flex flex-wrap gap-1.5"
              role="tablist"
              aria-label="Journey categories"
            >
              <button
                type="button"
                role="tab"
                aria-selected={journeyCategory === "all"}
                onClick={() => setJourneyCategory("all")}
                className={`min-h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                  journeyCategory === "all"
                    ? "bg-fg text-fg-inverse"
                    : "bg-inset text-fg-soft hover:text-fg"
                }`}
              >
                All ({GUIDED_JOURNEYS.length})
              </button>
              {JOURNEY_CATEGORIES.map((category) => {
                const active = journeyCategory === category.id;
                const count = journeysByCategory(category.id).length;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setJourneyCategory(category.id)}
                    className={`min-h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                      active
                        ? "bg-fg text-fg-inverse"
                        : "bg-inset text-fg-soft hover:text-fg"
                    }`}
                  >
                    {category.shortLabel} ({count})
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {journeysByCategory(journeyCategory).map((journey) => (
                <button
                  key={journey.id}
                  type="button"
                  data-welcome-journey={journey.id}
                  onClick={() => {
                    closeWelcome();
                    startJourney(journey.id);
                  }}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:border-accent hover:bg-highlight/60"
                >
                  <div className="min-w-0">
                    <p className="truncate font-serif text-sm font-semibold text-fg">
                      {journey.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-fg-soft">{journey.subtitle}</p>
                    <p className="mt-0.5 text-[10px] font-medium text-fg-muted tabular-nums">
                      {journey.steps.length} steps · {journey.duration}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-accent" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border bg-chrome/70 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-3.5">
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-fg-soft select-none hover:text-fg">
            <input
              type="checkbox"
              data-welcome-dont-show="true"
              checked={welcomeDontShow}
              onChange={(event) => setWelcomeDontShow(event.target.checked)}
              className="size-4 rounded border-border accent-[var(--accent)]"
            />
            <span>Don’t show again on startup</span>
          </label>
          <button
            type="button"
            data-welcome-close="true"
            onClick={closeWelcome}
            className="min-h-10 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-95"
          >
            {welcomeFirstVisit ? "Start Exploring" : "Close"}
          </button>
        </footer>
      </div>
    </div>
  );
}
