import { Capacitor } from "@capacitor/core";

export type TranslationId = "BSB" | "WEB" | "ASV" | "KJV";

export interface BibleText {
  id: TranslationId;
  books: (string | null)[][][];
}

export const TRANSLATIONS: { id: TranslationId; label: string; note: string }[] = [
  {
    id: "BSB",
    label: "BSB",
    note: "Berean Standard Bible. Modern English, public domain.",
  },
  {
    id: "WEB",
    label: "WEB",
    note: "World English Bible. Public domain.",
  },
  {
    id: "ASV",
    label: "ASV",
    note: "American Standard Version, 1901. Public domain.",
  },
  {
    id: "KJV",
    label: "KJV",
    note: "King James Version. Public domain in the United States.",
  },
];

const cache = new Map<TranslationId, Promise<BibleText>>();

function isNativeCapacitor(): boolean {
  try {
    return typeof window !== "undefined" && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function loadBible(id: TranslationId): Promise<BibleText> {
  let pending = cache.get(id);
  if (!pending) {
    const slug = id.toLowerCase();
    const isNative = isNativeCapacitor();
    const url = isNative ? `/bibles/${slug}.json` : `/api/scripture/bibles/${slug}`;
    pending = fetch(url, isNative ? undefined : { credentials: "include" })
      .then(async (response) => {
        if (response.status === 401) {
          throw new Error("Sign in to read scripture texts.");
        }
        if (!response.ok) throw new Error(`Could not open the ${id} text.`);
        const data = (await response.json()) as BibleText;
        if (!data.books || data.books.length !== 66) {
          throw new Error(`The ${id} text is incomplete.`);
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

export async function loadAllBibles(): Promise<Partial<Record<TranslationId, BibleText>>> {
  const entries = await Promise.allSettled(
    TRANSLATIONS.map(async (item) => [item.id, await loadBible(item.id)] as const),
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
  cache.delete(id);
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
