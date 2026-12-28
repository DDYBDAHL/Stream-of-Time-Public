import { BOOKS } from "../data/books.ts";
import { journeyById } from "../data/journeys.ts";
import { placeById } from "../data/places.ts";
import { readingPlanById } from "../data/reading-plans.ts";
import { recordById } from "../data/timeline.ts";
import type { TranslationId } from "./bible/load.ts";
import { parseQuranRef } from "./quran/refs.ts";
import { parseRef } from "./refs.ts";
import { isValidTranslationId } from "./scripture-import.ts";
import type { MapLens } from "./timeline-filters.ts";

export interface DeepLinkTarget {
  recordId?: string;
  compareId?: string;
  year?: number;
  passage?: { bookIndex: number; chapter: number; verse: number | null };
  translation?: TranslationId;
  quran?: { surah: number; ayahStart: number | null; ayahEnd: number | null };
  journeyId?: string;
  planId?: string;
  planDay?: number;
  lens?: MapLens;
  view?: "timeline" | "atlas";
  placeId?: string;
}

function isValidTranslation(value: string | null): value is TranslationId {
  return value != null && isValidTranslationId(value.toUpperCase());
}

export function parseDeepLink(search: string): DeepLinkTarget | null {
  const raw = search.startsWith("?") ? search.slice(1) : search;
  if (!raw.trim()) return null;

  const params = new URLSearchParams(raw);
  const target: DeepLinkTarget = {};
  let hasAny = false;

  const journeyParam = params.get("journey")?.trim();
  if (journeyParam && journeyById(journeyParam)) {
    target.journeyId = journeyParam;
    hasAny = true;
  }

  const planParam = params.get("plan")?.trim();
  if (planParam) {
    const plan = readingPlanById(planParam);
    if (plan) {
      target.planId = plan.id;
      const dayParam = params.get("day")?.trim();
      if (dayParam && /^\d+$/.test(dayParam)) {
        const parsedDay = Number(dayParam);
        if (Number.isInteger(parsedDay)) {
          target.planDay = Math.min(Math.max(parsedDay, 1), plan.entries.length);
        }
      }
      hasAny = true;
    }
  }

  const recordParam = params.get("record")?.trim();
  if (recordParam && recordById(recordParam)) {
    target.recordId = recordParam;
    hasAny = true;
  }

  const compareParam = params.get("compare")?.trim();
  if (
    compareParam &&
    recordById(compareParam) &&
    compareParam !== target.recordId
  ) {
    target.compareId = compareParam;
    hasAny = true;
  }

  const yearParam = params.get("year")?.trim();
  if (yearParam && /^-?\d+$/.test(yearParam)) {
    const year = Number(yearParam);
    if (Number.isInteger(year) && year >= -4004 && year <= 1900 && year !== 0) {
      target.year = year;
      hasAny = true;
    }
  }

  const passageParam = params.get("passage")?.trim();
  if (passageParam) {
    const parsed = parseRef(passageParam);
    if (parsed) {
      target.passage = {
        bookIndex: parsed.bookIndex,
        chapter: parsed.chapter,
        verse: parsed.verseStart,
      };
      hasAny = true;
    }
  }

  const tParam = params.get("t")?.trim() ?? null;
  if (isValidTranslation(tParam)) {
    target.translation = tParam.toUpperCase() as TranslationId;
    hasAny = true;
  }

  const quranParam = params.get("quran")?.trim();
  if (quranParam) {
    const parsed = parseQuranRef(quranParam);
    if (parsed) {
      target.quran = {
        surah: parsed.surah,
        ayahStart: parsed.ayahStart,
        ayahEnd: parsed.ayahEnd,
      };
      hasAny = true;
    }
  }

  const lensParam = params.get("lens")?.trim().toLowerCase();
  if (lensParam === "quran" || lensParam === "all") {
    target.lens = lensParam;
    hasAny = true;
  }

  const viewParam = params.get("view")?.trim().toLowerCase();
  if (viewParam === "atlas" || viewParam === "timeline") {
    target.view = viewParam;
    hasAny = true;
  }

  const placeParam = params.get("place")?.trim();
  if (placeParam && placeById(placeParam)) {
    target.placeId = placeParam;
    hasAny = true;
  }

  return hasAny ? target : null;
}

function normalizeBaseUrl(baseUrl: string): string {
  const hashIdx = baseUrl.indexOf("#");
  const withoutHash = hashIdx >= 0 ? baseUrl.slice(0, hashIdx) : baseUrl;
  const queryIdx = withoutHash.indexOf("?");
  return queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
}

export function buildRecordShareUrl(
  baseUrl: string,
  recordId: string,
  compareId?: string | null,
): string {
  const params = new URLSearchParams();
  params.set("record", recordId);
  if (compareId && compareId !== recordId) {
    params.set("compare", compareId);
  }
  return `${normalizeBaseUrl(baseUrl)}?${params.toString()}`;
}

export function buildYearShareUrl(baseUrl: string, year: number): string {
  const params = new URLSearchParams();
  params.set("year", String(Math.round(year)));
  return `${normalizeBaseUrl(baseUrl)}?${params.toString()}`;
}

export function buildPassageShareUrl(
  baseUrl: string,
  bookIndex: number,
  chapter: number,
  verse: number | null,
  translation?: TranslationId,
): string {
  const book = BOOKS[bookIndex] ?? BOOKS[0];
  const abbr = book.abbr.replace(/\s+/g, "");
  const passage = verse != null ? `${abbr}.${chapter}.${verse}` : `${abbr}.${chapter}`;
  const params = new URLSearchParams();
  params.set("passage", passage);
  if (translation) {
    params.set("t", translation);
  }
  return `${normalizeBaseUrl(baseUrl)}?${params.toString()}`;
}

export function buildJourneyShareUrl(baseUrl: string, journeyId: string): string {
  const params = new URLSearchParams();
  params.set("journey", journeyId);
  return `${normalizeBaseUrl(baseUrl)}?${params.toString()}`;
}

export function buildReadingPlanShareUrl(
  baseUrl: string,
  planId: string,
  day?: number,
): string {
  const params = new URLSearchParams();
  params.set("plan", planId);
  if (day != null && Number.isInteger(day) && day >= 1) {
    params.set("day", String(day));
  }
  return `${normalizeBaseUrl(baseUrl)}?${params.toString()}`;
}

export function buildPlaceShareUrl(baseUrl: string, placeId: string): string {
  const params = new URLSearchParams();
  params.set("view", "atlas");
  params.set("place", placeId);
  return `${normalizeBaseUrl(baseUrl)}?${params.toString()}`;
}

export function getCurrentBaseUrl(): string {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}${window.location.pathname}`;
}

export async function copyShareUrl(url: string): Promise<boolean> {
  if (typeof window === "undefined" || !url) return false;
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = url;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}
