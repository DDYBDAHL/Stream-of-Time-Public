export interface VerseSelectionState {
  active: boolean;
  anchor: number | null;
  verses: number[];
  rangeEstablished: boolean;
}

export function createEmptyVerseSelection(): VerseSelectionState {
  return {
    active: false,
    anchor: null,
    verses: [],
    rangeEstablished: false,
  };
}

export function contiguousRange(a: number, b: number): number[] {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1) return [];
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  const out: number[] = [];
  for (let v = start; v <= end; v++) {
    out.push(v);
  }
  return out;
}

export function startRangeSelection(verse: number): VerseSelectionState {
  if (!Number.isInteger(verse) || verse < 1) {
    return createEmptyVerseSelection();
  }
  return {
    active: true,
    anchor: verse,
    verses: [verse],
    rangeEstablished: false,
  };
}

export function toggleRangeMode(
  state: VerseSelectionState,
  fallbackVerse: number | null,
): VerseSelectionState {
  if (state.active) {
    const keep = state.anchor ?? state.verses[0] ?? fallbackVerse ?? null;
    return {
      active: false,
      anchor: keep,
      verses: keep != null ? [keep] : [],
      rangeEstablished: false,
    };
  }
  const start = state.verses[0] ?? state.anchor ?? fallbackVerse ?? null;
  if (start == null) return state;
  return startRangeSelection(start);
}

export function applyVerseTap(
  state: VerseSelectionState,
  verse: number,
  opts?: {
    shiftKey?: boolean;
    toggleKey?: boolean;
    fallbackAnchor?: number | null;
  },
): VerseSelectionState {
  if (!Number.isInteger(verse) || verse < 1) return state;

  if (opts?.shiftKey) {
    const anchor = state.anchor ?? opts.fallbackAnchor ?? null;
    if (anchor != null) {
      const range = contiguousRange(anchor, verse);
      return {
        active: range.length > 1 || state.active,
        anchor,
        verses: range,
        rangeEstablished: range.length > 1,
      };
    }
    return startRangeSelection(verse);
  }

  if (opts?.toggleKey) {
    const base =
      state.verses.length > 0
        ? state.verses
        : opts.fallbackAnchor != null
          ? [opts.fallbackAnchor]
          : [];
    const exists = base.includes(verse);
    const next = exists
      ? base.filter((v) => v !== verse)
      : [...base, verse].sort((a, b) => a - b);
    if (next.length === 0) {
      return createEmptyVerseSelection();
    }
    const anchor =
      state.anchor != null && next.includes(state.anchor)
        ? state.anchor
        : opts.fallbackAnchor != null && next.includes(opts.fallbackAnchor)
          ? opts.fallbackAnchor
          : next[0];
    return {
      active: next.length > 1,
      anchor,
      verses: next,
      rangeEstablished: next.length > 1,
    };
  }

  if (!state.active) {
    return {
      active: false,
      anchor: verse,
      verses: [verse],
      rangeEstablished: false,
    };
  }

  if (!state.rangeEstablished) {
    const anchor = state.anchor ?? opts?.fallbackAnchor ?? null;
    if (anchor == null) {
      return startRangeSelection(verse);
    }
    if (verse === anchor && state.verses.length === 1) {
      return {
        active: false,
        anchor: verse,
        verses: [verse],
        rangeEstablished: false,
      };
    }
    const range = contiguousRange(anchor, verse);
    return {
      active: true,
      anchor,
      verses: range,
      rangeEstablished: range.length > 1,
    };
  }

  if (state.verses.includes(verse)) {
    const next = state.verses.filter((v) => v !== verse);
    if (next.length === 0) {
      return createEmptyVerseSelection();
    }
    if (next.length === 1) {
      return {
        active: true,
        anchor: next[0],
        verses: next,
        rangeEstablished: false,
      };
    }
    const anchor = state.anchor != null && next.includes(state.anchor) ? state.anchor : next[0];
    return {
      active: true,
      anchor,
      verses: next,
      rangeEstablished: true,
    };
  }

  const next = [...state.verses, verse].sort((a, b) => a - b);
  return {
    active: true,
    anchor: state.anchor ?? next[0],
    verses: next,
    rangeEstablished: true,
  };
}

function normalizeVerses(verses: number[]): number[] {
  return [...new Set(verses.filter((v) => Number.isInteger(v) && v >= 1))].sort((a, b) => a - b);
}

export function formatVerseSegments(verses: number[]): string {
  const sorted = normalizeVerses(verses);
  if (sorted.length === 0) return "";
  const parts: string[] = [];
  let runStart = sorted[0];
  let runEnd = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    if (current === runEnd + 1) {
      runEnd = current;
    } else {
      parts.push(runStart === runEnd ? String(runStart) : `${runStart}\u2013${runEnd}`);
      runStart = current;
      runEnd = current;
    }
  }
  parts.push(runStart === runEnd ? String(runStart) : `${runStart}\u2013${runEnd}`);
  return parts.join(", ");
}

export function formatBibleRangeLabel(
  bookName: string,
  chapter: number,
  verses: number[],
): string {
  const segments = formatVerseSegments(verses);
  return segments ? `${bookName} ${chapter}:${segments}` : `${bookName} ${chapter}`;
}

export function formatQuranRangeLabel(surah: number, ayahs: number[]): string {
  const segments = formatVerseSegments(ayahs);
  return segments ? `Surah ${surah}:${segments}` : `Surah ${surah}`;
}

export function formatBiblePassageCopy({
  bookName,
  chapter,
  verses,
  verseTexts,
  translation,
}: {
  bookName: string;
  chapter: number;
  verses: number[];
  verseTexts: (string | null)[];
  translation: string;
}): string {
  const byVerse = new Map<number, string | null>();
  for (let i = 0; i < verses.length; i++) {
    const v = verses[i];
    if (Number.isInteger(v) && v >= 1 && !byVerse.has(v)) {
      byVerse.set(v, verseTexts[i] ?? null);
    }
  }
  const sortedVerses = [...byVerse.keys()].sort((a, b) => a - b);
  if (sortedVerses.length === 0) return "";

  if (sortedVerses.length === 1) {
    const v = sortedVerses[0];
    const text = byVerse.get(v) ?? `[Verse omitted in ${translation}]`;
    return `${text}\n\u2014 ${bookName} ${chapter}:${v} (${translation})`;
  }

  const lines = sortedVerses.map((v) => {
    const text = byVerse.get(v) ?? `[Verse omitted in ${translation}]`;
    return `${v} ${text}`;
  });
  const label = formatBibleRangeLabel(bookName, chapter, sortedVerses);
  return `${lines.join("\n")}\n\u2014 ${label} (${translation})`;
}

export function formatQuranPassageCopy({
  surah,
  surahName,
  ayahs,
  ayahTexts,
  arabicTexts,
  translationLabel,
}: {
  surah: number;
  surahName: string;
  ayahs: number[];
  ayahTexts: string[];
  arabicTexts?: string[] | null;
  translationLabel: string;
}): string {
  const byAyah = new Map<number, { text: string; arabic?: string }>();
  for (let i = 0; i < ayahs.length; i++) {
    const a = ayahs[i];
    if (Number.isInteger(a) && a >= 1 && !byAyah.has(a)) {
      byAyah.set(a, {
        text: ayahTexts[i] ?? "",
        arabic: arabicTexts?.[i],
      });
    }
  }
  const sortedAyahs = [...byAyah.keys()].sort((a, b) => a - b);
  if (sortedAyahs.length === 0) return "";

  if (sortedAyahs.length === 1) {
    const a = sortedAyahs[0];
    const entry = byAyah.get(a)!;
    const body = entry.arabic ? `${entry.arabic}\n${entry.text}` : entry.text;
    return `${body}\n\u2014 Surah ${surah}:${a} (${surahName} \u00b7 ${translationLabel})`;
  }

  const lines = sortedAyahs.map((a) => {
    const entry = byAyah.get(a)!;
    return entry.arabic ? `${entry.arabic}\n${a} ${entry.text}` : `${a} ${entry.text}`;
  });
  const label = formatQuranRangeLabel(surah, sortedAyahs);
  return `${lines.join("\n")}\n\u2014 ${label} (${surahName} \u00b7 ${translationLabel})`;
}

export function formatRangeNoteText(rangeLabel: string, rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return "";
  const prefix = `[${rangeLabel}]`;
  if (trimmed.startsWith(prefix)) return trimmed;
  return `${prefix}\n${trimmed}`;
}

export interface ViewportScrollParams {
  elementTop: number;
  elementBottom: number;
  containerTop: number;
  containerBottom: number;
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
  topInset?: number;
  bottomInset?: number;
  margin?: number;
}

export function computeVerseScrollTop({
  elementTop,
  elementBottom,
  containerTop,
  containerBottom,
  scrollTop,
  clientHeight,
  scrollHeight,
  topInset = 0,
  bottomInset = 0,
  margin = 16,
}: ViewportScrollParams): number | null {
  const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
  if (maxScrollTop <= 0) return null;

  let visibleTop = containerTop + topInset;
  let visibleBottom = containerBottom - bottomInset;
  if (visibleBottom <= visibleTop + 8) {
    visibleTop = containerTop;
    visibleBottom = containerBottom;
  }

  const visibleHeight = visibleBottom - visibleTop;
  const elementHeight = Math.max(0, elementBottom - elementTop);

  if (elementTop >= visibleTop && elementBottom <= visibleBottom) {
    return null;
  }
  if (elementTop <= visibleTop && elementBottom >= visibleBottom) {
    return null;
  }

  const effectiveMargin = Math.min(margin, Math.max(0, (visibleHeight - elementHeight) / 2));

  let delta: number;
  if (elementHeight >= visibleHeight || elementTop < visibleTop) {
    delta = elementTop - (visibleTop + effectiveMargin);
  } else {
    delta = elementBottom - (visibleBottom - effectiveMargin);
  }

  const target = Math.min(maxScrollTop, Math.max(0, scrollTop + delta));
  return Math.abs(target - scrollTop) > 1 ? Math.round(target) : null;
}

export function scrollVerseIntoViewIfNeeded(
  scroller: HTMLElement | null,
  node: HTMLElement | null,
  opts?: { topInset?: number; bottomInset?: number; margin?: number; instant?: boolean },
): boolean {
  if (!scroller || !node) return false;
  const containerRect = scroller.getBoundingClientRect();
  const nodeRect = node.getBoundingClientRect();
  const nextTop = computeVerseScrollTop({
    elementTop: nodeRect.top,
    elementBottom: nodeRect.bottom,
    containerTop: containerRect.top,
    containerBottom: containerRect.bottom,
    scrollTop: scroller.scrollTop,
    clientHeight: scroller.clientHeight,
    scrollHeight: scroller.scrollHeight,
    topInset: opts?.topInset,
    bottomInset: opts?.bottomInset,
    margin: opts?.margin,
  });
  if (nextTop == null) return false;

  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  scroller.scrollTo({
    top: nextTop,
    behavior: opts?.instant || reducedMotion ? "auto" : "smooth",
  });
  return true;
}
