import { useEffect } from "react";
import { BookOpen, Compass, Feather, Globe, Scale, X } from "lucide-react";
import { useStream } from "@/lib/store";

const SECTIONS = [
  {
    icon: BookOpen,
    title: "Hebrew / Ussher Spine (4004–975 BC)",
    body: "Patriarch lifespans and early milestones follow the Masoretic Hebrew numbers in Genesis 5 & 11 and 1 Kings 6:1—matching the classic 19th-century synchronological wall-chart tradition. Where the Septuagint counts longer intervals or texts disagree (like Terah’s age), the record notes say so explicitly.",
  },
  {
    icon: Scale,
    title: "The Disputed Decades (975–931 BC)",
    body: "Solomon’s death stays anchored at 975 BC so the Ussher spine does not shift, while the divided kingdoms of Israel and Judah begin at 931 BC (Assyrian-aligned dates). That is the only way Elijah fits inside Ahab’s reign and Sennacherib’s 701 BC siege lands in Hezekiah’s fourteenth year.",
  },
  {
    icon: Globe,
    title: "World History & Archaeology",
    body: "Cuneiform (~3200 BC), the Giza pyramids (~2600–2500 BC), Stonehenge, and the Merneptah Stele (1207 BC) stay at standard archaeological dates. When two clocks collide—for example, pyramids appearing before a 2348 BC flood—both remain visible on the chart instead of quietly moving one to hide the tension.",
  },
  {
    icon: Feather,
    title: "Myths, Epics & Folklore",
    body: "Literary epics, wisdom traditions, and folk stories (Gilgamesh, Homer, King Arthur, Beowulf, Norse Eddas, Brothers Grimm) carry dashed italic styling and a “Myth & folklore” badge. Each entry distinguishes the traditional setting of the tale from the age of surviving manuscripts or print editions.",
  },
] as const;

export function ChronologyGuideModal({ onClose }: { onClose: () => void }) {
  const selectRecord = useStream((state) => state.selectRecord);
  const setCompareId = useStream((state) => state.setCompareId);
  const fitComparison = useStream((state) => state.fitComparison);
  const setMode = useStream((state) => state.setMode);
  const mode = useStream((state) => state.mode);
  const setShowWorldHistory = useStream((state) => state.setShowWorldHistory);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const jumpToRecord = (id: string, compareId?: string) => {
    setShowWorldHistory(true);
    if (mode === "bible") setMode("split");
    selectRecord(id, { keepPassage: true, pan: !compareId });
    if (compareId) {
      setCompareId(compareId);
      fitComparison();
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 sm:items-center sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chronology-guide-title"
        data-chronology-guide="true"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] sm:max-w-2xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 justify-center bg-chrome/70 pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-border-strong" />
        </div>

        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-chrome/70 px-4 py-3.5 sm:px-5">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-accent uppercase">
              Chronology Guide
            </p>
            <h2 id="chronology-guide-title" className="font-serif text-xl leading-tight text-fg sm:text-2xl">
              Why These Dates?
            </h2>
            <p className="mt-0.5 text-xs text-fg-soft sm:text-sm">
              How Stream of Time keeps biblical counts, archaeology, and folklore honest side by side.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close chronology guide"
            onClick={onClose}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-fg-soft transition-colors hover:bg-inset hover:text-fg"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {SECTIONS.map((section) => {
              const Icon = section.icon;
              return (
                <article
                  key={section.title}
                  className="rounded-xl border border-border bg-inset/60 p-3.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                      <Icon className="size-3.5" aria-hidden="true" />
                    </span>
                    <h3 className="font-serif text-sm font-semibold leading-snug text-fg">
                      {section.title}
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-fg-soft">{section.body}</p>
                </article>
              );
            })}
          </div>

          <section className="rounded-xl border border-border bg-chrome/45 p-3.5">
            <p className="text-[11px] font-semibold tracking-wider text-fg-muted uppercase">
              See It on the Chart
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => jumpToRecord("kingdom-gap")}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:border-accent hover:bg-highlight"
              >
                <Compass className="size-3.5 text-accent" aria-hidden="true" />
                Inspect Disputed Decades
              </button>
              <button
                type="button"
                onClick={() => jumpToRecord("flood", "pyramids")}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:border-accent hover:bg-highlight"
              >
                <Scale className="size-3.5 text-accent" aria-hidden="true" />
                Compare Flood &amp; Giza Pyramids
              </button>
              <button
                type="button"
                onClick={() => jumpToRecord("merneptah")}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:border-accent hover:bg-highlight"
              >
                <Globe className="size-3.5 text-accent" aria-hidden="true" />
                Jump to Merneptah Stele
              </button>
            </div>
          </section>
        </div>

        <footer className="flex shrink-0 items-center justify-end border-t border-border bg-chrome/70 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent hover:opacity-95"
          >
            Got it
          </button>
        </footer>
      </div>
    </div>
  );
}
