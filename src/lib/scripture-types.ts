export type ScriptureCollection = "bibles" | "quran";

export type ScriptureSource = "builtin" | "server" | "local";

export type ScriptureOrigin = "builtin" | "upload" | "folder" | "local";

export interface BibleTranslationMeta {
  id: string;
  label: string;
  note: string;
  source: ScriptureSource;
  origin?: ScriptureOrigin;
  sizeBytes?: number;
  verseCount?: number;
  addedAt?: number;
  addedBy?: string | null;
}

export interface QuranTranslationMeta {
  id: string;
  label: string;
  shortLabel: string;
  note: string;
  source: ScriptureSource;
  origin?: ScriptureOrigin;
  sizeBytes?: number;
  ayahCount?: number;
  addedAt?: number;
  addedBy?: string | null;
}

export interface ScriptureCatalogPayload {
  bibles: BibleTranslationMeta[];
  quran: QuranTranslationMeta[];
}

export interface InvalidScriptureFile {
  collection: ScriptureCollection;
  filename: string;
  error: string;
}

export interface AdminScripturesView {
  bibles: BibleTranslationMeta[];
  quran: QuranTranslationMeta[];
  invalidFiles: InvalidScriptureFile[];
  customDir: string;
  maxUploadBytes: number;
}

export interface AdminScriptureUploadInput {
  collection: ScriptureCollection;
  id: string;
  label?: string;
  shortLabel?: string;
  note?: string;
  overwrite?: boolean;
  data: unknown;
}

export interface AdminScriptureUpdateInput {
  collection: ScriptureCollection;
  id: string;
  label: string;
  shortLabel?: string;
  note?: string;
}
