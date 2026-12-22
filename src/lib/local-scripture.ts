import type {
  BibleTranslationMeta,
  QuranTranslationMeta,
  ScriptureCollection,
} from "./scripture-types.ts";

const DB_NAME = "stream-of-time-custom-scriptures";
const DB_VERSION = 1;
const META_STORE = "meta";
const TEXTS_STORE = "texts";

interface StoredMetaRecord {
  storageKey: string;
  collection: ScriptureCollection;
  meta: BibleTranslationMeta | QuranTranslationMeta;
}

interface StoredTextRecord {
  storageKey: string;
  data: unknown;
}

function makeStorageKey(collection: ScriptureCollection, id: string): string {
  return `${collection}:${id.trim().toUpperCase()}`;
}

export function isLocalScriptureSupported(): boolean {
  try {
    return typeof globalThis !== "undefined" && "indexedDB" in globalThis && Boolean(globalThis.indexedDB);
  } catch {
    return false;
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!isLocalScriptureSupported()) {
    return Promise.reject(new Error("Device-local storage (IndexedDB) is unavailable in this browser."));
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE, { keyPath: "storageKey" });
        }
        if (!db.objectStoreNames.contains(TEXTS_STORE)) {
          db.createObjectStore(TEXTS_STORE, { keyPath: "storageKey" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        dbPromise = null;
        reject(request.error ?? new Error("Could not open local scripture storage."));
      };
      request.onblocked = () => {
        dbPromise = null;
        reject(new Error("Local scripture storage is busy. Close other tabs and retry."));
      };
    });
  }
  return dbPromise;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Local scripture storage error."));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Local scripture transaction failed."));
    tx.onabort = () => reject(tx.error ?? new Error("Local scripture transaction was aborted."));
  });
}

export async function listLocalScriptures(): Promise<{
  bibles: BibleTranslationMeta[];
  quran: QuranTranslationMeta[];
}> {
  if (!isLocalScriptureSupported()) {
    return { bibles: [], quran: [] };
  }
  try {
    const db = await openDb();
    const tx = db.transaction(META_STORE, "readonly");
    const store = tx.objectStore(META_STORE);
    const records = (await reqToPromise(store.getAll())) as StoredMetaRecord[];
    const bibles: BibleTranslationMeta[] = [];
    const quran: QuranTranslationMeta[] = [];
    for (const record of records) {
      if (!record || !record.meta) continue;
      if (record.collection === "bibles") {
        bibles.push({ ...(record.meta as BibleTranslationMeta), source: "local", origin: "local" });
      } else if (record.collection === "quran") {
        quran.push({ ...(record.meta as QuranTranslationMeta), source: "local", origin: "local" });
      }
    }
    bibles.sort((a, b) => a.label.localeCompare(b.label));
    quran.sort((a, b) => a.label.localeCompare(b.label));
    return { bibles, quran };
  } catch {
    return { bibles: [], quran: [] };
  }
}

export async function getLocalBibleText(
  id: string,
): Promise<{ id: string; books: (string | null)[][][] } | null> {
  if (!isLocalScriptureSupported()) return null;
  try {
    const db = await openDb();
    const tx = db.transaction(TEXTS_STORE, "readonly");
    const store = tx.objectStore(TEXTS_STORE);
    const record = (await reqToPromise(store.get(makeStorageKey("bibles", id)))) as
      | StoredTextRecord
      | undefined;
    if (!record || !record.data || typeof record.data !== "object") return null;
    const data = record.data as { id?: string; books?: (string | null)[][][] };
    if (!Array.isArray(data.books) || data.books.length !== 66) return null;
    return { id: id.trim().toUpperCase(), books: data.books };
  } catch {
    return null;
  }
}

export async function getLocalQuranText(
  id: string,
): Promise<{ id: string; surahs: string[][] } | null> {
  if (!isLocalScriptureSupported()) return null;
  try {
    const db = await openDb();
    const tx = db.transaction(TEXTS_STORE, "readonly");
    const store = tx.objectStore(TEXTS_STORE);
    const record = (await reqToPromise(store.get(makeStorageKey("quran", id)))) as
      | StoredTextRecord
      | undefined;
    if (!record || !record.data || typeof record.data !== "object") return null;
    const data = record.data as { id?: string; surahs?: string[][] };
    if (!Array.isArray(data.surahs) || data.surahs.length !== 114) return null;
    return { id: id.trim().toUpperCase(), surahs: data.surahs };
  } catch {
    return null;
  }
}

export async function saveLocalBible(
  meta: BibleTranslationMeta,
  data: { id: string; books: (string | null)[][][] },
): Promise<void> {
  const canonicalId = meta.id.trim().toUpperCase();
  const storageKey = makeStorageKey("bibles", canonicalId);
  const db = await openDb();
  const tx = db.transaction([META_STORE, TEXTS_STORE], "readwrite");
  const normalizedMeta: BibleTranslationMeta = {
    ...meta,
    id: canonicalId,
    source: "local",
    origin: "local",
  };
  tx.objectStore(META_STORE).put({
    storageKey,
    collection: "bibles",
    meta: normalizedMeta,
  } satisfies StoredMetaRecord);
  tx.objectStore(TEXTS_STORE).put({
    storageKey,
    data: { id: canonicalId, books: data.books },
  } satisfies StoredTextRecord);
  await txDone(tx);
}

export async function saveLocalQuran(
  meta: QuranTranslationMeta,
  data: { id: string; surahs: string[][] },
): Promise<void> {
  const canonicalId = meta.id.trim().toUpperCase();
  const storageKey = makeStorageKey("quran", canonicalId);
  const db = await openDb();
  const tx = db.transaction([META_STORE, TEXTS_STORE], "readwrite");
  const normalizedMeta: QuranTranslationMeta = {
    ...meta,
    id: canonicalId,
    source: "local",
    origin: "local",
  };
  tx.objectStore(META_STORE).put({
    storageKey,
    collection: "quran",
    meta: normalizedMeta,
  } satisfies StoredMetaRecord);
  tx.objectStore(TEXTS_STORE).put({
    storageKey,
    data: { id: canonicalId, surahs: data.surahs },
  } satisfies StoredTextRecord);
  await txDone(tx);
}

export async function updateLocalScriptureMeta(
  collection: ScriptureCollection,
  id: string,
  patch: { label: string; shortLabel?: string; note: string },
): Promise<void> {
  const storageKey = makeStorageKey(collection, id);
  const db = await openDb();
  const tx = db.transaction(META_STORE, "readwrite");
  const store = tx.objectStore(META_STORE);
  const existing = (await reqToPromise(store.get(storageKey))) as StoredMetaRecord | undefined;
  if (!existing) {
    throw new Error("Custom translation not found on this device.");
  }
  const nextMeta =
    collection === "quran"
      ? {
          ...(existing.meta as QuranTranslationMeta),
          label: patch.label.trim().slice(0, 80),
          ...(patch.shortLabel !== undefined
            ? { shortLabel: patch.shortLabel.trim().slice(0, 24) }
            : {}),
          note: patch.note.trim().slice(0, 300),
        }
      : {
          ...(existing.meta as BibleTranslationMeta),
          label: patch.label.trim().slice(0, 80),
          note: patch.note.trim().slice(0, 300),
        };
  store.put({
    ...existing,
    meta: nextMeta,
  } satisfies StoredMetaRecord);
  await txDone(tx);
}

export async function deleteLocalScripture(
  collection: ScriptureCollection,
  id: string,
): Promise<void> {
  const storageKey = makeStorageKey(collection, id);
  const db = await openDb();
  const tx = db.transaction([META_STORE, TEXTS_STORE], "readwrite");
  tx.objectStore(META_STORE).delete(storageKey);
  tx.objectStore(TEXTS_STORE).delete(storageKey);
  await txDone(tx);
}
