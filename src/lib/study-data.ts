import { BOOKS } from "../data/books.ts";
import { SURAHS } from "../data/surahs.ts";
import { recordById } from "../data/timeline.ts";
import { formatSpan, formatYear } from "./years.ts";

export type StudyTargetKind = "bible" | "quran" | "record" | "note";
export type HighlightColor = "amber" | "sage" | "sky" | "rose";

export const HIGHLIGHT_COLORS: readonly { id: HighlightColor; label: string }[] = [
  { id: "amber", label: "Amber" },
  { id: "sage", label: "Sage" },
  { id: "sky", label: "Sky" },
  { id: "rose", label: "Rose" },
];

export interface StudyTarget {
  kind: StudyTargetKind;
  key: string;
  bookIndex?: number;
  chapter?: number;
  verse?: number;
  surah?: number;
  ayah?: number;
  recordId?: string;
  noteId?: string;
}

export type StudyNoteReference =
  | {
      kind: "bible";
      bookIndex: number;
      chapter: number;
      verse?: number;
      verseEnd?: number;
    }
  | {
      kind: "quran";
      surah: number;
      ayah?: number;
      ayahEnd?: number;
    }
  | {
      kind: "record";
      recordId: string;
    }
  | {
      kind: "year";
      year: number;
      label?: string;
    };

export interface StudyHighlight {
  key: string;
  color: HighlightColor;
  updatedAt: number;
}

export interface StudyBookmark {
  key: string;
  createdAt: number;
}

export interface StudyNote {
  key: string;
  text: string;
  updatedAt: number;
  title?: string;
  createdAt?: number;
  ref?: StudyNoteReference;
}

export interface StudyDeletedMap {
  highlights?: Record<string, number>;
  bookmarks?: Record<string, number>;
  notes?: Record<string, number>;
}

export interface StudyData {
  version: 1;
  highlights: Record<string, StudyHighlight>;
  bookmarks: Record<string, StudyBookmark>;
  notes: Record<string, StudyNote>;
  deleted?: StudyDeletedMap;
}

export const MAX_BIBLE_VERSE = 200;
export const MAX_STUDY_NOTE_LENGTH = 50_000;
export const MAX_STUDY_HIGHLIGHTS = 5_000;
export const MAX_STUDY_BOOKMARKS = 5_000;
export const MAX_STUDY_NOTES = 2_000;
export const MAX_STUDY_TOMBSTONES = 5_000;

const VALID_COLORS = new Set<string>(HIGHLIGHT_COLORS.map((c) => c.id));
const FREEFORM_NOTE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

export function bibleVerseKey(bookIndex: number, chapter: number, verse: number): string {
  return `bible:${bookIndex}:${chapter}:${verse}`;
}

export function quranAyahKey(surah: number, ayah: number): string {
  return `quran:${surah}:${ayah}`;
}

export function recordKey(recordId: string): string {
  return `record:${recordId}`;
}

export function freeformNoteKey(id: string): string {
  return `note:${id}`;
}

export function createFreeformNoteKey(): string {
  const id =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return freeformNoteKey(id);
}

export function isFreeformNoteKey(key: string): boolean {
  return parseStudyKey(key)?.kind === "note";
}

export function parseStudyKey(key: string): StudyTarget | null {
  if (typeof key !== "string" || !key) return null;

  if (key.startsWith("bible:")) {
    const parts = key.split(":");
    if (parts.length !== 4) return null;
    const bookIndex = Number(parts[1]);
    const chapter = Number(parts[2]);
    const verse = Number(parts[3]);
    if (
      !Number.isInteger(bookIndex) ||
      bookIndex < 0 ||
      bookIndex >= BOOKS.length ||
      !Number.isInteger(chapter) ||
      chapter < 1 ||
      chapter > BOOKS[bookIndex].chapters ||
      !Number.isInteger(verse) ||
      verse < 1 ||
      verse > MAX_BIBLE_VERSE
    ) {
      return null;
    }
    return { kind: "bible", key, bookIndex, chapter, verse };
  }

  if (key.startsWith("quran:")) {
    const parts = key.split(":");
    if (parts.length !== 3) return null;
    const surah = Number(parts[1]);
    const ayah = Number(parts[2]);
    if (
      !Number.isInteger(surah) ||
      surah < 1 ||
      surah > SURAHS.length ||
      !Number.isInteger(ayah) ||
      ayah < 1 ||
      ayah > SURAHS[surah - 1].ayahs
    ) {
      return null;
    }
    return { kind: "quran", key, surah, ayah };
  }

  if (key.startsWith("record:")) {
    const recordId = key.slice("record:".length);
    if (!recordId || !recordById(recordId)) return null;
    return { kind: "record", key, recordId };
  }

  if (key.startsWith("note:")) {
    const noteId = key.slice("note:".length);
    if (!FREEFORM_NOTE_ID_RE.test(noteId)) return null;
    return { kind: "note", key, noteId };
  }

  return null;
}

export function sanitizeNoteTitle(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().slice(0, 160);
  return trimmed.length > 0 ? trimmed : undefined;
}

export function sanitizeStudyNoteReference(raw: unknown): StudyNoteReference | undefined {
  if (!isPlainObject(raw) || typeof raw.kind !== "string") return undefined;

  if (raw.kind === "bible") {
    const bookIndex = raw.bookIndex;
    const chapter = raw.chapter;
    if (
      typeof bookIndex !== "number" ||
      !Number.isInteger(bookIndex) ||
      bookIndex < 0 ||
      bookIndex >= BOOKS.length ||
      typeof chapter !== "number" ||
      !Number.isInteger(chapter) ||
      chapter < 1 ||
      chapter > BOOKS[bookIndex].chapters
    ) {
      return undefined;
    }
    let verse: number | undefined;
    if (raw.verse !== undefined && raw.verse !== null) {
      if (
        typeof raw.verse !== "number" ||
        !Number.isInteger(raw.verse) ||
        raw.verse < 1 ||
        raw.verse > MAX_BIBLE_VERSE
      ) {
        return undefined;
      }
      verse = raw.verse;
    }
    let verseEnd: number | undefined;
    if (raw.verseEnd !== undefined && raw.verseEnd !== null) {
      if (
        verse === undefined ||
        typeof raw.verseEnd !== "number" ||
        !Number.isInteger(raw.verseEnd) ||
        raw.verseEnd < verse ||
        raw.verseEnd > MAX_BIBLE_VERSE
      ) {
        return undefined;
      }
      if (raw.verseEnd > verse) {
        verseEnd = raw.verseEnd;
      }
    }
    return {
      kind: "bible",
      bookIndex,
      chapter,
      ...(verse !== undefined ? { verse } : {}),
      ...(verseEnd !== undefined ? { verseEnd } : {}),
    };
  }

  if (raw.kind === "quran") {
    const surah = raw.surah;
    if (
      typeof surah !== "number" ||
      !Number.isInteger(surah) ||
      surah < 1 ||
      surah > SURAHS.length
    ) {
      return undefined;
    }
    const maxAyah = SURAHS[surah - 1].ayahs;
    let ayah: number | undefined;
    if (raw.ayah !== undefined && raw.ayah !== null) {
      if (
        typeof raw.ayah !== "number" ||
        !Number.isInteger(raw.ayah) ||
        raw.ayah < 1 ||
        raw.ayah > maxAyah
      ) {
        return undefined;
      }
      ayah = raw.ayah;
    }
    let ayahEnd: number | undefined;
    if (raw.ayahEnd !== undefined && raw.ayahEnd !== null) {
      if (
        ayah === undefined ||
        typeof raw.ayahEnd !== "number" ||
        !Number.isInteger(raw.ayahEnd) ||
        raw.ayahEnd < ayah ||
        raw.ayahEnd > maxAyah
      ) {
        return undefined;
      }
      if (raw.ayahEnd > ayah) {
        ayahEnd = raw.ayahEnd;
      }
    }
    return {
      kind: "quran",
      surah,
      ...(ayah !== undefined ? { ayah } : {}),
      ...(ayahEnd !== undefined ? { ayahEnd } : {}),
    };
  }

  if (raw.kind === "record") {
    if (typeof raw.recordId !== "string" || !raw.recordId || !recordById(raw.recordId)) {
      return undefined;
    }
    return { kind: "record", recordId: raw.recordId };
  }

  if (raw.kind === "year") {
    const year = raw.year;
    if (
      typeof year !== "number" ||
      !Number.isFinite(year) ||
      !Number.isInteger(year) ||
      year < -4004 ||
      year > 1900
    ) {
      return undefined;
    }
    const label =
      typeof raw.label === "string" && raw.label.trim().length > 0
        ? raw.label.trim().slice(0, 80)
        : undefined;
    return {
      kind: "year",
      year,
      ...(label ? { label } : {}),
    };
  }

  return undefined;
}

export function formatStudyNoteReference(ref: StudyNoteReference): string {
  if (ref.kind === "bible") {
    const base = `${BOOKS[ref.bookIndex].name} ${ref.chapter}`;
    if (ref.verse == null) return base;
    if (ref.verseEnd != null && ref.verseEnd > ref.verse) {
      return `${base}:${ref.verse}–${ref.verseEnd}`;
    }
    return `${base}:${ref.verse}`;
  }
  if (ref.kind === "quran") {
    const surahMeta = SURAHS[ref.surah - 1];
    if (ref.ayah == null) return `Surah ${surahMeta.name} (${ref.surah})`;
    if (ref.ayahEnd != null && ref.ayahEnd > ref.ayah) {
      return `Surah ${surahMeta.name} ${ref.surah}:${ref.ayah}–${ref.ayahEnd}`;
    }
    return `Surah ${surahMeta.name} ${ref.surah}:${ref.ayah}`;
  }
  if (ref.kind === "record") {
    return recordById(ref.recordId)?.name ?? ref.recordId;
  }
  return ref.label ? `${ref.label} (${formatYear(ref.year)})` : formatYear(ref.year);
}

function cleanTitleLine(rawLine: string): string {
  let line = rawLine.trim();
  line = line.replace(/^#+\s*/, "");
  line = line.replace(/^[-*+]\s+/, "");
  return line.trim();
}

export function deriveNoteTitle(text: string, fallback = "Untitled note"): string {
  for (const rawLine of text.split(/\r?\n/)) {
    const cleaned = cleanTitleLine(rawLine);
    if (!cleaned) continue;
    if (cleaned.length > 80) {
      return `${cleaned.slice(0, 79).trimEnd()}…`;
    }
    return cleaned;
  }
  return fallback;
}

export function getStudyNoteTitle(note: StudyNote, target?: StudyTarget | null): string {
  const explicit = note.title?.trim();
  if (explicit) return explicit;
  const resolved = target ?? parseStudyKey(note.key);
  if (resolved && resolved.kind !== "note") {
    return formatStudyTargetTitle(resolved);
  }
  return deriveNoteTitle(note.text);
}

export function getStudyNotePreview(note: StudyNote): string {
  if (note.title?.trim() || !note.key.startsWith("note:")) {
    return note.text.trim();
  }
  const lines = note.text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const cleaned = cleanTitleLine(lines[i]);
    if (!cleaned) continue;
    if (cleaned.length > 80) {
      return note.text.trim();
    }
    return lines.slice(i + 1).join("\n").trim();
  }
  return "";
}

export function formatStudyTargetTitle(target: StudyTarget): string {
  if (target.kind === "bible" && target.bookIndex != null && target.chapter != null && target.verse != null) {
    return `${BOOKS[target.bookIndex].name} ${target.chapter}:${target.verse}`;
  }
  if (target.kind === "quran" && target.surah != null && target.ayah != null) {
    return `Surah ${SURAHS[target.surah - 1].name} ${target.surah}:${target.ayah}`;
  }
  if (target.kind === "record" && target.recordId) {
    return recordById(target.recordId)?.name ?? target.recordId;
  }
  if (target.kind === "note") {
    return "Note";
  }
  return target.key;
}

export function createEmptyStudyData(): StudyData {
  return {
    version: 1,
    highlights: {},
    bookmarks: {},
    notes: {},
  };
}

export function countStudyItems(data: StudyData): number {
  const keys = new Set<string>([
    ...Object.keys(data.highlights),
    ...Object.keys(data.bookmarks),
    ...Object.keys(data.notes),
  ]);
  return keys.size;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseDeletedBucket(
  raw: unknown,
  opts?: { allowFreeform?: boolean },
): Record<string, number> {
  const result: Record<string, number> = {};
  if (!isPlainObject(raw)) return result;
  let count = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (count >= MAX_STUDY_TOMBSTONES) break;
    const target = parseStudyKey(key);
    if (!target || (!opts?.allowFreeform && target.kind === "note")) continue;
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      result[key] = value;
      count += 1;
    }
  }
  return result;
}

function compactDeleted(
  highlights: Record<string, number>,
  bookmarks: Record<string, number>,
  notes: Record<string, number>,
): StudyDeletedMap | undefined {
  const out: StudyDeletedMap = {};
  if (Object.keys(highlights).length > 0) out.highlights = highlights;
  if (Object.keys(bookmarks).length > 0) out.bookmarks = bookmarks;
  if (Object.keys(notes).length > 0) out.notes = notes;
  return Object.keys(out).length > 0 ? out : undefined;
}

export function parseStudyData(raw: unknown): StudyData | null {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!isPlainObject(parsed) || parsed.version !== 1) return null;

  const out = createEmptyStudyData();

  if (isPlainObject(parsed.highlights)) {
    let count = 0;
    for (const [key, entry] of Object.entries(parsed.highlights)) {
      if (count >= MAX_STUDY_HIGHLIGHTS) break;
      const target = parseStudyKey(key);
      if (!target || target.kind === "note" || !isPlainObject(entry)) continue;
      if (typeof entry.color !== "string" || !VALID_COLORS.has(entry.color)) continue;
      const updatedAt =
        typeof entry.updatedAt === "number" && Number.isFinite(entry.updatedAt)
          ? entry.updatedAt
          : 0;
      out.highlights[key] = { key, color: entry.color as HighlightColor, updatedAt };
      count += 1;
    }
  }

  if (isPlainObject(parsed.bookmarks)) {
    let count = 0;
    for (const [key, entry] of Object.entries(parsed.bookmarks)) {
      if (count >= MAX_STUDY_BOOKMARKS) break;
      const target = parseStudyKey(key);
      if (!target || target.kind === "note" || !isPlainObject(entry)) continue;
      const createdAt =
        typeof entry.createdAt === "number" && Number.isFinite(entry.createdAt)
          ? entry.createdAt
          : 0;
      out.bookmarks[key] = { key, createdAt };
      count += 1;
    }
  }

  if (isPlainObject(parsed.notes)) {
    let count = 0;
    for (const [key, entry] of Object.entries(parsed.notes)) {
      if (count >= MAX_STUDY_NOTES) break;
      const target = parseStudyKey(key);
      if (!target || !isPlainObject(entry)) continue;
      const text =
        typeof entry.text === "string" ? entry.text.slice(0, MAX_STUDY_NOTE_LENGTH) : "";
      const title = sanitizeNoteTitle(entry.title);
      if (text.trim().length === 0 && !title) continue;
      const updatedAt =
        typeof entry.updatedAt === "number" && Number.isFinite(entry.updatedAt)
          ? entry.updatedAt
          : 0;
      const createdAt =
        typeof entry.createdAt === "number" && Number.isFinite(entry.createdAt) && entry.createdAt > 0
          ? entry.createdAt
          : undefined;
      const ref = target.kind === "note" ? sanitizeStudyNoteReference(entry.ref) : undefined;
      out.notes[key] = {
        key,
        text,
        updatedAt,
        ...(title ? { title } : {}),
        ...(createdAt !== undefined ? { createdAt } : {}),
        ...(ref ? { ref } : {}),
      };
      count += 1;
    }
  }

  if (isPlainObject(parsed.deleted)) {
    const delHighlights = parseDeletedBucket(parsed.deleted.highlights, { allowFreeform: false });
    for (const [key, deletedAt] of Object.entries({ ...delHighlights })) {
      const active = out.highlights[key];
      if (active && active.updatedAt >= deletedAt) {
        delete delHighlights[key];
      } else if (active && deletedAt > active.updatedAt) {
        delete out.highlights[key];
      }
    }

    const delBookmarks = parseDeletedBucket(parsed.deleted.bookmarks, { allowFreeform: false });
    for (const [key, deletedAt] of Object.entries({ ...delBookmarks })) {
      const active = out.bookmarks[key];
      if (active && active.createdAt >= deletedAt) {
        delete delBookmarks[key];
      } else if (active && deletedAt > active.createdAt) {
        delete out.bookmarks[key];
      }
    }

    const delNotes = parseDeletedBucket(parsed.deleted.notes, { allowFreeform: true });
    for (const [key, deletedAt] of Object.entries({ ...delNotes })) {
      const active = out.notes[key];
      if (active && active.updatedAt >= deletedAt) {
        delete delNotes[key];
      } else if (active && deletedAt > active.updatedAt) {
        delete out.notes[key];
      }
    }

    const deleted = compactDeleted(delHighlights, delBookmarks, delNotes);
    if (deleted) {
      out.deleted = deleted;
    }
  }

  return out;
}

export function mergeStudyData(current: StudyData, incoming: StudyData): StudyData {
  const highlights: Record<string, StudyHighlight> = {};
  const delHighlights: Record<string, number> = {};
  const highlightKeys = new Set<string>([
    ...Object.keys(current.highlights),
    ...Object.keys(incoming.highlights),
    ...Object.keys(current.deleted?.highlights ?? {}),
    ...Object.keys(incoming.deleted?.highlights ?? {}),
  ]);
  for (const key of highlightKeys) {
    const cur = current.highlights[key];
    const inc = incoming.highlights[key];
    const bestActive =
      cur && inc ? (inc.updatedAt >= cur.updatedAt ? inc : cur) : (inc ?? cur);
    const bestDeletedAt = Math.max(
      current.deleted?.highlights?.[key] ?? 0,
      incoming.deleted?.highlights?.[key] ?? 0,
    );
    if (bestDeletedAt > (bestActive?.updatedAt ?? -1)) {
      delHighlights[key] = bestDeletedAt;
    } else if (bestActive) {
      highlights[key] = bestActive;
    }
  }

  const bookmarks: Record<string, StudyBookmark> = {};
  const delBookmarks: Record<string, number> = {};
  const bookmarkKeys = new Set<string>([
    ...Object.keys(current.bookmarks),
    ...Object.keys(incoming.bookmarks),
    ...Object.keys(current.deleted?.bookmarks ?? {}),
    ...Object.keys(incoming.deleted?.bookmarks ?? {}),
  ]);
  for (const key of bookmarkKeys) {
    const cur = current.bookmarks[key];
    const inc = incoming.bookmarks[key];
    const bestActive =
      cur && inc ? (inc.createdAt >= cur.createdAt ? inc : cur) : (inc ?? cur);
    const bestDeletedAt = Math.max(
      current.deleted?.bookmarks?.[key] ?? 0,
      incoming.deleted?.bookmarks?.[key] ?? 0,
    );
    if (bestDeletedAt > (bestActive?.createdAt ?? -1)) {
      delBookmarks[key] = bestDeletedAt;
    } else if (bestActive) {
      bookmarks[key] = bestActive;
    }
  }

  const notes: Record<string, StudyNote> = {};
  const delNotes: Record<string, number> = {};
  const noteKeys = new Set<string>([
    ...Object.keys(current.notes),
    ...Object.keys(incoming.notes),
    ...Object.keys(current.deleted?.notes ?? {}),
    ...Object.keys(incoming.deleted?.notes ?? {}),
  ]);
  for (const key of noteKeys) {
    const cur = current.notes[key];
    const inc = incoming.notes[key];
    const bestActive =
      cur && inc ? (inc.updatedAt >= cur.updatedAt ? inc : cur) : (inc ?? cur);
    const bestDeletedAt = Math.max(
      current.deleted?.notes?.[key] ?? 0,
      incoming.deleted?.notes?.[key] ?? 0,
    );
    if (bestDeletedAt > (bestActive?.updatedAt ?? -1)) {
      delNotes[key] = bestDeletedAt;
    } else if (bestActive) {
      notes[key] = bestActive;
    }
  }

  const deleted = compactDeleted(delHighlights, delBookmarks, delNotes);
  return {
    version: 1,
    highlights,
    bookmarks,
    notes,
    ...(deleted ? { deleted } : {}),
  };
}

export function exportStudyJson(data: StudyData): string {
  return JSON.stringify(data, null, 2);
}

export function exportStudyMarkdown(data: StudyData): string {
  const sections: string[] = ["# Stream of Time — Study Notes"];

  const bookmarks = Object.values(data.bookmarks).sort((a, b) => b.createdAt - a.createdAt);
  if (bookmarks.length > 0) {
    const lines = bookmarks.map((b) => {
      const target = parseStudyKey(b.key);
      const title = target ? formatStudyTargetTitle(target) : b.key;
      const kind = target ? target.kind.toUpperCase() : "ITEM";
      return `- **${title}** (${kind})`;
    });
    sections.push(`## Bookmarks\n\n${lines.join("\n")}`);
  }

  const notes = Object.values(data.notes).sort((a, b) => b.updatedAt - a.updatedAt);
  const freeformNotes = notes.filter((n) => parseStudyKey(n.key)?.kind === "note");
  const marginNotes = notes.filter((n) => parseStudyKey(n.key)?.kind !== "note");

  if (freeformNotes.length > 0) {
    const blocks = freeformNotes.map((n) => {
      const heading = getStudyNoteTitle(n);
      const parts: string[] = [`### ${heading}`];
      if (n.ref) {
        const refLabel =
          n.ref.kind === "record"
            ? (() => {
                const rec = recordById(n.ref.recordId);
                return rec
                  ? `${rec.name} (${formatSpan(rec.startYear, rec.endYear)})`
                  : formatStudyNoteReference(n.ref);
              })()
            : formatStudyNoteReference(n.ref);
        parts.push(`_Reference: ${refLabel}_`);
      }
      const body = n.text.trim();
      if (body) {
        parts.push(body);
      }
      return parts.join("\n\n");
    });
    sections.push(`## Notes\n\n${blocks.join("\n\n")}`);
  }

  if (marginNotes.length > 0) {
    const blocks = marginNotes.map((n) => {
      const target = parseStudyKey(n.key);
      const title = target ? formatStudyTargetTitle(target) : n.key;
      const rec = target?.kind === "record" && target.recordId ? recordById(target.recordId) : undefined;
      const heading = rec ? `${title} (${formatSpan(rec.startYear, rec.endYear)})` : title;
      const body = n.text.trim();
      const customTitle = n.title?.trim();
      if (customTitle && body) {
        return `### ${heading}\n\n**${customTitle}**\n\n${body}`;
      }
      if (customTitle) {
        return `### ${heading}\n\n**${customTitle}**`;
      }
      return `### ${heading}\n\n${body}`;
    });
    sections.push(`## Margin Notes\n\n${blocks.join("\n\n")}`);
  }

  const highlights = Object.values(data.highlights).sort((a, b) => b.updatedAt - a.updatedAt);
  if (highlights.length > 0) {
    const colorMap = new Map(HIGHLIGHT_COLORS.map((c) => [c.id, c.label]));
    const lines = highlights.map((h) => {
      const target = parseStudyKey(h.key);
      const title = target ? formatStudyTargetTitle(target) : h.key;
      const color = colorMap.get(h.color) ?? h.color;
      return `- **${title}** — *${color}*`;
    });
    sections.push(`## Highlights\n\n${lines.join("\n")}`);
  }

  if (sections.length === 1) {
    sections.push("_No bookmarks, notes, or highlights saved yet._");
  }

  return `${sections.join("\n\n")}\n`;
}
