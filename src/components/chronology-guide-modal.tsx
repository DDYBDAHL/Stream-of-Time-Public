import { BookOpen, Compass, Feather, Globe, Scale } from "lucide-react";
import { ModalShell } from "@/components/ui/modal-shell";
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
    <ModalShell
      onClose={onClose}
      size="lg"
      eyebrow="Chronology Guide"
      title="Why These Dates?"
      titleId="chronology-guide-title"
      subtitle="How Stream of Time keeps biblical counts, archaeology, and folklore honest side by side."
      subtitleId="chronology-guide-subtitle"
      closeLabel="Close chronology guide"
      dataAttributes={{ "data-chronology-guide": "true" }}
      bodyClassName="space-y-4"
      footer={
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent hover:opacity-95 desk:min-h-10"
          >
            Got it
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 medium:grid-cols-2">
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <article
              key={section.title}
              className="rounded-xl border border-border bg-inset/60 p-4"
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                  <Icon className="size-4" aria-hidden="true" />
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

      <section className="rounded-xl border border-border bg-chrome/45 p-4">
        <h3 className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
          See It on the Chart
        </h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => jumpToRecord("kingdom-gap")}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:border-accent hover:bg-highlight desk:min-h-10"
          >
            <Compass className="size-4 text-accent" aria-hidden="true" />
            Inspect Disputed Decades
          </button>
          <button
            type="button"
            onClick={() => jumpToRecord("flood", "pyramids")}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:border-accent hover:bg-highlight desk:min-h-10"
          >
            <Scale className="size-4 text-accent" aria-hidden="true" />
            Compare Flood &amp; Giza Pyramids
          </button>
          <button
            type="button"
            onClick={() => jumpToRecord("merneptah")}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg hover:border-accent hover:bg-highlight desk:min-h-10"
          >
            <Globe className="size-4 text-accent" aria-hidden="true" />
            Jump to Merneptah Stele
          </button>
        </div>
      </section>
    </ModalShell>
  );
}
