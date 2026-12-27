import { useState } from "react";
import { Bookmark, ChevronRight, Columns2, Compass } from "lucide-react";
import { ModalShell } from "@/components/ui/modal-shell";
import { StreamCrest } from "@/components/ui/stream-crest";
import {
  GUIDED_JOURNEYS,
  JOURNEY_CATEGORIES,
  journeysByCategory,
  type JourneyCategory,
} from "@/data/journeys";
import { useStream } from "@/lib/store";
import { useRovingGroup } from "@/lib/use-roving-group";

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

const WELCOME_CATEGORY_IDS: readonly (JourneyCategory | "all")[] = [
  "all",
  ...JOURNEY_CATEGORIES.map((c) => c.id),
];

export function WelcomeModal() {
  const welcomeFirstVisit = useStream((state) => state.welcomeFirstVisit);
  const welcomeDontShow = useStream((state) => state.welcomeDontShow);
  const setWelcomeDontShow = useStream((state) => state.setWelcomeDontShow);
  const closeWelcome = useStream((state) => state.closeWelcome);
  const startJourney = useStream((state) => state.startJourney);
  const [journeyCategory, setJourneyCategory] = useState<JourneyCategory | "all">("all");
  const categoryTabs = useRovingGroup(WELCOME_CATEGORY_IDS, journeyCategory, setJourneyCategory);

  return (
    <ModalShell
      onClose={closeWelcome}
      size="lg"
      titleId="welcome-modal-title"
      title={
        <span className="flex items-center gap-3">
          <StreamCrest className="size-9 shrink-0 rounded-lg border border-border" />
          <span>Welcome to Stream of Time</span>
        </span>
      }
      subtitle="Where Scripture Meets World History"
      subtitleId="welcome-modal-subtitle"
      closeLabel="Close welcome dialog"
      dataAttributes={{ "data-welcome-modal": "true" }}
      bodyClassName="space-y-4"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-fg-soft select-none hover:text-fg">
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
            className="min-h-11 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-95"
          >
            {welcomeFirstVisit ? "Start Exploring" : "Close"}
          </button>
        </div>
      }
    >
      <section
        aria-labelledby="welcome-inspiration-heading"
        className="rounded-xl border border-border bg-inset/50 p-4"
      >
        <h3
          id="welcome-inspiration-heading"
          className="text-xs font-semibold tracking-wider text-accent uppercase"
        >
          Inspiration
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-fg-soft">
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
          className="text-xs font-semibold tracking-wider text-fg-muted uppercase"
        >
          What You Can Do
        </h3>
        <div className="mt-2 grid grid-cols-1 gap-3 medium:grid-cols-3">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="flex items-start gap-3 rounded-xl border border-border bg-inset/70 p-3 medium:flex-col medium:gap-2"
              >
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-serif text-sm font-semibold text-fg">{item.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-fg-soft">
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
          className="text-xs font-semibold tracking-wider text-accent uppercase"
        >
          Guided Journeys &amp; Bible Studies
        </h3>
        <div
          className="mt-2 flex flex-wrap gap-2"
          role="tablist"
          aria-label="Journey categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={journeyCategory === "all"}
            onClick={() => setJourneyCategory("all")}
            {...categoryTabs.getItemProps("all", 0)}
            className={`min-h-11 rounded-full px-3 text-xs font-medium transition-colors desk:min-h-9 ${
              journeyCategory === "all"
                ? "bg-fg text-fg-inverse"
                : "bg-inset text-fg-soft hover:text-fg"
            }`}
          >
            All ({GUIDED_JOURNEYS.length})
          </button>
          {JOURNEY_CATEGORIES.map((category, idx) => {
            const active = journeyCategory === category.id;
            const count = journeysByCategory(category.id).length;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setJourneyCategory(category.id)}
                {...categoryTabs.getItemProps(category.id, idx + 1)}
                className={`min-h-11 rounded-full px-3 text-xs font-medium transition-colors desk:min-h-9 ${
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
        <div className="mt-3 grid grid-cols-1 gap-2 medium:grid-cols-2">
          {journeysByCategory(journeyCategory).map((journey) => (
            <button
              key={journey.id}
              type="button"
              data-welcome-journey={journey.id}
              onClick={() => {
                closeWelcome();
                startJourney(journey.id);
              }}
              className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-3 text-left transition-colors hover:border-accent hover:bg-highlight/60"
            >
              <div className="min-w-0">
                <p className="truncate font-serif text-sm font-semibold text-fg">
                  {journey.title}
                </p>
                <p className="mt-1 truncate text-xs text-fg-soft">{journey.subtitle}</p>
                <p className="mt-1 text-xs font-medium text-fg-muted tabular-nums">
                  {journey.steps.length} steps · {journey.duration}
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-accent" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>
    </ModalShell>
  );
}
