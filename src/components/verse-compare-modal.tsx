import { useEffect, useMemo, useState } from "react";
import { Check, Columns2 } from "lucide-react";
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
  const [highlightDiff, setHighlightDiff] = useState(true);

  const typo = useMemo(() => readerTypographyClasses(readerPrefs), [readerPrefs]);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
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
  }, [bibleCatalog, catalogVersion]);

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
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset desk:min-h-9">
          <input
            type="checkbox"
            checked={highlightDiff}
            onChange={(event) => setHighlightDiff(event.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          <span>Highlight differences</span>
        </label>
      }
      onClose={onClose}
    >
      <div className="space-y-3">
        {loadError ? (
          <p role="alert" className="text-sm text-accent">
            {loadError}
          </p>
        ) : !bibles ? (
          <p role="status" className="text-sm text-fg-muted">
            Loading {loadingLabels}…
          </p>
        ) : (
          entriesToRender.map((entry) => (
            <article
              key={entry.id}
              data-verse-compare-entry={entry.id}
              className={`rounded-xl border p-4 ${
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
                {!entry.isPrimary ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTranslation(entry.id);
                        onClose();
                      }}
                      className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset desk:min-h-9"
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
                        className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-accent hover:bg-inset desk:min-h-9"
                      >
                        <Columns2 className="size-3" aria-hidden="true" />
                        <span>Side-by-side</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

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
                                  className="rounded-xs bg-highlight px-1 text-fg underline decoration-accent/60 decoration-1 underline-offset-2"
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
                            className="rounded-xs bg-highlight px-1 text-fg underline decoration-accent/60 decoration-1 underline-offset-2"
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

              <p className="mt-2 text-xs leading-4 text-fg-muted">{entry.note}</p>
            </article>
          ))
        )}
      </div>
    </ModalShell>
  );
}
