import { create } from "zustand";
import { BUILTIN_BIBLE_TRANSLATIONS, dropBible } from "./bible/load.ts";
import {
  deleteLocalScripture,
  listLocalScriptures,
  saveLocalBible,
  saveLocalQuran,
  updateLocalScriptureMeta,
} from "./local-scripture.ts";
import { BUILTIN_QURAN_TRANSLATIONS, dropQuran } from "./quran/load.ts";
import { fetchRemoteCatalog, setServerScriptureIds } from "./scripture-fetch.ts";
import {
  BUILTIN_BIBLE_IDS,
  BUILTIN_QURAN_IDS,
  isBuiltinScriptureId,
  normalizeBibleJson,
  normalizeQuranJson,
  normalizeTranslationId,
} from "./scripture-import.ts";
import type {
  BibleTranslationMeta,
  QuranTranslationMeta,
  ScriptureCatalogPayload,
  ScriptureCollection,
} from "./scripture-types.ts";
import { useStream } from "./store.ts";

function sortByLabel<T extends { label: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.label.localeCompare(b.label));
}

function mergeBibleCatalog(
  serverBibles: BibleTranslationMeta[],
  localBibles: BibleTranslationMeta[],
): BibleTranslationMeta[] {
  const seen = new Set<string>(BUILTIN_BIBLE_TRANSLATIONS.map((item) => item.id));
  const custom: BibleTranslationMeta[] = [];

  for (const item of serverBibles) {
    const id = item.id.trim().toUpperCase();
    if (!id || seen.has(id) || BUILTIN_BIBLE_IDS.has(id)) continue;
    seen.add(id);
    custom.push({ ...item, id, source: "server" });
  }
  for (const item of localBibles) {
    const id = item.id.trim().toUpperCase();
    if (!id || seen.has(id) || BUILTIN_BIBLE_IDS.has(id)) continue;
    seen.add(id);
    custom.push({ ...item, id, source: "local", origin: "local" });
  }

  return [...BUILTIN_BIBLE_TRANSLATIONS, ...sortByLabel(custom)];
}

function mergeQuranCatalog(
  serverQuran: QuranTranslationMeta[],
  localQuran: QuranTranslationMeta[],
): QuranTranslationMeta[] {
  const seen = new Set<string>(BUILTIN_QURAN_TRANSLATIONS.map((item) => item.id));
  const custom: QuranTranslationMeta[] = [];

  for (const item of serverQuran) {
    const id = item.id.trim().toUpperCase();
    if (!id || seen.has(id) || BUILTIN_QURAN_IDS.has(id)) continue;
    seen.add(id);
    custom.push({ ...item, id, source: "server" });
  }
  for (const item of localQuran) {
    const id = item.id.trim().toUpperCase();
    if (!id || seen.has(id) || BUILTIN_QURAN_IDS.has(id)) continue;
    seen.add(id);
    custom.push({ ...item, id, source: "local", origin: "local" });
  }

  return [...BUILTIN_QURAN_TRANSLATIONS, ...sortByLabel(custom)];
}

function catalogSignature(bibles: BibleTranslationMeta[], quran: QuranTranslationMeta[]): string {
  return JSON.stringify({
    b: bibles.map((i) => [i.id, i.label, i.note, i.source, i.origin, i.sizeBytes, i.addedAt]),
    q: quran.map((i) => [i.id, i.label, i.shortLabel, i.note, i.source, i.origin, i.sizeBytes, i.addedAt]),
  });
}

function syncServerOwnership(
  serverBibles: BibleTranslationMeta[],
  serverQuran: QuranTranslationMeta[],
): void {
  setServerScriptureIds(
    serverBibles.map((item) => item.id),
    serverQuran.map((item) => item.id),
  );
}

export interface ImportLocalScriptureInput {
  collection: ScriptureCollection;
  id: string;
  label?: string;
  shortLabel?: string;
  note?: string;
  data: unknown;
}

interface ScriptureCatalogState {
  serverBibles: BibleTranslationMeta[];
  serverQuran: QuranTranslationMeta[];
  localBibles: BibleTranslationMeta[];
  localQuran: QuranTranslationMeta[];
  bibles: BibleTranslationMeta[];
  quran: QuranTranslationMeta[];
  localLoaded: boolean;
  serverLoaded: boolean;
  catalogVersion: number;
  hydrateLocal: () => Promise<void>;
  setServerCatalog: (payload: ScriptureCatalogPayload | null) => void;
  refreshServerCatalog: () => Promise<void>;
  importLocalScripture: (
    input: ImportLocalScriptureInput,
  ) => Promise<BibleTranslationMeta | QuranTranslationMeta>;
  updateLocalMeta: (
    collection: ScriptureCollection,
    id: string,
    patch: { label: string; shortLabel?: string; note: string },
  ) => Promise<void>;
  removeLocalTranslation: (collection: ScriptureCollection, id: string) => Promise<void>;
  reconcileActiveSelections: () => void;
}

let localHydratePromise: Promise<void> | null = null;

export const useScriptureCatalog = create<ScriptureCatalogState>((set, get) => ({
  serverBibles: [],
  serverQuran: [],
  localBibles: [],
  localQuran: [],
  bibles: [...BUILTIN_BIBLE_TRANSLATIONS],
  quran: [...BUILTIN_QURAN_TRANSLATIONS],
  localLoaded: false,
  serverLoaded: false,
  catalogVersion: 0,

  hydrateLocal: async () => {
    if (localHydratePromise) return localHydratePromise;
    localHydratePromise = (async () => {
      const local = await listLocalScriptures();
      const state = get();
      const bibles = mergeBibleCatalog(state.serverBibles, local.bibles);
      const quran = mergeQuranCatalog(state.serverQuran, local.quran);
      const changed = catalogSignature(bibles, quran) !== catalogSignature(state.bibles, state.quran);
      set({
        localBibles: local.bibles,
        localQuran: local.quran,
        bibles,
        quran,
        localLoaded: true,
        catalogVersion: changed ? state.catalogVersion + 1 : state.catalogVersion,
      });
      get().reconcileActiveSelections();
    })();
    return localHydratePromise;
  },

  setServerCatalog: (payload) => {
    const serverBibles = (payload?.bibles ?? []).filter(
      (item) => item && typeof item.id === "string" && !BUILTIN_BIBLE_IDS.has(item.id.toUpperCase()),
    );
    const serverQuran = (payload?.quran ?? []).filter(
      (item) => item && typeof item.id === "string" && !BUILTIN_QURAN_IDS.has(item.id.toUpperCase()),
    );
    syncServerOwnership(serverBibles, serverQuran);

    const state = get();
    const bibles = mergeBibleCatalog(serverBibles, state.localBibles);
    const quran = mergeQuranCatalog(serverQuran, state.localQuran);
    const changed = catalogSignature(bibles, quran) !== catalogSignature(state.bibles, state.quran);

    if (changed) {
      for (const item of serverBibles) dropBible(item.id);
      for (const item of serverQuran) dropQuran(item.id);
    }

    set({
      serverBibles,
      serverQuran,
      bibles,
      quran,
      serverLoaded: true,
      catalogVersion: changed ? state.catalogVersion + 1 : state.catalogVersion,
    });
    get().reconcileActiveSelections();
  },

  refreshServerCatalog: async () => {
    try {
      const response =
        (await fetchRemoteCatalog()) ??
        (await fetch("/api/scripture/catalog", { credentials: "include" }));
      if (!response.ok) return;
      const payload = (await response.json()) as ScriptureCatalogPayload;
      get().setServerCatalog(payload);
    } catch {
      // Ignore offline errors when refreshing server catalog
    }
  },

  importLocalScripture: async (input) => {
    const idUpper = normalizeTranslationId(input.id);
    if (!idUpper) {
      throw new Error(
        "Translation ID must be 1-24 uppercase letters, numbers, hyphens, or underscores.",
      );
    }
    if (isBuiltinScriptureId(input.collection, idUpper)) {
      throw new Error(`"${idUpper}" is a reserved built-in translation ID.`);
    }

    const now = Date.now();
    if (input.collection === "bibles") {
      const normalized = normalizeBibleJson(input.data, { id: idUpper });
      const sizeBytes = new Blob([JSON.stringify(normalized.data)]).size;
      const meta: BibleTranslationMeta = {
        id: normalized.id,
        label: (input.label?.trim() || normalized.label).slice(0, 80),
        note: (input.note?.trim() ?? normalized.note).slice(0, 300),
        source: "local",
        origin: "local",
        sizeBytes,
        verseCount: normalized.verseCount,
        addedAt: now,
      };
      await saveLocalBible(meta, normalized.data);
      dropBible(meta.id);

      const state = get();
      const nextLocal = [...state.localBibles.filter((item) => item.id !== meta.id), meta];
      const bibles = mergeBibleCatalog(state.serverBibles, nextLocal);
      set({
        localBibles: sortByLabel(nextLocal),
        bibles,
        localLoaded: true,
        catalogVersion: state.catalogVersion + 1,
      });
      return meta;
    }

    const normalized = normalizeQuranJson(input.data, { id: idUpper });
    const sizeBytes = new Blob([JSON.stringify(normalized.data)]).size;
    const meta: QuranTranslationMeta = {
      id: normalized.id,
      label: (input.label?.trim() || normalized.label).slice(0, 80),
      shortLabel: (input.shortLabel?.trim() || normalized.shortLabel).slice(0, 24),
      note: (input.note?.trim() ?? normalized.note).slice(0, 300),
      source: "local",
      origin: "local",
      sizeBytes,
      ayahCount: normalized.ayahCount,
      addedAt: now,
    };
    await saveLocalQuran(meta, normalized.data);
    dropQuran(meta.id);

    const state = get();
    const nextLocal = [...state.localQuran.filter((item) => item.id !== meta.id), meta];
    const quran = mergeQuranCatalog(state.serverQuran, nextLocal);
    set({
      localQuran: sortByLabel(nextLocal),
      quran,
      localLoaded: true,
      catalogVersion: state.catalogVersion + 1,
    });
    return meta;
  },

  updateLocalMeta: async (collection, id, patch) => {
    const idUpper = id.trim().toUpperCase();
    await updateLocalScriptureMeta(collection, idUpper, patch);
    const state = get();
    if (collection === "bibles") {
      const nextLocal = state.localBibles.map((item) =>
        item.id === idUpper
          ? {
              ...item,
              label: patch.label.trim().slice(0, 80),
              note: patch.note.trim().slice(0, 300),
            }
          : item,
      );
      set({
        localBibles: sortByLabel(nextLocal),
        bibles: mergeBibleCatalog(state.serverBibles, nextLocal),
        catalogVersion: state.catalogVersion + 1,
      });
    } else {
      const nextLocal = state.localQuran.map((item) =>
        item.id === idUpper
          ? {
              ...item,
              label: patch.label.trim().slice(0, 80),
              ...(patch.shortLabel !== undefined
                ? { shortLabel: patch.shortLabel.trim().slice(0, 24) }
                : {}),
              note: patch.note.trim().slice(0, 300),
            }
          : item,
      );
      set({
        localQuran: sortByLabel(nextLocal),
        quran: mergeQuranCatalog(state.serverQuran, nextLocal),
        catalogVersion: state.catalogVersion + 1,
      });
    }
  },

  removeLocalTranslation: async (collection, id) => {
    const idUpper = id.trim().toUpperCase();
    await deleteLocalScripture(collection, idUpper);
    if (collection === "bibles") {
      dropBible(idUpper);
      const state = get();
      const nextLocal = state.localBibles.filter((item) => item.id !== idUpper);
      set({
        localBibles: nextLocal,
        bibles: mergeBibleCatalog(state.serverBibles, nextLocal),
        catalogVersion: state.catalogVersion + 1,
      });
    } else {
      dropQuran(idUpper);
      const state = get();
      const nextLocal = state.localQuran.filter((item) => item.id !== idUpper);
      set({
        localQuran: nextLocal,
        quran: mergeQuranCatalog(state.serverQuran, nextLocal),
        catalogVersion: state.catalogVersion + 1,
      });
    }
    get().reconcileActiveSelections();
  },

  reconcileActiveSelections: () => {
    const state = get();
    if (!state.localLoaded || !state.serverLoaded) return;

    const bibleIds = new Set(state.bibles.map((item) => item.id));
    const quranIds = new Set(state.quran.map((item) => item.id));
    const stream = useStream.getState();

    if (!bibleIds.has(stream.translation)) {
      stream.setTranslation("WEB");
    }
    if (stream.compareBibleTranslation && !bibleIds.has(stream.compareBibleTranslation)) {
      stream.setCompareBibleTranslation(null);
    }
    if (!quranIds.has(stream.quranTranslation)) {
      // Update silently without forcing quranOpen = true
      useStream.setState({ quranTranslation: "ITANI" });
    }
  },
}));
