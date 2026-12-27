import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { ModalShell } from "@/components/ui/modal-shell";
import { SURAHS } from "@/data/surahs";
import { buildQuranComparison } from "@/lib/quran/compare";
import {
  loadAllQurans,
  loadQuranArabic,
  type QuranArabicText,
  type QuranText,
  type QuranTranslationId,
} from "@/lib/quran/load";
import { readerTypographyClasses } from "@/lib/reader-prefs";
import { formatQuranRangeLabel } from "@/lib/reader-selection";
import { useScriptureCatalog } from "@/lib/scripture-store";
import { useStream } from "@/lib/store";

export interface QuranCompareModalProps {
  surah: number;
  ayahs: number[];
  onClose: () => void;
}

export function QuranCompareModal({ surah, ayahs, onClose }: QuranCompareModalProps) {
  const quranTranslation = useStream((state) => state.quranTranslation);
  const setQuranTranslation = useStream((state) => state.setQuranTranslation);
  const quranArabic = useStream((state) => state.quranArabic);
  const readerPrefs = useStream((state) => state.readerPrefs);
  const quranCatalog = useScriptureCatalog((state) => state.quran);
  const catalogVersion = useScriptureCatalog((state) => state.catalogVersion);

  const [qurans, setQurans] = useState<Partial<Record<QuranTranslationId, QuranText>> | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [arabic, setArabic] = useState<QuranArabicText | null>(null);
  const [arabicLoading, setArabicLoading] = useState(false);
  const [arabicError, setArabicError] = useState<string | null>(null);
  const [showArabic, setShowArabic] = useState(quranArabic);
  const [highlightDiff, setHighlightDiff] = useState(true);

  const typo = useMemo(() => readerTypographyClasses(readerPrefs), [readerPrefs]);
  const arabicSizeClass =
    readerPrefs.fontSize === "sm"
      ? "text-xl"
      : readerPrefs.fontSize === "lg"
        ? "text-3xl"
        : readerPrefs.fontSize === "xl"
          ? "text-4xl"
          : "text-2xl";

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    loadAllQurans(quranCatalog.map((item) => item.id))
      .then((loaded) => {
        if (!cancelled) setQurans(loaded);
      })
      .catch(() => {
        if (!cancelled) setLoadError("Could not load all Quran translations right now.");
      });
    return () => {
      cancelled = true;
    };
  }, [quranCatalog, catalogVersion]);

  useEffect(() => {
    if (!showArabic || arabic) return;
    let cancelled = false;
    setArabicLoading(true);
    setArabicError(null);
    loadQuranArabic()
      .then((loaded) => {
        if (!cancelled) {
          setArabic(loaded);
          setArabicLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setArabicError("Could not load the Arabic Uthmani text right now.");
          setArabicLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [showArabic, arabic]);

  const targetAyahs = useMemo(() => {
    const clean = [...new Set(ayahs.filter((a) => Number.isInteger(a) && a >= 1))].sort(
      (a, b) => a - b,
    );
    return clean.length > 0 ? clean : [1];
  }, [ayahs]);

  const surahMeta = SURAHS[surah - 1] ?? SURAHS[0];
  const isRange = targetAyahs.length > 1;
  const rangeLabel = useMemo(
    () => formatQuranRangeLabel(surah, targetAyahs),
    [surah, targetAyahs],
  );

  const entries = useMemo(() => {
    if (!qurans) return [];
    return buildQuranComparison({
      qurans,
      primaryId: quranTranslation,
      surah,
      ayahs: targetAyahs,
      translations: quranCatalog,
    });
  }, [qurans, quranTranslation, surah, targetAyahs, quranCatalog]);

  const arabicSurah = showArabic && arabic ? (arabic.surahs[surah - 1] ?? null) : null;
  const loadingLabels = quranCatalog.map((item) => item.shortLabel).join(", ");

  return (
    <ModalShell
      size="lg"
      title={
        <>
          {rangeLabel} · {surahMeta.name}{" "}
          <span dir="rtl" lang="ar" className="ml-1 text-base font-normal text-accent">
            {surahMeta.arabicName}
          </span>
        </>
      }
      titleId="quran-compare-modal-title"
      eyebrow={
        isRange
          ? `Compare ${quranCatalog.length} Quran translations · ${targetAyahs.length} ayahs`
          : `Compare ${quranCatalog.length} Quran translations`
      }
      closeLabel="Close Quran comparison"
      dataAttributes={{ "data-quran-compare-modal": "true" }}
      headerActions={
        <>
          <button
            type="button"
            aria-label="Toggle Arabic Uthmani script"
            aria-pressed={showArabic}
            onClick={() => setShowArabic((prev) => !prev)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors desk:min-h-9 ${
              showArabic
                ? "border-accent bg-fg text-fg-inverse"
                : "border-border bg-surface text-fg hover:bg-inset"
            }`}
          >
            <span dir="rtl" lang="ar" className="text-sm leading-none" aria-hidden="true">
              عربي
            </span>
            <span>Arabic</span>
          </button>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset desk:min-h-9">
            <input
              type="checkbox"
              checked={highlightDiff}
              onChange={(event) => setHighlightDiff(event.target.checked)}
              className="size-4 accent-[var(--accent)]"
            />
            <span>Highlight differences</span>
          </label>
        </>
      }
      onClose={onClose}
    >
      <div className="space-y-3">
        {showArabic ? (
          arabicLoading ? (
            <p role="status" className="text-sm text-fg-muted">
              Loading Arabic Uthmani script…
            </p>
          ) : arabicError ? (
            <p role="alert" className="text-sm text-accent">
              {arabicError}
            </p>
          ) : arabicSurah ? (
            <article className="rounded-xl border border-border bg-inset/40 p-4">
              <h3 className="mb-2 font-sans text-xs font-bold tracking-wider text-accent uppercase">
                Arabic · Uthmani Script
              </h3>
              <div className="space-y-2">
                {targetAyahs.map((ayahNum) => {
                  const text = arabicSurah[ayahNum - 1];
                  if (!text) return null;
                  return (
                    <p
                      key={ayahNum}
                      dir="rtl"
                      lang="ar"
                      className={`font-arabic text-right text-fg ${arabicSizeClass}`}
                    >
                      <span className="ml-2 font-sans text-xs text-accent tabular-nums">
                        ﴿{ayahNum}﴾
                      </span>
                      {text}
                    </p>
                  );
                })}
              </div>
              <p className="mt-2 text-xs leading-4 text-fg-muted">
                Arabic text: Tanzil Project (tanzil.net), CC BY 3.0.
              </p>
            </article>
          ) : null
        ) : null}

        {loadError ? (
          <p role="alert" className="text-sm text-accent">
            {loadError}
          </p>
        ) : !qurans ? (
          <p role="status" className="text-sm text-fg-muted">
            Loading {loadingLabels}…
          </p>
        ) : (
          entries.map((entry) => (
            <article
              key={entry.id}
              data-quran-compare-entry={entry.id}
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
                  <button
                    type="button"
                    onClick={() => {
                      setQuranTranslation(entry.id);
                      onClose();
                    }}
                    className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset desk:min-h-9"
                  >
                    <Check className="size-3" aria-hidden="true" />
                    <span>Use</span>
                  </button>
                ) : null}
              </div>

              <div className={typo.listSpacingClass}>
                {entry.ayahs.map((item) =>
                  item.text == null ? (
                    <p key={item.ayah} className="font-serif text-sm text-fg-muted italic">
                      <sup className="mr-1 font-sans text-xs not-italic text-accent tabular-nums">
                        {item.ayah}
                      </sup>
                      This ayah is unavailable in {entry.label}.
                    </p>
                  ) : (
                    <p
                      key={item.ayah}
                      className={`${typo.fontClass} ${typo.sizeClass} ${typo.leadingClass} text-fg`}
                    >
                      <sup className="mr-1 font-sans text-xs font-semibold text-accent tabular-nums">
                        {item.ayah}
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

              <p className="mt-2 text-xs leading-4 text-fg-muted">{entry.note}</p>
            </article>
          ))
        )}
      </div>
    </ModalShell>
  );
}
