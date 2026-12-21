import { Capacitor } from "@capacitor/core";

export type QuranTranslationId = "ITANI" | "PICKTHALL";

export interface QuranText {
  id: QuranTranslationId;
  surahs: string[][];
}

export interface QuranArabicText {
  id: "ARABIC";
  surahs: string[][];
}

export const QURAN_TRANSLATIONS: {
  id: QuranTranslationId;
  label: string;
  shortLabel: string;
  note: string;
}[] = [
  {
    id: "ITANI",
    label: "Talal Itani (ClearQuran.com)",
    shortLabel: "Itani",
    note: "Quran in Modern English by Talal Itani (https://clearquran.com), CC BY-ND 4.0 (verbatim).",
  },
  {
    id: "PICKTHALL",
    label: "Marmaduke Pickthall (1930)",
    shortLabel: "Pickthall",
    note: "The Meaning of the Glorious Koran (Marmaduke Pickthall, 1930). Public domain.",
  },
];

const cache = new Map<QuranTranslationId, Promise<QuranText>>();
let arabicCache: Promise<QuranArabicText> | null = null;

function isNativeCapacitor(): boolean {
  try {
    return typeof window !== "undefined" && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function loadQuran(id: QuranTranslationId): Promise<QuranText> {
  let pending = cache.get(id);
  if (!pending) {
    const slug = id.toLowerCase();
    const isNative = isNativeCapacitor();
    const url = isNative ? `/quran/${slug}.json` : `/api/scripture/quran/${slug}`;
    pending = fetch(url, isNative ? undefined : { credentials: "include" })
      .then(async (response) => {
        if (response.status === 401) {
          throw new Error("Sign in to read scripture texts.");
        }
        if (!response.ok) throw new Error(`Could not open the ${id} Quran text.`);
        const data = (await response.json()) as QuranText;
        if (!data.surahs || data.surahs.length !== 114) {
          throw new Error(`The ${id} Quran text is incomplete.`);
        }
        return data;
      })
      .catch((error) => {
        cache.delete(id);
        throw error;
      });
    cache.set(id, pending);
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

export async function loadAllQurans(): Promise<Partial<Record<QuranTranslationId, QuranText>>> {
  const entries = await Promise.allSettled(
    QURAN_TRANSLATIONS.map(async (item) => [item.id, await loadQuran(item.id)] as const),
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
  cache.delete(id);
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
