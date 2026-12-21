import { create } from "zustand";
import {
  createEmptyStudyData,
  createFreeformNoteKey,
  exportStudyJson,
  isFreeformNoteKey,
  mergeStudyData,
  parseStudyData,
  parseStudyKey,
  sanitizeNoteTitle,
  sanitizeStudyNoteReference,
  type HighlightColor,
  type StudyData,
  type StudyDeletedMap,
  type StudyNote,
  type StudyNoteReference,
} from "@/lib/study-data";

export const STUDY_STORAGE_KEY = "stream-of-time-study-v1";
export const STUDY_DRAFT_STORAGE_KEY = "stream-of-time-note-draft-v1";

export interface ActiveNoteDraft {
  key: string;
  mode: "new" | "edit";
  initialSnapshot: StudyNote | null;
  title: string;
  text: string;
  ref: StudyNoteReference | null;
  updatedAt: number;
}

function persistStudy(data: StudyData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STUDY_STORAGE_KEY, exportStudyJson(data));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function persistActiveDraft(draft: ActiveNoteDraft | null): void {
  if (typeof window === "undefined") return;
  try {
    if (draft) {
      window.localStorage.setItem(STUDY_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } else {
      window.localStorage.removeItem(STUDY_DRAFT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sanitizeSnapshot(raw: unknown, expectedKey: string): StudyNote | null {
  if (!isRecord(raw) || raw.key !== expectedKey || typeof raw.text !== "string") return null;
  const target = parseStudyKey(expectedKey);
  if (!target) return null;
  const title = sanitizeNoteTitle(raw.title);
  if (raw.text.trim().length === 0 && !title) return null;
  const updatedAt =
    typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0;
  const createdAt =
    typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt) && raw.createdAt > 0
      ? raw.createdAt
      : undefined;
  const ref = target.kind === "note" ? sanitizeStudyNoteReference(raw.ref) : undefined;
  return {
    key: expectedKey,
    text: raw.text,
    updatedAt,
    ...(title ? { title } : {}),
    ...(createdAt !== undefined ? { createdAt } : {}),
    ...(ref ? { ref } : {}),
  };
}

function readPersistedActiveDraft(): ActiveNoteDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const rawText = window.localStorage.getItem(STUDY_DRAFT_STORAGE_KEY);
    if (!rawText) return null;
    const raw = JSON.parse(rawText) as unknown;
    if (!isRecord(raw) || typeof raw.key !== "string") return null;
    const target = parseStudyKey(raw.key);
    if (!target) return null;
    const mode = raw.mode === "edit" ? "edit" : raw.mode === "new" ? "new" : null;
    if (!mode || (mode === "new" && target.kind !== "note")) return null;
    const title = typeof raw.title === "string" ? raw.title : "";
    const text = typeof raw.text === "string" ? raw.text : "";
    const ref =
      target.kind === "note" && raw.ref != null
        ? (sanitizeStudyNoteReference(raw.ref) ?? null)
        : null;
    const updatedAt =
      typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) && raw.updatedAt > 0
        ? raw.updatedAt
        : Date.now();
    const initialSnapshot =
      raw.initialSnapshot != null ? sanitizeSnapshot(raw.initialSnapshot, raw.key) : null;
    return {
      key: raw.key,
      mode,
      initialSnapshot,
      title,
      text,
      ref,
      updatedAt,
    };
  } catch {
    return null;
  }
}

type DeletedBucketName = keyof StudyDeletedMap;

function withTombstone(
  deleted: StudyDeletedMap | undefined,
  bucket: DeletedBucketName,
  key: string,
  timestamp: number,
): StudyDeletedMap {
  return {
    ...(deleted ?? {}),
    [bucket]: {
      ...(deleted?.[bucket] ?? {}),
      [key]: timestamp,
    },
  };
}

function withoutTombstone(
  deleted: StudyDeletedMap | undefined,
  bucket: DeletedBucketName,
  key: string,
): StudyDeletedMap | undefined {
  const bucketMap = deleted?.[bucket];
  if (!bucketMap || !(key in bucketMap)) return deleted;
  const nextBucket = { ...bucketMap };
  delete nextBucket[key];
  const nextDeleted: StudyDeletedMap = { ...(deleted ?? {}) };
  if (Object.keys(nextBucket).length === 0) {
    delete nextDeleted[bucket];
  } else {
    nextDeleted[bucket] = nextBucket;
  }
  return Object.keys(nextDeleted).length > 0 ? nextDeleted : undefined;
}

interface StudyState {
  data: StudyData;
  hydrated: boolean;
  localRevision: number;
  activeDraft: ActiveNoteDraft | null;
  studyDrawerOpen: boolean;
  hydrate: () => void;
  openStudyDrawer: () => void;
  closeStudyDrawer: () => void;
  setHighlight: (key: string, color: HighlightColor | null) => void;
  setHighlights: (keys: string[], color: HighlightColor | null) => void;
  toggleBookmark: (key: string) => void;
  setNote: (key: string, text: string) => void;
  saveNote: (input: {
    key: string;
    text: string;
    title?: string;
    ref?: StudyNoteReference | null;
    createdAt?: number;
  }) => StudyNote | null;
  deleteNote: (key: string) => void;
  openNewNoteEditor: (initial?: {
    title?: string;
    text?: string;
    ref?: StudyNoteReference | null;
  }) => ActiveNoteDraft;
  openEditNoteEditor: (key: string) => ActiveNoteDraft | null;
  updateActiveDraft: (patch: Partial<Pick<ActiveNoteDraft, "title" | "text" | "ref">>) => void;
  commitActiveDraft: (opts?: { close?: boolean }) => StudyNote | null;
  closeActiveDraft: () => void;
  discardActiveDraft: () => void;
  deleteActiveDraftNote: () => void;
  importData: (incoming: StudyData, mode: "merge" | "replace") => void;
  applySyncedData: (next: StudyData) => void;
  clearAll: () => void;
  resetLocalState: () => void;
}

export const useStudyStore = create<StudyState>((set, get) => ({
  data: createEmptyStudyData(),
  hydrated: false,
  localRevision: 0,
  activeDraft: null,
  studyDrawerOpen: false,

  openStudyDrawer: () => set({ studyDrawerOpen: true }),
  closeStudyDrawer: () => set({ studyDrawerOpen: false }),

  hydrate: () => {
    if (typeof window === "undefined") {
      set({ hydrated: true });
      return;
    }
    let nextData = createEmptyStudyData();
    try {
      const raw = window.localStorage.getItem(STUDY_STORAGE_KEY);
      if (raw) {
        const parsed = parseStudyData(raw);
        if (parsed) {
          nextData = parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }

    const recovered = readPersistedActiveDraft();
    if (recovered) {
      const trimmedTitle = sanitizeNoteTitle(recovered.title);
      if (recovered.text.trim().length > 0 || trimmedTitle) {
        const existing = nextData.notes[recovered.key];
        const deletedAt = nextData.deleted?.notes?.[recovered.key] ?? 0;
        if (recovered.updatedAt > Math.max(existing?.updatedAt ?? 0, deletedAt)) {
          const isFreeform = isFreeformNoteKey(recovered.key);
          const ref = isFreeform ? sanitizeStudyNoteReference(recovered.ref) : undefined;
          const createdAt =
            existing?.createdAt ??
            recovered.initialSnapshot?.createdAt ??
            (isFreeform ? recovered.updatedAt : undefined);
          const nextNotes = {
            ...nextData.notes,
            [recovered.key]: {
              key: recovered.key,
              text: recovered.text,
              updatedAt: recovered.updatedAt,
              ...(trimmedTitle ? { title: trimmedTitle } : {}),
              ...(createdAt !== undefined ? { createdAt } : {}),
              ...(ref ? { ref } : {}),
            },
          };
          const nextDeleted = withoutTombstone(nextData.deleted, "notes", recovered.key);
          nextData = {
            ...nextData,
            notes: nextNotes,
            ...(nextDeleted ? { deleted: nextDeleted } : {}),
          };
          if (!nextDeleted) delete nextData.deleted;
          persistStudy(nextData);
        }
      }
      persistActiveDraft(null);
    }

    set({ data: nextData, hydrated: true });
  },

  setHighlight: (key, color) => {
    const target = parseStudyKey(key);
    if (!target || target.kind === "note") return;
    const current = get().data;
    const nextHighlights = { ...current.highlights };
    const now = Date.now();
    let nextDeleted = current.deleted;
    if (color == null) {
      delete nextHighlights[key];
      nextDeleted = withTombstone(nextDeleted, "highlights", key, now);
    } else {
      nextHighlights[key] = { key, color, updatedAt: now };
      nextDeleted = withoutTombstone(nextDeleted, "highlights", key);
    }
    const nextData: StudyData = {
      ...current,
      highlights: nextHighlights,
      ...(nextDeleted ? { deleted: nextDeleted } : {}),
    };
    if (!nextDeleted) delete nextData.deleted;
    persistStudy(nextData);
    set((state) => ({ data: nextData, localRevision: state.localRevision + 1 }));
  },

  setHighlights: (keys, color) => {
    const validKeys = [...new Set(keys)].filter((key) => {
      const target = parseStudyKey(key);
      return Boolean(target && target.kind !== "note");
    });
    if (validKeys.length === 0) return;
    const current = get().data;
    const nextHighlights = { ...current.highlights };
    const now = Date.now();
    let nextDeleted = current.deleted;
    for (const key of validKeys) {
      if (color == null) {
        delete nextHighlights[key];
        nextDeleted = withTombstone(nextDeleted, "highlights", key, now);
      } else {
        nextHighlights[key] = { key, color, updatedAt: now };
        nextDeleted = withoutTombstone(nextDeleted, "highlights", key);
      }
    }
    const nextData: StudyData = {
      ...current,
      highlights: nextHighlights,
      ...(nextDeleted ? { deleted: nextDeleted } : {}),
    };
    if (!nextDeleted) delete nextData.deleted;
    persistStudy(nextData);
    set((state) => ({ data: nextData, localRevision: state.localRevision + 1 }));
  },

  toggleBookmark: (key) => {
    const target = parseStudyKey(key);
    if (!target || target.kind === "note") return;
    const current = get().data;
    const nextBookmarks = { ...current.bookmarks };
    const now = Date.now();
    let nextDeleted = current.deleted;
    if (nextBookmarks[key]) {
      delete nextBookmarks[key];
      nextDeleted = withTombstone(nextDeleted, "bookmarks", key, now);
    } else {
      nextBookmarks[key] = { key, createdAt: now };
      nextDeleted = withoutTombstone(nextDeleted, "bookmarks", key);
    }
    const nextData: StudyData = {
      ...current,
      bookmarks: nextBookmarks,
      ...(nextDeleted ? { deleted: nextDeleted } : {}),
    };
    if (!nextDeleted) delete nextData.deleted;
    persistStudy(nextData);
    set((state) => ({ data: nextData, localRevision: state.localRevision + 1 }));
  },

  setNote: (key, text) => {
    const target = parseStudyKey(key);
    if (!target) return;
    const current = get().data;
    const existing = current.notes[key];
    const nextNotes = { ...current.notes };
    const now = Math.max(Date.now(), (existing?.updatedAt ?? 0) + 1);
    let nextDeleted = current.deleted;
    if (text.trim().length === 0) {
      delete nextNotes[key];
      nextDeleted = withTombstone(nextDeleted, "notes", key, now);
    } else {
      nextNotes[key] = {
        key,
        text,
        updatedAt: now,
        ...(existing?.title ? { title: existing.title } : {}),
        ...(existing?.createdAt !== undefined ? { createdAt: existing.createdAt } : {}),
        ...(existing?.ref && target.kind === "note" ? { ref: existing.ref } : {}),
      };
      nextDeleted = withoutTombstone(nextDeleted, "notes", key);
    }
    const nextData: StudyData = {
      ...current,
      notes: nextNotes,
      ...(nextDeleted ? { deleted: nextDeleted } : {}),
    };
    if (!nextDeleted) delete nextData.deleted;
    persistStudy(nextData);
    set((state) => ({ data: nextData, localRevision: state.localRevision + 1 }));
  },

  saveNote: (input) => {
    const target = parseStudyKey(input.key);
    if (!target) return null;
    const title = sanitizeNoteTitle(input.title);
    const ref = target.kind === "note" ? sanitizeStudyNoteReference(input.ref) : undefined;
    if (input.text.trim().length === 0 && !title) {
      return null;
    }

    const current = get().data;
    const existing = current.notes[input.key];
    const now = Math.max(Date.now(), (existing?.updatedAt ?? 0) + 1);
    const createdAt =
      existing?.createdAt ?? input.createdAt ?? (target.kind === "note" ? now : undefined);

    const nextNote: StudyNote = {
      key: input.key,
      text: input.text,
      updatedAt: now,
      ...(title ? { title } : {}),
      ...(createdAt !== undefined ? { createdAt } : {}),
      ...(ref ? { ref } : {}),
    };

    const nextNotes = { ...current.notes, [input.key]: nextNote };
    const nextDeleted = withoutTombstone(current.deleted, "notes", input.key);
    const nextData: StudyData = {
      ...current,
      notes: nextNotes,
      ...(nextDeleted ? { deleted: nextDeleted } : {}),
    };
    if (!nextDeleted) delete nextData.deleted;
    persistStudy(nextData);
    set((state) => ({ data: nextData, localRevision: state.localRevision + 1 }));
    return nextNote;
  },

  deleteNote: (key) => {
    const current = get().data;
    if (!current.notes[key]) return;
    const nextNotes = { ...current.notes };
    delete nextNotes[key];
    const nextDeleted = withTombstone(current.deleted, "notes", key, Date.now());
    const nextData: StudyData = {
      ...current,
      notes: nextNotes,
      deleted: nextDeleted,
    };
    persistStudy(nextData);
    set((state) => ({ data: nextData, localRevision: state.localRevision + 1 }));
  },

  openNewNoteEditor: (initial) => {
    if (get().activeDraft) {
      get().commitActiveDraft({ close: false });
    }
    const sanitizedRef =
      initial?.ref != null ? (sanitizeStudyNoteReference(initial.ref) ?? null) : null;
    const draft: ActiveNoteDraft = {
      key: createFreeformNoteKey(),
      mode: "new",
      initialSnapshot: null,
      title: typeof initial?.title === "string" ? initial.title.slice(0, 160) : "",
      text: typeof initial?.text === "string" ? initial.text : "",
      ref: sanitizedRef,
      updatedAt: Date.now(),
    };
    persistActiveDraft(draft);
    set({ activeDraft: draft });
    return draft;
  },

  openEditNoteEditor: (key) => {
    const target = parseStudyKey(key);
    if (!target) return null;
    const existing = get().data.notes[key];
    if (!existing) return null;
    if (get().activeDraft) {
      get().commitActiveDraft({ close: false });
    }
    const snapshot: StudyNote = {
      ...existing,
      ...(existing.ref ? { ref: { ...existing.ref } } : {}),
    };
    const draft: ActiveNoteDraft = {
      key,
      mode: "edit",
      initialSnapshot: snapshot,
      title: existing.title ?? "",
      text: existing.text,
      ref: target.kind === "note" && existing.ref ? { ...existing.ref } : null,
      updatedAt: existing.updatedAt,
    };
    persistActiveDraft(draft);
    set({ activeDraft: draft });
    return draft;
  },

  updateActiveDraft: (patch) => {
    const current = get().activeDraft;
    if (!current) return;
    const next: ActiveNoteDraft = {
      ...current,
      ...patch,
      updatedAt: Date.now(),
    };
    persistActiveDraft(next);
    set({ activeDraft: next });
  },

  commitActiveDraft: (opts) => {
    const draft = get().activeDraft;
    if (!draft) return null;

    const trimmedTitle = sanitizeNoteTitle(draft.title);
    const hasContent = draft.text.trim().length > 0 || Boolean(trimmedTitle);
    const existing = get().data.notes[draft.key];
    const isFreeform = isFreeformNoteKey(draft.key);
    const sanitizedRef = isFreeform ? sanitizeStudyNoteReference(draft.ref) : undefined;

    let result: StudyNote | null = existing ?? null;
    if (hasContent) {
      const changed =
        !existing ||
        existing.text !== draft.text ||
        (existing.title ?? undefined) !== trimmedTitle ||
        JSON.stringify(existing.ref ?? null) !== JSON.stringify(sanitizedRef ?? null);

      if (changed) {
        result = get().saveNote({
          key: draft.key,
          text: draft.text,
          title: trimmedTitle,
          ref: sanitizedRef ?? null,
          createdAt: draft.initialSnapshot?.createdAt,
        });
      }
    }

    if (opts?.close) {
      persistActiveDraft(null);
      set({ activeDraft: null });
    }

    return result;
  },

  closeActiveDraft: () => {
    get().commitActiveDraft({ close: true });
  },

  discardActiveDraft: () => {
    const draft = get().activeDraft;
    if (!draft) return;
    persistActiveDraft(null);
    set({ activeDraft: null });

    if (draft.initialSnapshot === null) {
      if (get().data.notes[draft.key]) {
        get().deleteNote(draft.key);
      }
      return;
    }

    const snap = draft.initialSnapshot;
    const currentSaved = get().data.notes[draft.key];
    const differs =
      !currentSaved ||
      currentSaved.text !== snap.text ||
      (currentSaved.title ?? undefined) !== (snap.title ?? undefined) ||
      JSON.stringify(currentSaved.ref ?? null) !== JSON.stringify(snap.ref ?? null);

    if (differs) {
      get().saveNote({
        key: snap.key,
        text: snap.text,
        title: snap.title,
        ref: snap.ref ?? null,
        createdAt: snap.createdAt,
      });
    }
  },

  deleteActiveDraftNote: () => {
    const draft = get().activeDraft;
    if (!draft) return;
    persistActiveDraft(null);
    set({ activeDraft: null });
    get().deleteNote(draft.key);
  },

  importData: (incoming, mode) => {
    const current = get().data;
    let nextData: StudyData;
    if (mode === "merge") {
      nextData = mergeStudyData(current, incoming);
    } else {
      const now = Date.now();
      const delHighlights = { ...(current.deleted?.highlights ?? {}), ...(incoming.deleted?.highlights ?? {}) };
      for (const k of Object.keys(current.highlights)) {
        if (!incoming.highlights[k]) delHighlights[k] = Math.max(delHighlights[k] ?? 0, now);
      }
      for (const k of Object.keys(incoming.highlights)) {
        if ((delHighlights[k] ?? 0) <= incoming.highlights[k].updatedAt) delete delHighlights[k];
      }
      const delBookmarks = { ...(current.deleted?.bookmarks ?? {}), ...(incoming.deleted?.bookmarks ?? {}) };
      for (const k of Object.keys(current.bookmarks)) {
        if (!incoming.bookmarks[k]) delBookmarks[k] = Math.max(delBookmarks[k] ?? 0, now);
      }
      for (const k of Object.keys(incoming.bookmarks)) {
        if ((delBookmarks[k] ?? 0) <= incoming.bookmarks[k].createdAt) delete delBookmarks[k];
      }
      const delNotes = { ...(current.deleted?.notes ?? {}), ...(incoming.deleted?.notes ?? {}) };
      for (const k of Object.keys(current.notes)) {
        if (!incoming.notes[k]) delNotes[k] = Math.max(delNotes[k] ?? 0, now);
      }
      for (const k of Object.keys(incoming.notes)) {
        if ((delNotes[k] ?? 0) <= incoming.notes[k].updatedAt) delete delNotes[k];
      }
      const deleted: StudyDeletedMap = {};
      if (Object.keys(delHighlights).length > 0) deleted.highlights = delHighlights;
      if (Object.keys(delBookmarks).length > 0) deleted.bookmarks = delBookmarks;
      if (Object.keys(delNotes).length > 0) deleted.notes = delNotes;
      nextData = {
        ...incoming,
        ...(Object.keys(deleted).length > 0 ? { deleted } : {}),
      };
      if (Object.keys(deleted).length === 0) delete nextData.deleted;
    }
    persistStudy(nextData);
    set((state) => ({ data: nextData, localRevision: state.localRevision + 1 }));
  },

  applySyncedData: (next) => {
    persistStudy(next);
    set({ data: next });
  },

  clearAll: () => {
    const current = get().data;
    const now = Date.now();
    const delHighlights = { ...(current.deleted?.highlights ?? {}) };
    for (const k of Object.keys(current.highlights)) delHighlights[k] = now;
    const delBookmarks = { ...(current.deleted?.bookmarks ?? {}) };
    for (const k of Object.keys(current.bookmarks)) delBookmarks[k] = now;
    const delNotes = { ...(current.deleted?.notes ?? {}) };
    for (const k of Object.keys(current.notes)) delNotes[k] = now;
    const deleted: StudyDeletedMap = {};
    if (Object.keys(delHighlights).length > 0) deleted.highlights = delHighlights;
    if (Object.keys(delBookmarks).length > 0) deleted.bookmarks = delBookmarks;
    if (Object.keys(delNotes).length > 0) deleted.notes = delNotes;
    const empty: StudyData = {
      ...createEmptyStudyData(),
      ...(Object.keys(deleted).length > 0 ? { deleted } : {}),
    };
    persistStudy(empty);
    persistActiveDraft(null);
    set((state) => ({ data: empty, activeDraft: null, localRevision: state.localRevision + 1 }));
  },

  resetLocalState: () => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STUDY_STORAGE_KEY);
        window.localStorage.removeItem(STUDY_DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    set({ data: createEmptyStudyData(), activeDraft: null });
  },
}));
