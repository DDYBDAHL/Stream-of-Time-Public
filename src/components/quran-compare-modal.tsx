import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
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
  const [retryCount, setRetryCount] = useState(0);
  const [arabic, setArabic] = useState<QuranArabicText | null>(null);
  const [arabicLoading, setArabicLoading] = useState(false);
  const [arabicError, setArabicError] = useState<string | null>(null);
  const [arabicRetryCount, setArabicRetryCount] = useState(0);
  const [showArabic, setShowArabic] = useState(quranArabic);
  const [highlightDiff, setHighlightDiff] = useState(true);
  const [copyFeedback, setCopyFeedback] = useState<{
    id: string;
    status: "copied" | "error";
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const typo = useMemo(() => readerTypographyClasses(readerPrefs), [readerPrefs]);
  const arabicSizeClass =
    readerPrefs.fontSize === "sm"
      ? "text-xl"
      : readerPrefs.fontSize === "lg"
        ? "text-[1.625rem] medium:text-3xl"
        : readerPrefs.fontSize === "xl"
          ? "text-3xl medium:text-4xl"
          : "text-2xl";

  useEffect(() => {
    return () => {
      if (copyTimerRef.current != null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setQurans(null);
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
  }, [quranCatalog, catalogVersion, retryCount]);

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
  }, [showArabic, arabic, arabicRetryCount]);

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

  const primaryShortLabel = useMemo(
    () =>
      quranCatalog.find((item) => item.id === quranTranslation)?.shortLabel ??
      quranTranslation.toUpperCase(),
    [quranCatalog, quranTranslation],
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

  const handleCopyEntry = async (id: string, label: string, bodyText: string) => {
    if (copyTimerRef.current != null) window.clearTimeout(copyTimerRef.current);
    try {
      await navigator.clipboard.writeText(`${rangeLabel} · ${surahMeta.name} (${label})\n${bodyText}`);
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
      title={
        <>
          {rangeLabel} · {surahMeta.name}{" "}
          <span dir="rtl" lang="ar" className="font-arabic ml-1 text-base font-normal text-accent">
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
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors active:opacity-90 desk:min-h-9 ${
              showArabic
                ? "border-accent bg-fg text-fg-inverse"
                : "border-border bg-surface text-fg hover:bg-inset active:bg-inset"
            }`}
          >
            <span dir="rtl" lang="ar" className="font-arabic text-sm leading-none" aria-hidden="true">
              عربي
            </span>
            <span>Arabic</span>
          </button>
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
            <span>Diffs vs {primaryShortLabel}</span>
          </button>
        </>
      }
      onClose={onClose}
    >
      <div className="space-y-3">
        {showArabic ? (
          arabicLoading ? (
            <div
              role="status"
              aria-busy="true"
              className="animate-pulse rounded-xl border border-border bg-inset/40 p-4"
            >
              <span className="sr-only">Loading Arabic Uthmani script…</span>
              <div className="mb-3 h-4 w-36 rounded bg-border/70" />
              <div className="space-y-2">
                <div className="ml-auto h-6 w-11/12 rounded bg-border/60" />
                <div className="ml-auto h-6 w-3/4 rounded bg-border/60" />
              </div>
            </div>
          ) : arabicError ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-xl border border-accent/40 bg-highlight/20 p-4"
            >
              <p className="text-sm text-accent">{arabicError}</p>
              <button
                type="button"
                onClick={() => setArabicRetryCount((c) => c + 1)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                <span>Retry Arabic</span>
              </button>
            </div>
          ) : arabicSurah ? (
            <article className="rounded-xl border border-border bg-inset/40 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-sans text-xs font-bold tracking-wider text-accent uppercase">
                  Arabic · Uthmani Script
                </h3>
                <button
                  type="button"
                  aria-label={`Copy ${rangeLabel} Arabic text`}
                  onClick={() => {
                    const arabicBody = targetAyahs
                      .map((num) => arabicSurah[num - 1])
                      .filter(Boolean)
                      .join("\n");
                    if (arabicBody) void handleCopyEntry("__arabic__", "Arabic", arabicBody);
                  }}
                  className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg-soft hover:bg-inset hover:text-fg active:bg-inset desk:min-h-9"
                >
                  {copyFeedback?.id === "__arabic__" && copyFeedback.status === "copied" ? (
                    <Check className="size-3 text-accent" aria-hidden="true" />
                  ) : (
                    <Copy className="size-3" aria-hidden="true" />
                  )}
                  <span>
                    {copyFeedback?.id === "__arabic__"
                      ? copyFeedback.status === "copied"
                        ? "Copied"
                        : "Failed"
                      : "Copy"}
                  </span>
                </button>
              </div>
              <div className="space-y-3">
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
                      {text}
                      <span className="mr-2 font-sans text-sm text-accent tabular-nums">
                        ﴿{ayahNum}﴾
                      </span>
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
        ) : !qurans ? (
          <div
            role="status"
            aria-busy="true"
            className="grid grid-cols-1 gap-3 medium:grid-cols-2"
          >
            <span className="sr-only">Loading {loadingLabels}…</span>
            {Array.from({ length: Math.min(4, Math.max(2, quranCatalog.length)) }).map((_, idx) => (
              <div
                key={idx}
                aria-hidden="true"
                className="animate-pulse rounded-xl border border-border bg-inset/40 p-4"
              >
                <div className="mb-3 h-4 w-24 rounded bg-border/70" />
                <div className="space-y-2">
                  <div className="h-4 w-full rounded bg-border/60" />
                  <div className="h-4 w-4/5 rounded bg-border/60" />
                </div>
                <div className="mt-3 h-3 w-32 rounded bg-border/50" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 medium:grid-cols-2">
            {entries.map((entry) => {
              const copyText = entry.ayahs
                .filter((item) => item.text != null)
                .map((item) => (isRange ? `${item.ayah} ${item.text}` : item.text))
                .join(isRange ? " " : "");
              const canCopy = copyText.trim().length > 0;
              const feedback = copyFeedback?.id === entry.id ? copyFeedback.status : null;

              return (
                <article
                  key={entry.id}
                  data-quran-compare-entry={entry.id}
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
                        <button
                          type="button"
                          onClick={() => {
                            setQuranTranslation(entry.id);
                            onClose();
                          }}
                          className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset active:bg-inset desk:min-h-9"
                        >
                          <Check className="size-3" aria-hidden="true" />
                          <span>Use</span>
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className={`flex-1 ${typo.listSpacingClass}`}>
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
