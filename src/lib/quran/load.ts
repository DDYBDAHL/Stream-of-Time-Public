import { Capacitor } from "@capacitor/core";
import { getLocalQuranText } from "../local-scripture.ts";
import { fetchRemoteScripture, isServerOwnedScripture } from "../scripture-fetch.ts";
import { BUILTIN_QURAN_IDS } from "../scripture-import.ts";
import type { QuranTranslationMeta } from "../scripture-types.ts";

export type BuiltinQuranTranslationId = "ITANI" | "PICKTHALL";
export type QuranTranslationId = string;

export interface QuranText {
  id: QuranTranslationId;
  surahs: string[][];
}

export interface QuranArabicText {
  id: "ARABIC";
  surahs: string[][];
}

export const BUILTIN_QURAN_TRANSLATIONS: QuranTranslationMeta[] = [
  {
    id: "ITANI",
    label: "Talal Itani (ClearQuran.com)",
    shortLabel: "Itani",
    note: "Quran in Modern English by Talal Itani (https://clearquran.com), CC BY-ND 4.0 (verbatim).",
    source: "builtin",
    origin: "builtin",
  },
  {
    id: "PICKTHALL",
    label: "Marmaduke Pickthall (1930)",
    shortLabel: "Pickthall",
    note: "The Meaning of the Glorious Koran (Marmaduke Pickthall, 1930). Public domain.",
    source: "builtin",
    origin: "builtin",
  },
];

export const QURAN_TRANSLATIONS: QuranTranslationMeta[] = BUILTIN_QURAN_TRANSLATIONS;

const cache = new Map<string, Promise<QuranText>>();
let arabicCache: Promise<QuranArabicText> | null = null;

function isNativeCapacitor(): boolean {
  try {
    return typeof window !== "undefined" && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function fetchServerQuran(canonicalId: string): Promise<QuranText> {
  const slug = canonicalId.toLowerCase();
  const isNative = isNativeCapacitor();
  const isBuiltin = BUILTIN_QURAN_IDS.has(canonicalId);

  let response: Response | null;
  if (isNative && !isBuiltin) {
    response = await fetchRemoteScripture("quran", slug);
    if (!response) {
      throw new Error(`Could not open the ${canonicalId} Quran text.`);
    }
  } else {
    const url = isNative ? `/quran/${slug}.json` : `/api/scripture/quran/${slug}`;
    response = await fetch(url, isNative ? undefined : { credentials: "include" });
  }

  if (response.status === 401) {
    throw new Error("Sign in to read scripture texts.");
  }
  if (!response.ok) {
    throw new Error(`Could not open the ${canonicalId} Quran text.`);
  }
  const data = (await response.json()) as QuranText;
  if (!data || !Array.isArray(data.surahs) || data.surahs.length !== 114) {
    throw new Error(`The ${canonicalId} Quran text is incomplete.`);
  }
  return { ...data, id: canonicalId };
}

async function resolveQuranText(canonicalId: string): Promise<QuranText> {
  if (BUILTIN_QURAN_IDS.has(canonicalId)) {
    return fetchServerQuran(canonicalId);
  }

  const serverOwned = isServerOwnedScripture("quran", canonicalId);
  if (serverOwned) {
    try {
      return await fetchServerQuran(canonicalId);
    } catch (error) {
      const localFallback = await getLocalQuranText(canonicalId);
      if (localFallback) return localFallback;
      throw error;
    }
  }

  const localText = await getLocalQuranText(canonicalId);
  if (localText) return localText;
  return fetchServerQuran(canonicalId);
}

export function loadQuran(id: QuranTranslationId): Promise<QuranText> {
  const canonicalId = id.trim().toUpperCase();
  let pending = cache.get(canonicalId);
  if (!pending) {
    pending = resolveQuranText(canonicalId).catch((error) => {
      cache.delete(canonicalId);
      throw error;
    });
    cache.set(canonicalId, pending);
  }
  return pending;
}

export function loadQuranArabic(): Promise<QuranArabicText> {
  if (!arabicCache) {
    const isNative = isNativeCapacitor();
    const url = isNative ? "/quran/arabic.json" : "/api/scripture/quran/arabic";
    arabicCache = fetch(url, isNative ? undefined : { credentials: "include" })
      .then(async (response) => {
        if (response.status === 401) {
          throw new Error("Sign in to read scripture texts.");
        }
        if (!response.ok) throw new Error("Could not load the Arabic Quran script.");
        const data = (await response.json()) as QuranArabicText;
        if (!data.surahs || data.surahs.length !== 114) {
          throw new Error("The Arabic Quran text is incomplete.");
        }
        return data;
      })
      .catch((error) => {
        arabicCache = null;
        throw error;
      });
  }
  return arabicCache;
}

export async function loadAllQurans(
  ids: readonly QuranTranslationId[] = QURAN_TRANSLATIONS.map((item) => item.id),
): Promise<Partial<Record<QuranTranslationId, QuranText>>> {
  const uniqueIds = [...new Set(ids.map((id) => id.trim().toUpperCase()).filter(Boolean))];
  const entries = await Promise.allSettled(
    uniqueIds.map(async (id) => [id, await loadQuran(id)] as const),
  );
  const out: Partial<Record<QuranTranslationId, QuranText>> = {};
  for (const result of entries) {
    if (result.status === "fulfilled") {
      const [id, text] = result.value;
      out[id] = text;
    }
  }
  return out;
}

export function dropQuran(id: QuranTranslationId) {
  cache.delete(id.trim().toUpperCase());
}

export function dropQuranArabic() {
  arabicCache = null;
}

export function clearQuranCache(): void {
  cache.clear();
  arabicCache = null;
}

export interface AyahHit {
  surah: number;
  ayah: number;
  text: string;
}

export function searchQuran(quran: QuranText, query: string, limit = 40): AyahHit[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 3) return [];
  const hits: AyahHit[] = [];
  for (let s = 0; s < quran.surahs.length && hits.length < limit; s++) {
    const ayahs = quran.surahs[s];
    for (let a = 0; a < ayahs.length; a++) {
      const text = ayahs[a];
      if (text && text.toLowerCase().includes(needle)) {
        hits.push({ surah: s + 1, ayah: a + 1, text });
        if (hits.length >= limit) break;
      }
    }
  }
  return hits;
}
