import { Capacitor } from "@capacitor/core";
import { getLocalBibleText } from "../local-scripture.ts";
import { fetchRemoteScripture, isServerOwnedScripture } from "../scripture-fetch.ts";
import { BUILTIN_BIBLE_IDS } from "../scripture-import.ts";
import type { BibleTranslationMeta } from "../scripture-types.ts";

export type BuiltinBibleTranslationId = "BSB" | "WEB" | "ASV" | "KJV";
export type TranslationId = string;

export interface BibleText {
  id: TranslationId;
  books: (string | null)[][][];
}

export const BUILTIN_BIBLE_TRANSLATIONS: BibleTranslationMeta[] = [
  {
    id: "BSB",
    label: "BSB",
    note: "Berean Standard Bible. Modern English, public domain.",
    source: "builtin",
    origin: "builtin",
  },
  {
    id: "WEB",
    label: "WEB",
    note: "World English Bible. Public domain.",
    source: "builtin",
    origin: "builtin",
  },
  {
    id: "ASV",
    label: "ASV",
    note: "American Standard Version, 1901. Public domain.",
    source: "builtin",
    origin: "builtin",
  },
  {
    id: "KJV",
    label: "KJV",
    note: "King James Version. Public domain in the United States.",
    source: "builtin",
    origin: "builtin",
  },
];

export const TRANSLATIONS: BibleTranslationMeta[] = BUILTIN_BIBLE_TRANSLATIONS;

const cache = new Map<string, Promise<BibleText>>();

function isNativeCapacitor(): boolean {
  try {
    return typeof window !== "undefined" && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function fetchServerBible(canonicalId: string): Promise<BibleText> {
  const slug = canonicalId.toLowerCase();
  const isNative = isNativeCapacitor();
  const isBuiltin = BUILTIN_BIBLE_IDS.has(canonicalId);

  let response: Response | null;
  if (isNative && !isBuiltin) {
    response = await fetchRemoteScripture("bibles", slug);
    if (!response) {
      throw new Error(`Could not open the ${canonicalId} text.`);
    }
  } else {
    const url = isNative ? `/bibles/${slug}.json` : `/api/scripture/bibles/${slug}`;
    response = await fetch(url, isNative ? undefined : { credentials: "include" });
  }

  if (response.status === 401) {
    throw new Error("Sign in to read scripture texts.");
  }
  if (!response.ok) {
    throw new Error(`Could not open the ${canonicalId} text.`);
  }
  const data = (await response.json()) as BibleText;
  if (!data || !Array.isArray(data.books) || data.books.length !== 66) {
    throw new Error(`The ${canonicalId} text is incomplete.`);
  }
  return { ...data, id: canonicalId };
}

async function resolveBibleText(canonicalId: string): Promise<BibleText> {
  if (BUILTIN_BIBLE_IDS.has(canonicalId)) {
    return fetchServerBible(canonicalId);
  }

  const serverOwned = isServerOwnedScripture("bibles", canonicalId);
  if (serverOwned) {
    try {
      return await fetchServerBible(canonicalId);
    } catch (error) {
      const localFallback = await getLocalBibleText(canonicalId);
      if (localFallback) return localFallback;
      throw error;
    }
  }

  const localText = await getLocalBibleText(canonicalId);
  if (localText) return localText;
  return fetchServerBible(canonicalId);
}

export function loadBible(id: TranslationId): Promise<BibleText> {
  const canonicalId = id.trim().toUpperCase();
  let pending = cache.get(canonicalId);
  if (!pending) {
    pending = resolveBibleText(canonicalId).catch((error) => {
      cache.delete(canonicalId);
      throw error;
    });
    cache.set(canonicalId, pending);
  }
  return pending;
}

export async function loadAllBibles(
  ids: readonly TranslationId[] = TRANSLATIONS.map((item) => item.id),
): Promise<Partial<Record<TranslationId, BibleText>>> {
  const uniqueIds = [...new Set(ids.map((id) => id.trim().toUpperCase()).filter(Boolean))];
  const entries = await Promise.allSettled(
    uniqueIds.map(async (id) => [id, await loadBible(id)] as const),
  );
  const out: Partial<Record<TranslationId, BibleText>> = {};
  for (const result of entries) {
    if (result.status === "fulfilled") {
      const [id, text] = result.value;
      out[id] = text;
    }
  }
  return out;
}

export function dropBible(id: TranslationId) {
  cache.delete(id.trim().toUpperCase());
}

export function clearBibleCache(): void {
  cache.clear();
}

export interface VerseHit {
  bookIndex: number;
  chapter: number;
  verse: number;
  text: string;
}

export function searchBible(bible: BibleText, query: string, limit = 40): VerseHit[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 3) return [];
  const hits: VerseHit[] = [];
  for (let b = 0; b < bible.books.length && hits.length < limit; b++) {
    const chapters = bible.books[b];
    for (let c = 0; c < chapters.length && hits.length < limit; c++) {
      const verses = chapters[c];
      for (let v = 0; v < verses.length; v++) {
        const text = verses[v];
        if (text && text.toLowerCase().includes(needle)) {
          hits.push({ bookIndex: b, chapter: c + 1, verse: v + 1, text });
          if (hits.length >= limit) break;
        }
      }
    }
  }
  return hits;
}
