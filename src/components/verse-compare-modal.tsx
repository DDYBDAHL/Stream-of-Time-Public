import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Columns2, Copy, RotateCcw } from "lucide-react";
import { ModalShell } from "@/components/ui/modal-shell";
import { BOOKS } from "@/data/books";
import { buildPassageComparison, buildVerseComparison } from "@/lib/bible/compare";
import { loadAllBibles, type BibleText, type TranslationId } from "@/lib/bible/load";
import { readerTypographyClasses } from "@/lib/reader-prefs";
import { formatBibleRangeLabel } from "@/lib/reader-selection";
import { useScriptureCatalog } from "@/lib/scripture-store";
import { useStream } from "@/lib/store";

export interface VerseCompareModalProps {
  bookIndex: number;
  chapter: number;
  verse: number;
  verses?: number[];
  hideParallelOption?: boolean;
  onClose: () => void;
}

export function VerseCompareModal({
  bookIndex,
  chapter,
  verse,
  verses,
  hideParallelOption = false,
  onClose,
}: VerseCompareModalProps) {
  const translation = useStream((state) => state.translation);
  const setTranslation = useStream((state) => state.setTranslation);
  const setCompareBibleTranslation = useStream((state) => state.setCompareBibleTranslation);
  const readerPrefs = useStream((state) => state.readerPrefs);
  const bibleCatalog = useScriptureCatalog((state) => state.bibles);
  const catalogVersion = useScriptureCatalog((state) => state.catalogVersion);

  const [bibles, setBibles] = useState<Partial<Record<TranslationId, BibleText>> | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [highlightDiff, setHighlightDiff] = useState(true);
  const [copyFeedback, setCopyFeedback] = useState<{
    id: string;
    status: "copied" | "error";
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const typo = useMemo(() => readerTypographyClasses(readerPrefs), [readerPrefs]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current != null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setBibles(null);
    loadAllBibles(bibleCatalog.map((item) => item.id))
      .then((loaded) => {
        if (!cancelled) setBibles(loaded);
      })
      .catch(() => {
        if (!cancelled) setLoadError("Could not load all Bible translations right now.");
      });
    return () => {
      cancelled = true;
    };
  }, [bibleCatalog, catalogVersion, retryCount]);

  const targetVerses = useMemo(() => {
    const raw = verses && verses.length > 0 ? verses : [verse];
    const clean = [...new Set(raw.filter((v) => Number.isInteger(v) && v >= 1))].sort(
      (a, b) => a - b,
    );
    return clean.length > 0 ? clean : [verse];
  }, [verses, verse]);

  const isRange = targetVerses.length > 1;
  const book = BOOKS[bookIndex];
  const rangeLabel = useMemo(
    () => formatBibleRangeLabel(book.name, chapter, targetVerses),
    [book.name, chapter, targetVerses],
  );

  const primaryLabel = useMemo(
    () => bibleCatalog.find((item) => item.id === translation)?.label ?? translation.toUpperCase(),
    [bibleCatalog, translation],
  );

  const singleEntries = useMemo(() => {
    if (!bibles || isRange) return [];
    return buildVerseComparison({
      bibles,
      primaryId: translation,
      bookIndex,
      chapter,
      verse: targetVerses[0],
      translations: bibleCatalog,
    });
  }, [bibles, isRange, translation, bookIndex, chapter, targetVerses, bibleCatalog]);

  const passageEntries = useMemo(() => {
    if (!bibles || !isRange) return [];
    return buildPassageComparison({
      bibles,
      primaryId: translation,
      bookIndex,
      chapter,
      verses: targetVerses,
      translations: bibleCatalog,
    });
  }, [bibles, isRange, translation, bookIndex, chapter, targetVerses, bibleCatalog]);

  const entriesToRender = isRange ? passageEntries : singleEntries;
  const loadingLabels = bibleCatalog.map((item) => item.label).join(", ");

  const handleCopyEntry = async (id: string, label: string, bodyText: string) => {
    if (copyTimerRef.current != null) window.clearTimeout(copyTimerRef.current);
    try {
      await navigator.clipboard.writeText(`${rangeLabel} (${label})\n${bodyText}`);
      setCopyFeedback({ id, status: "copied" });
    } catch {
      setCopyFeedback({ id, status: "error" });
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyFeedback((cur) => (cur?.id === id ? null : cur));
      copyTimerRef.current = null;
    }, 1800);
  };

  return (
    <ModalShell
      size="lg"
      title={rangeLabel}
      titleId="verse-compare-modal-title"
      eyebrow={
        isRange
          ? `Compare ${bibleCatalog.length} translations · ${targetVerses.length} verses`
          : `Compare ${bibleCatalog.length} translations`
      }
      closeLabel="Close comparison"
      dataAttributes={{ "data-verse-compare-modal": "true" }}
      headerActions={
        <button
          type="button"
          aria-pressed={highlightDiff}
          onClick={() => setHighlightDiff((prev) => !prev)}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors active:opacity-90 desk:min-h-9 ${
            highlightDiff
              ? "border-accent bg-fg text-fg-inverse"
              : "border-border bg-surface text-fg hover:bg-inset active:bg-inset"
          }`}
        >
          <span>Diffs vs {primaryLabel}</span>
        </button>
      }
      onClose={onClose}
    >
      <div>
        {loadError ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-3 rounded-xl border border-accent/40 bg-highlight/20 p-4"
          >
            <p className="text-sm text-accent">{loadError}</p>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : !bibles ? (
          <div
            role="status"
            aria-busy="true"
            className={isRange ? "space-y-3" : "grid grid-cols-1 gap-3 medium:grid-cols-2"}
          >
            <span className="sr-only">Loading {loadingLabels}…</span>
            {Array.from({ length: Math.min(3, Math.max(2, bibleCatalog.length)) }).map((_, idx) => (
              <div
                key={idx}
                aria-hidden="true"
                className="animate-pulse rounded-xl border border-border bg-inset/40 p-4"
              >
                <div className="mb-3 h-4 w-20 rounded bg-border/70" />
                <div className="space-y-2">
                  <div className="h-4 w-full rounded bg-border/60" />
                  <div className="h-4 w-5/6 rounded bg-border/60" />
                  {isRange ? <div className="h-4 w-2/3 rounded bg-border/60" /> : null}
                </div>
                <div className="mt-3 h-3 w-36 rounded bg-border/50" />
              </div>
            ))}
          </div>
        ) : (
          <div className={isRange ? "space-y-3" : "grid grid-cols-1 gap-3 medium:grid-cols-2"}>
            {entriesToRender.map((entry) => {
              const copyText =
                "verses" in entry
                  ? entry.verses
                      .filter((item) => item.text != null)
                      .map((item) => `${item.verse} ${item.text}`)
                      .join(" ")
                  : (entry.text ?? "");
              const canCopy = copyText.trim().length > 0;
              const feedback = copyFeedback?.id === entry.id ? copyFeedback.status : null;

              return (
                <article
                  key={entry.id}
                  data-verse-compare-entry={entry.id}
                  className={`flex flex-col rounded-xl border p-4 ${
                    entry.isPrimary
                      ? "border-accent/60 bg-highlight/35"
                      : "border-border bg-inset/50"
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-sans text-xs font-bold tracking-wider text-fg uppercase">
                        {entry.label}
                      </h3>
                      {entry.isPrimary ? (
                        <span className="rounded-full bg-accent-solid px-2 py-1 text-xs leading-none font-semibold text-on-accent">
                          Active
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {canCopy ? (
                        <button
                          type="button"
                          aria-label={`Copy ${rangeLabel} (${entry.label})`}
                          onClick={() => void handleCopyEntry(entry.id, entry.label, copyText)}
                          className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg active:bg-inset desk:min-h-9"
                        >
                          {feedback === "copied" ? (
                            <Check className="size-3 text-accent" aria-hidden="true" />
                          ) : (
                            <Copy className="size-3" aria-hidden="true" />
                          )}
                          <span>
                            {feedback === "copied"
                              ? "Copied"
                              : feedback === "error"
                                ? "Failed"
                                : "Copy"}
                          </span>
                        </button>
                      ) : null}
                      {!entry.isPrimary ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setTranslation(entry.id);
                              onClose();
                            }}
                            className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
                          >
                            <Check className="size-3" aria-hidden="true" />
                            <span>Use</span>
                          </button>
                          {!hideParallelOption ? (
                            <button
                              type="button"
                              onClick={() => {
                                setCompareBibleTranslation(entry.id);
                                onClose();
                              }}
                              className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-accent hover:bg-inset active:bg-inset desk:min-h-9"
                            >
                              <Columns2 className="size-3" aria-hidden="true" />
                              <span>Side-by-side</span>
                            </button>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex-1">
                    {"verses" in entry ? (
                      <div className={typo.listSpacingClass}>
                        {entry.verses.map((item) =>
                          item.text == null ? (
                            <p key={item.verse} className="font-serif text-sm text-fg-muted italic">
                              <sup className="mr-1 font-sans text-xs not-italic text-accent tabular-nums">
                                {item.verse}
                              </sup>
                              This verse is omitted in the {entry.label}.
                            </p>
                          ) : (
                            <p
                              key={item.verse}
                              className={`${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} text-fg`}
                            >
                              <sup className="mr-1 font-sans text-xs font-semibold text-accent tabular-nums">
                                {item.verse}
                              </sup>
                              {highlightDiff && !entry.isPrimary
                                ? item.tokens.map((token, idx) =>
                                    token.changed ? (
                                      <mark
                                        key={idx}
                                        className="rounded-xs bg-accent/15 px-1 text-fg underline decoration-accent/60 decoration-1 underline-offset-2"
                                      >
                                        {token.text}
                                      </mark>
                                    ) : (
                                      <span key={idx}>{token.text}</span>
                                    ),
                                  )
                                : item.text}
                            </p>
                          ),
                        )}
                      </div>
                    ) : entry.text == null ? (
                      <p className="font-serif text-sm text-fg-muted italic">
                        This verse is omitted in the {entry.label}.
                      </p>
                    ) : (
                      <p
                        className={`${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} text-fg`}
                      >
                        {highlightDiff && !entry.isPrimary
                          ? entry.tokens.map((token, idx) =>
                              token.changed ? (
                                <mark
                                  key={idx}
                                  className="rounded-xs bg-accent/15 px-1 text-fg underline decoration-accent/60 decoration-1 underline-offset-2"
                                >
                                  {token.text}
                                </mark>
                              ) : (
                                <span key={idx}>{token.text}</span>
                              ),
                            )
                          : entry.text}
                      </p>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-4 text-fg-muted">{entry.note}</p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
