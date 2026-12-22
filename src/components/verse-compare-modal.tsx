import { useEffect, useMemo, useState } from "react";
import { Columns2, Check, X } from "lucide-react";
import { BOOKS } from "@/data/books";
import { buildPassageComparison, buildVerseComparison } from "@/lib/bible/compare";
import { loadAllBibles, type BibleText, type TranslationId } from "@/lib/bible/load";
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
  const bibleCatalog = useScriptureCatalog((state) => state.bibles);
  const catalogVersion = useScriptureCatalog((state) => state.catalogVersion);

  const [bibles, setBibles] = useState<Partial<Record<TranslationId, BibleText>> | null>(null);
  const [highlightDiff, setHighlightDiff] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadAllBibles(bibleCatalog.map((item) => item.id)).then((loaded) => {
      if (!cancelled) setBibles(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [bibleCatalog, catalogVersion]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 desk:items-center desk:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Compare translations for ${rangeLabel}`}
        data-verse-compare-modal="true"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:max-w-2xl desk:rounded-xl"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-chrome/70 px-4 py-3">
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-accent uppercase">
              {isRange
                ? `Compare ${bibleCatalog.length} translations · ${targetVerses.length} verses`
                : `Compare ${bibleCatalog.length} translations`}
            </p>
            <h2 className="font-serif text-xl leading-tight text-fg">{rangeLabel}</h2>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-fg hover:bg-inset">
              <input
                type="checkbox"
                checked={highlightDiff}
                onChange={(event) => setHighlightDiff(event.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Highlight differences</span>
            </label>
            <button
              type="button"
              aria-label="Close comparison"
              onClick={onClose}
              className="inline-flex size-9 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {!bibles ? (
            <p className="text-sm text-fg-muted">Loading {loadingLabels}…</p>
          ) : (
            entriesToRender.map((entry) => (
              <article
                key={entry.id}
                data-verse-compare-entry={entry.id}
                className={`rounded-lg border p-3 ${
                  entry.isPrimary
                    ? "border-accent/60 bg-highlight/35"
                    : "border-border bg-inset/50"
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-sans text-xs font-bold tracking-wide text-fg uppercase">
                      {entry.label}
                    </span>
                    {entry.isPrimary ? (
                      <span className="rounded-full bg-accent-solid px-2 py-0.5 text-[10px] font-semibold text-on-accent">
                        Active
                      </span>
                    ) : null}
                  </div>
                  {!entry.isPrimary ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setTranslation(entry.id);
                          onClose();
                        }}
                        className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-medium text-fg hover:bg-inset"
                      >
                        <Check className="size-3" aria-hidden="true" />
                        Use
                      </button>
                      {!hideParallelOption ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCompareBibleTranslation(entry.id);
                            onClose();
                          }}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-medium text-accent hover:bg-inset"
                        >
                          <Columns2 className="size-3" aria-hidden="true" />
                          Side-by-side
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {"verses" in entry ? (
                  <div className="space-y-1.5">
                    {entry.verses.map((item) =>
                      item.text == null ? (
                        <p key={item.verse} className="font-serif text-sm text-fg-muted italic">
                          <sup className="mr-1 font-sans text-xs not-italic text-accent">
                            {item.verse}
                          </sup>
                          This verse is omitted in the {entry.label}.
                        </p>
                      ) : (
                        <p key={item.verse} className="font-serif text-base leading-relaxed text-fg">
                          <sup className="mr-1 font-sans text-xs font-semibold text-accent">
                            {item.verse}
                          </sup>
                          {highlightDiff && !entry.isPrimary
                            ? item.tokens.map((token, idx) =>
                                token.changed ? (
                                  <mark
                                    key={idx}
                                    className="rounded-xs bg-highlight px-0.5 text-fg underline decoration-accent/60 decoration-1 underline-offset-2"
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
                  <p className="font-serif text-base leading-relaxed text-fg">
                    {highlightDiff && !entry.isPrimary
                      ? entry.tokens.map((token, idx) =>
                          token.changed ? (
                            <mark
                              key={idx}
                              className="rounded-xs bg-highlight px-0.5 text-fg underline decoration-accent/60 decoration-1 underline-offset-2"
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

                <p className="mt-1.5 text-[11px] text-fg-muted">{entry.note}</p>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
