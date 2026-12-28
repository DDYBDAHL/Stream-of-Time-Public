import { useMemo, useState } from "react";
import { BookMarked, BookOpen, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { PARALLEL_BEAT_STORIES, type ParallelBeat } from "@/data/quran";
import { formatQuranBadge, parseQuranRef } from "@/lib/quran/refs";
import { formatRefLabel, parseRef } from "@/lib/refs";
import { useStream } from "@/lib/store";

function formatBeatDualRefs(beat: ParallelBeat): string {
  const bLabel = formatRefLabel(beat.bibleRef);
  const qBadge = formatQuranBadge(beat.quranRef);
  return `${bLabel} ↔ ${qBadge ? qBadge.citation : beat.quranRef}`;
}

function beatMatchesCurrentPosition(
  beat: ParallelBeat,
  bookIndex: number,
  chapter: number,
  surah: number,
  ayah: number | null,
): boolean {
  const parsedBible = parseRef(beat.bibleRef);
  const parsedQuran = parseQuranRef(beat.quranRef);
  if (!parsedBible || !parsedQuran) return false;
  if (parsedBible.bookIndex !== bookIndex || parsedBible.chapter !== chapter) return false;
  if (parsedQuran.surah !== surah) return false;
  if (ayah == null || parsedQuran.ayahStart == null) return true;
  const end = parsedQuran.ayahEnd ?? parsedQuran.ayahStart;
  return ayah >= parsedQuran.ayahStart && ayah <= end;
}

export interface DetailParallelBeatsProps {
  beats: ParallelBeat[];
  onOpenBeat: (beat: ParallelBeat, preferredPane?: "bible" | "quran") => void;
  dualButtons?: boolean;
}

export function DetailParallelBeats({
  beats,
  onOpenBeat,
  dualButtons = false,
}: DetailParallelBeatsProps) {
  const bookIndex = useStream((state) => state.bookIndex);
  const chapter = useStream((state) => state.chapter);
  const surah = useStream((state) => state.surah);
  const ayah = useStream((state) => state.ayah);
  const [manualIndex, setManualIndex] = useState(0);
  const [userPicked, setUserPicked] = useState(false);

  if (beats.length === 0) return null;

  const syncedIndex = beats.findIndex((beat) =>
    beatMatchesCurrentPosition(beat, bookIndex, chapter, surah, ayah),
  );
  const activeIndex =
    dualButtons && userPicked
      ? Math.min(manualIndex, beats.length - 1)
      : syncedIndex >= 0
        ? syncedIndex
        : Math.min(manualIndex, beats.length - 1);
  const activeBeat = beats[activeIndex] ?? beats[0];

  const stepTo = (idx: number) => {
    const bounded = Math.min(Math.max(idx, 0), beats.length - 1);
    setManualIndex(bounded);
    if (dualButtons) {
      setUserPicked(true);
      return;
    }
    onOpenBeat(beats[bounded]);
  };

  return (
    <section
      data-detail-parallel-beats="true"
      className="rounded-md border border-border bg-inset/50 p-3"
      aria-label="Parallel Story Beats"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex min-w-0 items-center gap-2 font-serif text-base text-fg medium:text-lg">
          <Sparkles className="size-4 shrink-0 text-accent" aria-hidden="true" />
          <span className="truncate">Parallel Beats</span>
        </h3>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            data-detail-beat-prev="true"
            aria-label="Previous parallel story beat"
            disabled={activeIndex <= 0}
            onClick={() => stepTo(activeIndex - 1)}
            className="inline-flex size-11 items-center justify-center rounded border border-border bg-surface text-fg hover:bg-inset active:bg-inset disabled:opacity-40 desk:size-9"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="min-w-9 text-center text-xs font-semibold text-fg-muted tabular-nums">
            {activeIndex + 1}/{beats.length}
          </span>
          <button
            type="button"
            data-detail-beat-next="true"
            aria-label="Next parallel story beat"
            disabled={activeIndex >= beats.length - 1}
            onClick={() => stepTo(activeIndex + 1)}
            className="inline-flex size-11 items-center justify-center rounded border border-border bg-surface text-fg hover:bg-inset active:bg-inset disabled:opacity-40 desk:size-9"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <ul className="mt-2 space-y-2">
        {beats.map((beat, idx) => {
          const active = idx === activeIndex;
          return (
            <li key={`${beat.bibleRef}-${beat.quranRef}`}>
              <button
                type="button"
                data-detail-beat-item={idx}
                aria-current={active ? "step" : undefined}
                onClick={() => stepTo(idx)}
                className={`flex min-h-11 w-full flex-col gap-1 rounded-md border px-3 py-2 text-left text-xs transition-colors active:bg-inset desk:min-h-9 ${
                  active
                    ? "border-accent bg-highlight text-fg"
                    : "border-border bg-surface text-fg-soft hover:bg-inset hover:text-fg"
                }`}
              >
                <span className="font-medium text-fg">
                  {idx + 1}. {beat.label}
                </span>
                <span className="font-mono text-xs font-semibold text-accent">
                  {formatBeatDualRefs(beat)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div
        aria-live="polite"
        className="mt-3 rounded-md border border-border/80 bg-surface px-3 py-2 text-xs leading-relaxed text-fg-soft"
      >
        <p>{activeBeat.note}</p>
        {dualButtons ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenBeat(activeBeat, "bible")}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded border border-border bg-inset px-2 py-1 text-xs font-semibold text-accent hover:bg-subtle/70 active:bg-subtle desk:min-h-9"
            >
              <BookOpen className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Open Bible</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenBeat(activeBeat, "quran")}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded border border-border bg-inset px-2 py-1 text-xs font-semibold text-accent hover:bg-subtle/70 active:bg-subtle desk:min-h-9"
            >
              <BookMarked className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Open Quran</span>
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function SplitParallelBeatsBar() {
  const bookIndex = useStream((state) => state.bookIndex);
  const chapter = useStream((state) => state.chapter);
  const surah = useStream((state) => state.surah);
  const ayah = useStream((state) => state.ayah);
  const selectedId = useStream((state) => state.selectedId);
  const kinFocusId = useStream((state) => state.kinFocusId);
  const openParallelBeat = useStream((state) => state.openParallelBeat);

  const [pickedStoryId, setPickedStoryId] = useState<string | null>(null);
  const [noteExpanded, setNoteExpanded] = useState(false);

  const positionMatch = useMemo(() => {
    for (const story of PARALLEL_BEAT_STORIES) {
      const idx = story.beats.findIndex((beat) =>
        beatMatchesCurrentPosition(beat, bookIndex, chapter, surah, ayah),
      );
      if (idx >= 0) return { storyId: story.id, beatIndex: idx };
    }
    return null;
  }, [bookIndex, chapter, surah, ayah]);

  const activeSubjectId = kinFocusId ?? selectedId;
  const subjectStory = activeSubjectId
    ? PARALLEL_BEAT_STORIES.find((story) => story.id === activeSubjectId)
    : undefined;

  const activeStoryId =
    positionMatch?.storyId ??
    (pickedStoryId && PARALLEL_BEAT_STORIES.some((s) => s.id === pickedStoryId)
      ? pickedStoryId
      : undefined) ??
    subjectStory?.id ??
    PARALLEL_BEAT_STORIES[0].id;

  const story =
    PARALLEL_BEAT_STORIES.find((item) => item.id === activeStoryId) ?? PARALLEL_BEAT_STORIES[0];
  const activeBeatIndex = positionMatch?.storyId === story.id ? positionMatch.beatIndex : 0;
  const activeBeat = story.beats[activeBeatIndex] ?? story.beats[0];
  const isBeatActive = positionMatch?.storyId === story.id;

  const jumpToBeat = (nextStoryId: string, beatIdx: number) => {
    const targetStory = PARALLEL_BEAT_STORIES.find((s) => s.id === nextStoryId);
    if (!targetStory) return;
    const bounded = Math.min(Math.max(beatIdx, 0), targetStory.beats.length - 1);
    setPickedStoryId(targetStory.id);
    openParallelBeat(targetStory.beats[bounded], {
      openSplit: true,
      recordId: targetStory.id,
    });
  };

  return (
    <div
      data-split-beats-bar="true"
      className="z-20 shrink-0 border-b border-border bg-chrome/80 px-3 py-2 text-fg"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-accent uppercase">
          <Sparkles className="size-4" aria-hidden="true" />
          <span className="hidden @[34rem]:inline">Beats</span>
        </span>
        <label className="sr-only" htmlFor="split-beats-story">
          Parallel story narrative
        </label>
        <select
          id="split-beats-story"
          data-split-beats-story="true"
          value={story.id}
          onChange={(event) => jumpToBeat(event.target.value, 0)}
          className="min-h-11 min-w-0 max-w-full rounded-md border border-border bg-surface px-2 text-base font-semibold text-fg desk:min-h-9 desk:text-xs"
        >
          {PARALLEL_BEAT_STORIES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title} ({item.quranicName.replace(/\s*\([^)]*\)/g, "")})
            </option>
          ))}
        </select>

        <div className="flex min-w-0 flex-1 items-center gap-1">
          <button
            type="button"
            data-split-beats-prev="true"
            aria-label="Previous parallel scene"
            disabled={isBeatActive && activeBeatIndex <= 0}
            onClick={() => jumpToBeat(story.id, isBeatActive ? activeBeatIndex - 1 : 0)}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-fg hover:bg-inset active:bg-inset disabled:opacity-40 desk:size-9"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <label className="sr-only" htmlFor="split-beats-scene">
            Parallel story scene
          </label>
          <select
            id="split-beats-scene"
            data-split-beats-scene="true"
            value={activeBeatIndex}
            onChange={(event) => jumpToBeat(story.id, Number(event.target.value))}
            className="min-h-11 min-w-0 max-w-full flex-1 rounded-md border border-border bg-surface px-2 text-base text-fg desk:min-h-9 desk:text-xs"
          >
            {story.beats.map((beat, idx) => (
              <option key={`${beat.bibleRef}-${beat.quranRef}`} value={idx}>
                {idx + 1}/{story.beats.length} · {beat.label} ({formatBeatDualRefs(beat)})
              </option>
            ))}
          </select>
          <button
            type="button"
            data-split-beats-next="true"
            aria-label="Next parallel scene"
            disabled={isBeatActive && activeBeatIndex >= story.beats.length - 1}
            onClick={() =>
              jumpToBeat(story.id, isBeatActive ? activeBeatIndex + 1 : 0)
            }
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-fg hover:bg-inset active:bg-inset disabled:opacity-40 desk:size-9"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <button
        type="button"
        aria-expanded={noteExpanded}
        onClick={() => setNoteExpanded((prev) => !prev)}
        className="mt-1 block w-full rounded text-left text-xs text-fg-soft hover:text-fg active:bg-inset/60"
      >
        <span className={noteExpanded ? "block leading-relaxed" : "line-clamp-1"} title={activeBeat.note}>
          {activeBeat.note}
        </span>
      </button>
    </div>
  );
}
