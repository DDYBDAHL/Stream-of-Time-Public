import { useEffect, useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { SURAHS } from "@/data/surahs";
import { buildQuranComparison } from "@/lib/quran/compare";
import {
  loadAllQurans,
  loadQuranArabic,
  type QuranArabicText,
  type QuranText,
  type QuranTranslationId,
} from "@/lib/quran/load";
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
  const quranCatalog = useScriptureCatalog((state) => state.quran);
  const catalogVersion = useScriptureCatalog((state) => state.catalogVersion);

  const [qurans, setQurans] = useState<Partial<Record<QuranTranslationId, QuranText>> | null>(null);
  const [arabic, setArabic] = useState<QuranArabicText | null>(null);
  const [showArabic, setShowArabic] = useState(quranArabic);
  const [highlightDiff, setHighlightDiff] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadAllQurans(quranCatalog.map((item) => item.id)).then((loaded) => {
      if (!cancelled) setQurans(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [quranCatalog, catalogVersion]);

  useEffect(() => {
    if (!showArabic || arabic) return;
    let cancelled = false;
    loadQuranArabic()
      .then((loaded) => {
        if (!cancelled) setArabic(loaded);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showArabic, arabic]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 desk:items-center desk:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Compare Quran translations for ${rangeLabel}`}
        data-quran-compare-modal="true"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:max-w-2xl desk:rounded-xl"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-chrome/70 px-4 py-3">
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-accent uppercase">
              {isRange
                ? `Compare ${quranCatalog.length} Quran translations · ${targetAyahs.length} ayahs`
                : `Compare ${quranCatalog.length} Quran translations`}
            </p>
            <h2 className="font-serif text-xl leading-tight text-fg">
              {rangeLabel} · {surahMeta.name}{" "}
              <span dir="rtl" lang="ar" className="ml-1 text-base font-normal text-accent">
                {surahMeta.arabicName}
              </span>
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={showArabic}
              onClick={() => setShowArabic((prev) => !prev)}
              className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                showArabic
                  ? "border-accent bg-fg text-fg-inverse"
                  : "border-border bg-surface text-fg hover:bg-inset"
              }`}
            >
              <span dir="rtl" lang="ar" className="text-sm leading-none">
                عربي
              </span>
              <span>Arabic</span>
            </button>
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
              aria-label="Close Quran comparison"
              onClick={onClose}
              className="inline-flex size-9 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {showArabic && arabicSurah ? (
            <article className="rounded-lg border border-border bg-inset/40 p-3">
              <p className="mb-1.5 font-sans text-xs font-bold tracking-wide text-accent uppercase">
                Arabic · Uthmani Script
              </p>
              <div className="space-y-2">
                {targetAyahs.map((ayahNum) => {
                  const text = arabicSurah[ayahNum - 1];
                  if (!text) return null;
                  return (
                    <p
                      key={ayahNum}
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-right text-xl text-fg"
                    >
                      <span className="ml-1.5 font-sans text-xs text-accent">﴿{ayahNum}﴾</span>
                      {text}
                    </p>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-fg-muted">
                Arabic text: Tanzil Project (tanzil.net), CC BY 3.0.
              </p>
            </article>
          ) : null}

          {!qurans ? (
            <p className="text-sm text-fg-muted">Loading {loadingLabels}…</p>
          ) : (
            entries.map((entry) => (
              <article
                key={entry.id}
                data-quran-compare-entry={entry.id}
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
                    <button
                      type="button"
                      onClick={() => {
                        setQuranTranslation(entry.id);
                        onClose();
                      }}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-medium text-fg hover:bg-inset"
                    >
                      <Check className="size-3" aria-hidden="true" />
                      Use
                    </button>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  {entry.ayahs.map((item) =>
                    item.text == null ? (
                      <p key={item.ayah} className="font-serif text-sm text-fg-muted italic">
                        <sup className="mr-1 font-sans text-xs not-italic text-accent">
                          {item.ayah}
                        </sup>
                        This ayah is unavailable in {entry.label}.
                      </p>
                    ) : (
                      <p key={item.ayah} className="font-serif text-base leading-relaxed text-fg">
                        <sup className="mr-1 font-sans text-xs font-semibold text-accent">
                          {item.ayah}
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

                <p className="mt-1.5 text-[11px] text-fg-muted">{entry.note}</p>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
