export type ReaderFontSize = "sm" | "md" | "lg" | "xl";
export type ReaderLineHeight = "compact" | "comfortable" | "relaxed";
export type ReaderFontFamily = "serif" | "sans";
export type ReaderLayout = "verses" | "paragraph";

export interface ReaderPrefs {
  fontSize: ReaderFontSize;
  lineHeight: ReaderLineHeight;
  fontFamily: ReaderFontFamily;
  layout: ReaderLayout;
}

export const DEFAULT_READER_PREFS: ReaderPrefs = {
  fontSize: "md",
  lineHeight: "comfortable",
  fontFamily: "serif",
  layout: "verses",
};

const FONT_SIZES: readonly ReaderFontSize[] = ["sm", "md", "lg", "xl"];
const LINE_HEIGHTS: readonly ReaderLineHeight[] = ["compact", "comfortable", "relaxed"];
const FONT_FAMILIES: readonly ReaderFontFamily[] = ["serif", "sans"];
const LAYOUTS: readonly ReaderLayout[] = ["verses", "paragraph"];

export function sanitizeReaderPrefs(raw: unknown): ReaderPrefs {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_READER_PREFS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    fontSize: FONT_SIZES.includes(obj.fontSize as ReaderFontSize)
      ? (obj.fontSize as ReaderFontSize)
      : DEFAULT_READER_PREFS.fontSize,
    lineHeight: LINE_HEIGHTS.includes(obj.lineHeight as ReaderLineHeight)
      ? (obj.lineHeight as ReaderLineHeight)
      : DEFAULT_READER_PREFS.lineHeight,
    fontFamily: FONT_FAMILIES.includes(obj.fontFamily as ReaderFontFamily)
      ? (obj.fontFamily as ReaderFontFamily)
      : DEFAULT_READER_PREFS.fontFamily,
    layout: LAYOUTS.includes(obj.layout as ReaderLayout)
      ? (obj.layout as ReaderLayout)
      : DEFAULT_READER_PREFS.layout,
  };
}

export function isDefaultReaderPrefs(prefs: ReaderPrefs): boolean {
  return (
    prefs.fontSize === DEFAULT_READER_PREFS.fontSize &&
    prefs.lineHeight === DEFAULT_READER_PREFS.lineHeight &&
    prefs.fontFamily === DEFAULT_READER_PREFS.fontFamily &&
    prefs.layout === DEFAULT_READER_PREFS.layout
  );
}

export function readerTypographyClasses(prefs: ReaderPrefs): {
  fontClass: string;
  sizeClass: string;
  leadingClass: string;
  listSpacingClass: string;
} {
  const fontClass = prefs.fontFamily === "sans" ? "font-sans" : "font-serif";
  const sizeClass =
    prefs.fontSize === "sm"
      ? "text-sm @[34rem]:text-subheadline"
      : prefs.fontSize === "lg"
        ? "text-lg @[34rem]:text-xl"
        : prefs.fontSize === "xl"
          ? "text-xl @[34rem]:text-2xl"
          : "text-base @[34rem]:text-lg";
  const leadingClass =
    prefs.lineHeight === "compact"
      ? "leading-snug"
      : prefs.lineHeight === "relaxed"
        ? "leading-loose"
        : "leading-relaxed";
  const listSpacingClass =
    prefs.lineHeight === "compact"
      ? "space-y-2"
      : prefs.lineHeight === "relaxed"
        ? "space-y-4"
        : "space-y-3";

  return {
    fontClass,
    sizeClass,
    leadingClass,
    listSpacingClass,
  };
}
