import { randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import type { PublicUser } from "../auth-types.ts";
import {
  MAX_SCRIPTURE_FILE_BYTES,
  getDefaultBibleMeta,
  getDefaultQuranMeta,
  isBuiltinScriptureId,
  normalizeBibleJson,
  normalizeQuranJson,
  normalizeTranslationId,
  parseScriptureJsonText,
} from "../scripture-import.ts";
import type {
  AdminScriptureUpdateInput,
  AdminScriptureUploadInput,
  AdminScripturesView,
  BibleTranslationMeta,
  InvalidScriptureFile,
  QuranTranslationMeta,
  ScriptureCatalogPayload,
  ScriptureCollection,
  ScriptureOrigin,
} from "../scripture-types.ts";
import { getEffectiveAccessConfig } from "./access-config.ts";
import { logActivity } from "./activity.ts";
import { authenticateRequest, corsHeaders, isHttpsRequest } from "./auth.ts";
import { AuthError, getBaseSecurityHeaders } from "./security.ts";

const BUILTIN_SCRIPTURE_ALLOWLIST: Record<ScriptureCollection, ReadonlySet<string>> = {
  bibles: new Set(["bsb", "web", "asv", "kjv"]),
  quran: new Set(["itani", "pickthall", "arabic"]),
};

const CUSTOM_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,23}$/;

export const BUILTIN_BIBLE_META: readonly BibleTranslationMeta[] = [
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

export const BUILTIN_QURAN_META: readonly QuranTranslationMeta[] = [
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

interface CachedScanEntry {
  mtimeMs: number;
  size: number;
  valid: boolean;
  alreadyCanonical: boolean;
  id: string;
  label: string;
  shortLabel?: string;
  note: string;
  itemCount: number;
  error?: string;
}

const scanCache = new Map<string, CachedScanEntry>();

export function clearScriptureScanCache(): void {
  scanCache.clear();
}

export function resolveScriptureRoot(): string {
  const configured = process.env.SCRIPTURE_DIR?.trim();
  if (configured) {
    return configured;
  }
  const cwdPath = join(process.cwd(), "scripture");
  if (existsSync(cwdPath)) {
    return cwdPath;
  }
  return fileURLToPath(new URL("../../../scripture", import.meta.url));
}

export function resolveCustomScriptureRoot(): string {
  const configured = process.env.CUSTOM_SCRIPTURE_DIR?.trim();
  if (configured) {
    return configured;
  }
  const dataDir = process.env.DATA_DIR?.trim();
  if (dataDir) {
    return join(dataDir, "scripture");
  }
  const dbPath = process.env.DATABASE_PATH?.trim();
  if (dbPath && dbPath !== ":memory:") {
    return join(dirname(dbPath), "scripture");
  }
  return join(process.cwd(), "data", "scripture");
}

function normalizeCollection(raw: string): ScriptureCollection | null {
  const col = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (col === "bibles" || col === "quran") return col;
  return null;
}

function resolveContainedCustomPath(
  collection: ScriptureCollection,
  slug: string,
  customRootDir: string,
): string {
  if (!CUSTOM_SLUG_RE.test(slug)) {
    throw new AuthError(404, "Scripture text not found.");
  }
  const baseDir = resolve(customRootDir, collection);
  const target = resolve(baseDir, `${slug}.json`);
  if (!target.startsWith(`${baseDir}${sep}`)) {
    throw new AuthError(404, "Scripture text not found.");
  }
  return target;
}

function findCustomFilePathOnDisk(
  collection: ScriptureCollection,
  slug: string,
  customRootDir: string,
): string | null {
  const exact = resolveContainedCustomPath(collection, slug, customRootDir);
  if (existsSync(exact)) {
    return exact;
  }
  const baseDir = resolve(customRootDir, collection);
  if (!existsSync(baseDir)) {
    return null;
  }
  const wanted = `${slug}.json`;
  let entries: string[];
  try {
    entries = readdirSync(baseDir);
  } catch {
    return null;
  }
  for (const entry of entries) {
    if (entry.toLowerCase() !== wanted) continue;
    const candidate = resolve(baseDir, entry);
    if (candidate.startsWith(`${baseDir}${sep}`) && existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function validateAndCacheFile(
  collection: ScriptureCollection,
  filePath: string,
  slug: string,
  fileSize: number,
  mtimeMs: number,
): CachedScanEntry {
  const cached = scanCache.get(filePath);
  if (cached && cached.size === fileSize && cached.mtimeMs === mtimeMs) {
    return cached;
  }

  if (fileSize > MAX_SCRIPTURE_FILE_BYTES) {
    const entry: CachedScanEntry = {
      mtimeMs,
      size: fileSize,
      valid: false,
      alreadyCanonical: false,
      id: slug.toUpperCase(),
      label: slug.toUpperCase(),
      note: "",
      itemCount: 0,
      error: `File exceeds ${Math.round(MAX_SCRIPTURE_FILE_BYTES / (1024 * 1024))} MB limit.`,
    };
    scanCache.set(filePath, entry);
    return entry;
  }

  try {
    const rawText = readFileSync(filePath, "utf8");
    const parsed = parseScriptureJsonText(rawText);
    const idUpper = slug.toUpperCase();
    if (collection === "bibles") {
      const normalized = normalizeBibleJson(parsed, { id: idUpper, filename: slug });
      const entry: CachedScanEntry = {
        mtimeMs,
        size: fileSize,
        valid: true,
        alreadyCanonical: normalized.alreadyCanonical,
        id: normalized.id,
        label: normalized.label,
        note: normalized.note,
        itemCount: normalized.verseCount,
      };
      scanCache.set(filePath, entry);
      return entry;
    } else {
      const normalized = normalizeQuranJson(parsed, { id: idUpper, filename: slug });
      const entry: CachedScanEntry = {
        mtimeMs,
        size: fileSize,
        valid: true,
        alreadyCanonical: normalized.alreadyCanonical,
        id: normalized.id,
        label: normalized.label,
        shortLabel: normalized.shortLabel,
        note: normalized.note,
        itemCount: normalized.ayahCount,
      };
      scanCache.set(filePath, entry);
      return entry;
    }
  } catch (error) {
    const entry: CachedScanEntry = {
      mtimeMs,
      size: fileSize,
      valid: false,
      alreadyCanonical: false,
      id: slug.toUpperCase(),
      label: slug.toUpperCase(),
      note: "",
      itemCount: 0,
      error: error instanceof Error ? error.message : "Invalid scripture JSON file.",
    };
    scanCache.set(filePath, entry);
    return entry;
  }
}

interface CustomScriptureDbRow {
  collection: string;
  id: string;
  label: string;
  short_label: string | null;
  note: string;
  origin: string;
  size_bytes: number;
  item_count: number;
  created_at: number;
  updated_at: number;
  added_by: string | null;
}

function readDbMetadataMap(db?: DatabaseSync): Map<string, CustomScriptureDbRow> {
  const map = new Map<string, CustomScriptureDbRow>();
  if (!db) return map;
  try {
    const rows = db
      .prepare(
        `SELECT collection, id, label, short_label, note, origin, size_bytes, item_count, created_at, updated_at, added_by
         FROM custom_scriptures`,
      )
      .all() as unknown as CustomScriptureDbRow[];
    for (const row of rows) {
      map.set(`${String(row.collection)}:${String(row.id).toUpperCase()}`, row);
    }
  } catch {
    // Table may not exist on older test DBs; safely treat as empty metadata
  }
  return map;
}

export interface ScanCustomScripturesResult {
  bibles: BibleTranslationMeta[];
  quran: QuranTranslationMeta[];
  invalidFiles: InvalidScriptureFile[];
  fileMap: Map<string, { filePath: string; alreadyCanonical: boolean; id: string }>;
}

export function scanCustomScriptures(
  db?: DatabaseSync,
  opts?: { customRootDir?: string; refresh?: boolean },
): ScanCustomScripturesResult {
  if (opts?.refresh) {
    clearScriptureScanCache();
  }
  const customRootDir = opts?.customRootDir ?? resolveCustomScriptureRoot();
  const dbRows = readDbMetadataMap(db);
  const bibles: BibleTranslationMeta[] = [];
  const quran: QuranTranslationMeta[] = [];
  const invalidFiles: InvalidScriptureFile[] = [];
  const fileMap = new Map<string, { filePath: string; alreadyCanonical: boolean; id: string }>();

  for (const collection of ["bibles", "quran"] as const) {
    const dir = join(customRootDir, collection);
    if (!existsSync(dir)) continue;

    let filenames: string[];
    try {
      filenames = readdirSync(dir);
    } catch {
      continue;
    }

    for (const filename of filenames) {
      if (!filename.toLowerCase().endsWith(".json")) continue;
      const stem = filename.slice(0, -5);
      const slug = stem.toLowerCase();
      if (!CUSTOM_SLUG_RE.test(slug)) {
        invalidFiles.push({
          collection,
          filename,
          error: "Filename stem must be 1-24 letters, numbers, hyphens, or underscores.",
        });
        continue;
      }

      const idUpper = slug.toUpperCase();
      if (isBuiltinScriptureId(collection, idUpper)) {
        // Silently skip built-in filenames so operators copying an entire scripture folder see no duplicates
        continue;
      }

      const baseDir = resolve(customRootDir, collection);
      const filePath = resolve(baseDir, filename);
      if (!filePath.startsWith(`${baseDir}${sep}`)) {
        continue;
      }
      let fileStat: ReturnType<typeof statSync>;
      try {
        fileStat = statSync(filePath);
      } catch {
        continue;
      }
      if (!fileStat.isFile()) continue;

      const scanned = validateAndCacheFile(
        collection,
        filePath,
        slug,
        fileStat.size,
        Math.trunc(fileStat.mtimeMs),
      );
      if (!scanned.valid) {
        invalidFiles.push({
          collection,
          filename,
          error: scanned.error ?? "Invalid scripture JSON file.",
        });
        continue;
      }

      const row = dbRows.get(`${collection}:${idUpper}`);
      const origin: ScriptureOrigin = row?.origin === "upload" ? "upload" : "folder";
      const addedAt = row ? Number(row.created_at) : Math.trunc(fileStat.mtimeMs);
      const addedBy = row?.added_by ? String(row.added_by) : null;

      fileMap.set(`${collection}:${idUpper}`, {
        filePath,
        alreadyCanonical: scanned.alreadyCanonical,
        id: idUpper,
      });

      if (collection === "bibles") {
        const defaults = getDefaultBibleMeta(idUpper, {
          label: scanned.label,
          note: scanned.note,
        });
        bibles.push({
          id: idUpper,
          label: row?.label ? String(row.label) : defaults.label,
          note: row ? String(row.note) : defaults.note,
          source: "server",
          origin,
          sizeBytes: fileStat.size,
          verseCount: scanned.itemCount,
          addedAt,
          addedBy,
        });
      } else {
        const defaults = getDefaultQuranMeta(idUpper, {
          label: scanned.label,
          shortLabel: scanned.shortLabel,
          note: scanned.note,
        });
        quran.push({
          id: idUpper,
          label: row?.label ? String(row.label) : defaults.label,
          shortLabel: row?.short_label ? String(row.short_label) : defaults.shortLabel,
          note: row ? String(row.note) : defaults.note,
          source: "server",
          origin,
          sizeBytes: fileStat.size,
          ayahCount: scanned.itemCount,
          addedAt,
          addedBy,
        });
      }
    }
  }

  bibles.sort((a, b) => a.label.localeCompare(b.label));
  quran.sort((a, b) => a.label.localeCompare(b.label));
  invalidFiles.sort((a, b) => a.filename.localeCompare(b.filename));

  return { bibles, quran, invalidFiles, fileMap };
}

export function getPublicScriptureCatalog(
  db?: DatabaseSync,
  opts?: { customRootDir?: string; includeCustom?: boolean },
): ScriptureCatalogPayload {
  const includeCustom = opts?.includeCustom !== false;
  if (!includeCustom) {
    return {
      bibles: BUILTIN_BIBLE_META.map((item) => ({ ...item })),
      quran: BUILTIN_QURAN_META.map((item) => ({ ...item })),
    };
  }
  const scanned = scanCustomScriptures(db, { customRootDir: opts?.customRootDir });
  return {
    bibles: [...BUILTIN_BIBLE_META.map((item) => ({ ...item })), ...scanned.bibles],
    quran: [...BUILTIN_QURAN_META.map((item) => ({ ...item })), ...scanned.quran],
  };
}

export function getAdminScripturesView(
  db: DatabaseSync,
  opts?: { customRootDir?: string; refresh?: boolean },
): AdminScripturesView {
  const customDir = opts?.customRootDir ?? resolveCustomScriptureRoot();
  const scanned = scanCustomScriptures(db, {
    customRootDir: customDir,
    refresh: opts?.refresh,
  });
  return {
    bibles: [...BUILTIN_BIBLE_META.map((item) => ({ ...item })), ...scanned.bibles],
    quran: [...BUILTIN_QURAN_META.map((item) => ({ ...item })), ...scanned.quran],
    invalidFiles: scanned.invalidFiles,
    customDir,
    maxUploadBytes: MAX_SCRIPTURE_FILE_BYTES,
  };
}

export function resolveScriptureFilePath(
  collection: string,
  id: string,
  rootDir = resolveScriptureRoot(),
  customRootDir = resolveCustomScriptureRoot(),
): string {
  const col = normalizeCollection(collection);
  if (!col) {
    throw new AuthError(404, "Scripture text not found.");
  }

  const normalizedId =
    typeof id === "string" ? id.trim().toLowerCase().replace(/\.json$/, "") : "";
  if (!normalizedId || !CUSTOM_SLUG_RE.test(normalizedId)) {
    throw new AuthError(404, "Scripture text not found.");
  }

  if (BUILTIN_SCRIPTURE_ALLOWLIST[col].has(normalizedId)) {
    return join(rootDir, col, `${normalizedId}.json`);
  }

  if (isBuiltinScriptureId(col, normalizedId.toUpperCase())) {
    throw new AuthError(404, "Scripture text not found.");
  }

  const candidate = findCustomFilePathOnDisk(col, normalizedId, customRootDir);
  if (!candidate) {
    throw new AuthError(404, "Scripture text not found.");
  }
  return candidate;
}

export function authorizeScriptureRequest(db: DatabaseSync, request: Request): PublicUser | null {
  const authHeader = request.headers.get("authorization");
  const hasBearer = Boolean(authHeader && authHeader.toLowerCase().startsWith("bearer "));
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (!hasBearer && secFetchSite === "cross-site") {
    throw new AuthError(403, "Cross-site request blocked.", "CSRF_BLOCKED");
  }

  const access = getEffectiveAccessConfig(db).config;
  if (access.requireLogin) {
    const user = authenticateRequest(db, request);
    if (!user) {
      throw new AuthError(401, "Sign in to access scripture texts.");
    }
    return user;
  }

  return null;
}

function matchesIfNoneMatch(headerValue: string | null, etag: string): boolean {
  if (!headerValue) return false;
  for (const rawCandidate of headerValue.split(",")) {
    const cleaned = rawCandidate.trim().replace(/^W\//i, "");
    if (cleaned === "*" || cleaned === etag) {
      return true;
    }
  }
  return false;
}

export interface ServeScriptureOptions {
  bundledRootDir?: string;
  customRootDir?: string;
  db?: DatabaseSync;
}

export async function serveScriptureResponse(
  request: Request,
  collection: string,
  id: string,
  options?: string | ServeScriptureOptions,
): Promise<Response> {
  const opts: ServeScriptureOptions =
    typeof options === "string" ? { bundledRootDir: options } : (options ?? {});
  const bundledRootDir = opts.bundledRootDir ?? resolveScriptureRoot();
  const customRootDir = opts.customRootDir ?? resolveCustomScriptureRoot();

  const col = normalizeCollection(collection);
  if (!col) {
    throw new AuthError(404, "Scripture text not found.");
  }
  const normalizedId =
    typeof id === "string" ? id.trim().toLowerCase().replace(/\.json$/, "") : "";
  if (!normalizedId || !CUSTOM_SLUG_RE.test(normalizedId)) {
    throw new AuthError(404, "Scripture text not found.");
  }

  const isBuiltin = BUILTIN_SCRIPTURE_ALLOWLIST[col].has(normalizedId);
  if (!isBuiltin && isBuiltinScriptureId(col, normalizedId.toUpperCase())) {
    throw new AuthError(404, "Scripture text not found.");
  }

  const filePath = isBuiltin
    ? join(bundledRootDir, col, `${normalizedId}.json`)
    : findCustomFilePathOnDisk(col, normalizedId, customRootDir);
  if (!filePath) {
    throw new AuthError(404, "Scripture text not found.");
  }

  let fileStat: Awaited<ReturnType<typeof stat>>;
  try {
    fileStat = await stat(filePath);
  } catch {
    throw new AuthError(404, "Scripture text not found.");
  }
  if (!fileStat.isFile()) {
    throw new AuthError(404, "Scripture text not found.");
  }

  if (isBuiltin) {
    const etag = `"${fileStat.size.toString(16)}-${Math.trunc(fileStat.mtimeMs).toString(16)}"`;
    const headers = new Headers({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-cache",
      ETag: etag,
      ...getBaseSecurityHeaders(isHttpsRequest(request)),
      ...corsHeaders(request),
      Vary: "Cookie, Authorization, Origin",
    });

    if (matchesIfNoneMatch(request.headers.get("if-none-match"), etag)) {
      return new Response(null, { status: 304, headers });
    }

    const bytes = await readFile(filePath);
    return new Response(bytes, { status: 200, headers });
  }

  const scanned = validateAndCacheFile(
    col,
    filePath,
    normalizedId,
    fileStat.size,
    Math.trunc(fileStat.mtimeMs),
  );
  if (!scanned.valid) {
    throw new AuthError(404, "Scripture text not found.");
  }

  const etag = scanned.alreadyCanonical
    ? `"${fileStat.size.toString(16)}-${Math.trunc(fileStat.mtimeMs).toString(16)}"`
    : `"${fileStat.size.toString(16)}-${Math.trunc(fileStat.mtimeMs).toString(16)}-norm"`;
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "private, no-cache",
    ETag: etag,
    ...getBaseSecurityHeaders(isHttpsRequest(request)),
    ...corsHeaders(request),
    Vary: "Cookie, Authorization, Origin",
  });

  if (matchesIfNoneMatch(request.headers.get("if-none-match"), etag)) {
    return new Response(null, { status: 304, headers });
  }

  if (scanned.alreadyCanonical) {
    const bytes = await readFile(filePath);
    return new Response(bytes, { status: 200, headers });
  }

  const rawText = await readFile(filePath, "utf8");
  const parsed = parseScriptureJsonText(rawText);
  const idUpper = normalizedId.toUpperCase();
  const normalizedData =
    col === "bibles"
      ? normalizeBibleJson(parsed, { id: idUpper, filename: normalizedId }).data
      : normalizeQuranJson(parsed, { id: idUpper, filename: normalizedId }).data;
  return new Response(JSON.stringify(normalizedData), { status: 200, headers });
}

function validateMetaLabel(raw: unknown, fallback: string): string {
  const cleaned = typeof raw === "string" ? raw.trim() : "";
  const finalLabel = cleaned || fallback;
  if (finalLabel.length < 1 || finalLabel.length > 80) {
    throw new AuthError(400, "Label must be between 1 and 80 characters.");
  }
  return finalLabel;
}

function validateMetaNote(raw: unknown, fallback: string): string {
  const cleaned = typeof raw === "string" ? raw.trim() : fallback;
  if (cleaned.length > 300) {
    throw new AuthError(400, "Note must be 300 characters or fewer.");
  }
  return cleaned;
}

function validateShortLabel(raw: unknown, fallback: string): string {
  const cleaned = typeof raw === "string" ? raw.trim() : "";
  const finalShort = cleaned || fallback;
  if (finalShort.length < 1 || finalShort.length > 24) {
    throw new AuthError(400, "Short label must be between 1 and 24 characters.");
  }
  return finalShort;
}

export function saveAdminCustomScripture(
  db: DatabaseSync,
  actor: PublicUser,
  input: AdminScriptureUploadInput,
  opts?: { customRootDir?: string },
): BibleTranslationMeta | QuranTranslationMeta {
  const col = normalizeCollection(input.collection);
  if (!col) {
    throw new AuthError(400, 'Collection must be "bibles" or "quran".');
  }

  const idUpper = normalizeTranslationId(typeof input.id === "string" ? input.id : "");
  if (!idUpper || !CUSTOM_SLUG_RE.test(idUpper.toLowerCase())) {
    throw new AuthError(
      400,
      "Translation ID must be 1-24 uppercase letters, numbers, hyphens, or underscores.",
    );
  }
  if (isBuiltinScriptureId(col, idUpper)) {
    throw new AuthError(400, `"${idUpper}" is a reserved built-in translation ID.`);
  }
  if (input.data === undefined || input.data === null) {
    throw new AuthError(400, "Scripture JSON data is required.");
  }

  const customRootDir = opts?.customRootDir ?? resolveCustomScriptureRoot();
  const slug = idUpper.toLowerCase();
  const filePath = resolveContainedCustomPath(col, slug, customRootDir);
  const existingPath = findCustomFilePathOnDisk(col, slug, customRootDir);

  if (existingPath && !input.overwrite) {
    throw new AuthError(
      409,
      `A custom ${col === "bibles" ? "Bible" : "Quran"} translation with ID "${idUpper}" already exists. Enable replace to overwrite it.`,
    );
  }

  let serialized: string;
  let label: string;
  let shortLabel: string | null = null;
  let note: string;
  let itemCount: number;

  try {
    if (col === "bibles") {
      const normalized = normalizeBibleJson(input.data, { id: idUpper });
      serialized = JSON.stringify(normalized.data);
      label = validateMetaLabel(input.label, normalized.label);
      note = validateMetaNote(input.note, normalized.note);
      itemCount = normalized.verseCount;
    } else {
      const normalized = normalizeQuranJson(input.data, { id: idUpper });
      serialized = JSON.stringify(normalized.data);
      label = validateMetaLabel(input.label, normalized.label);
      shortLabel = validateShortLabel(input.shortLabel, normalized.shortLabel);
      note = validateMetaNote(input.note, normalized.note);
      itemCount = normalized.ayahCount;
    }
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError(
      400,
      error instanceof Error ? error.message : "Invalid scripture JSON format.",
    );
  }

  const sizeBytes = Buffer.byteLength(serialized, "utf8");
  if (sizeBytes > MAX_SCRIPTURE_FILE_BYTES) {
    throw new AuthError(
      413,
      `Normalized JSON exceeds the ${Math.round(MAX_SCRIPTURE_FILE_BYTES / (1024 * 1024))} MB limit.`,
    );
  }

  const targetDir = dirname(filePath);
  mkdirSync(targetDir, { recursive: true });
  const tmpPath = `${filePath}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    writeFileSync(tmpPath, serialized, { encoding: "utf8", mode: 0o644 });
    renameSync(tmpPath, filePath);
  } catch (error) {
    try {
      unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }

  if (existingPath && existingPath !== filePath && existsSync(existingPath)) {
    try {
      unlinkSync(existingPath);
    } catch {
      // Ignore cleanup errors for differently-cased duplicate
    }
    scanCache.delete(existingPath);
  }
  scanCache.delete(filePath);
  const now = Date.now();
  db.prepare(
    `INSERT INTO custom_scriptures
       (collection, id, label, short_label, note, origin, size_bytes, item_count, created_at, updated_at, added_by)
     VALUES (?, ?, ?, ?, ?, 'upload', ?, ?, ?, ?, ?)
     ON CONFLICT(collection, id) DO UPDATE SET
       label = excluded.label,
       short_label = excluded.short_label,
       note = excluded.note,
       origin = 'upload',
       size_bytes = excluded.size_bytes,
       item_count = excluded.item_count,
       updated_at = excluded.updated_at,
       added_by = excluded.added_by`,
  ).run(col, idUpper, label, shortLabel, note, sizeBytes, itemCount, now, now, actor.username);

  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_scripture_add",
    detail: `Uploaded ${col === "bibles" ? "Bible" : "Quran"} translation ${idUpper} (${label})`,
    meta: { collection: col, id: idUpper, sizeBytes, itemCount, overwrite: Boolean(input.overwrite) },
  });

  if (col === "bibles") {
    return {
      id: idUpper,
      label,
      note,
      source: "server",
      origin: "upload",
      sizeBytes,
      verseCount: itemCount,
      addedAt: now,
      addedBy: actor.username,
    };
  }
  return {
    id: idUpper,
    label,
    shortLabel: shortLabel ?? idUpper,
    note,
    source: "server",
    origin: "upload",
    sizeBytes,
    ayahCount: itemCount,
    addedAt: now,
    addedBy: actor.username,
  };
}

export function updateAdminCustomScripture(
  db: DatabaseSync,
  actor: PublicUser,
  input: AdminScriptureUpdateInput,
  opts?: { customRootDir?: string },
): BibleTranslationMeta | QuranTranslationMeta {
  const col = normalizeCollection(input.collection);
  if (!col) {
    throw new AuthError(400, 'Collection must be "bibles" or "quran".');
  }
  const idUpper = normalizeTranslationId(typeof input.id === "string" ? input.id : "");
  if (!idUpper || !CUSTOM_SLUG_RE.test(idUpper.toLowerCase())) {
    throw new AuthError(400, "Invalid translation ID.");
  }
  if (isBuiltinScriptureId(col, idUpper)) {
    throw new AuthError(400, "Built-in translations cannot be edited.");
  }

  const customRootDir = opts?.customRootDir ?? resolveCustomScriptureRoot();
  const slug = idUpper.toLowerCase();
  const filePath = findCustomFilePathOnDisk(col, slug, customRootDir);
  if (!filePath) {
    throw new AuthError(404, `Custom translation "${idUpper}" was not found on disk.`);
  }

  const fileStat = statSync(filePath);
  const scanned = validateAndCacheFile(
    col,
    filePath,
    slug,
    fileStat.size,
    Math.trunc(fileStat.mtimeMs),
  );
  if (!scanned.valid) {
    throw new AuthError(400, scanned.error ?? "Scripture file on disk is invalid.");
  }

  const existingRow = db
    .prepare(
      `SELECT origin, created_at, added_by, short_label FROM custom_scriptures WHERE collection = ? AND id = ? LIMIT 1`,
    )
    .get(col, idUpper) as
    | { origin: string; created_at: number; added_by: string | null; short_label: string | null }
    | undefined;

  const origin: ScriptureOrigin = existingRow?.origin === "upload" ? "upload" : "folder";
  const now = Date.now();
  const createdAt = existingRow ? Number(existingRow.created_at) : Math.trunc(fileStat.mtimeMs);
  const addedBy = existingRow?.added_by ? String(existingRow.added_by) : actor.username;

  const label = validateMetaLabel(input.label, scanned.label);
  const note = validateMetaNote(input.note, scanned.note);
  const shortLabel =
    col === "quran"
      ? validateShortLabel(input.shortLabel, existingRow?.short_label ?? scanned.shortLabel ?? idUpper)
      : null;

  db.prepare(
    `INSERT INTO custom_scriptures
       (collection, id, label, short_label, note, origin, size_bytes, item_count, created_at, updated_at, added_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(collection, id) DO UPDATE SET
       label = excluded.label,
       short_label = excluded.short_label,
       note = excluded.note,
       size_bytes = excluded.size_bytes,
       item_count = excluded.item_count,
       updated_at = excluded.updated_at`,
  ).run(col, idUpper, label, shortLabel, note, origin, fileStat.size, scanned.itemCount, createdAt, now, addedBy);

  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_scripture_update",
    detail: `Updated ${col === "bibles" ? "Bible" : "Quran"} translation ${idUpper} metadata`,
    meta: { collection: col, id: idUpper, label },
  });

  if (col === "bibles") {
    return {
      id: idUpper,
      label,
      note,
      source: "server",
      origin,
      sizeBytes: fileStat.size,
      verseCount: scanned.itemCount,
      addedAt: createdAt,
      addedBy,
    };
  }
  return {
    id: idUpper,
    label,
    shortLabel: shortLabel ?? idUpper,
    note,
    source: "server",
    origin,
    sizeBytes: fileStat.size,
    ayahCount: scanned.itemCount,
    addedAt: createdAt,
    addedBy,
  };
}

export function deleteAdminCustomScripture(
  db: DatabaseSync,
  actor: PublicUser,
  collection: string,
  id: string,
  opts?: { customRootDir?: string },
): void {
  const col = normalizeCollection(collection);
  if (!col) {
    throw new AuthError(400, 'Collection must be "bibles" or "quran".');
  }
  const idUpper = normalizeTranslationId(typeof id === "string" ? id : "");
  if (!idUpper || !CUSTOM_SLUG_RE.test(idUpper.toLowerCase())) {
    throw new AuthError(400, "Invalid translation ID.");
  }
  if (isBuiltinScriptureId(col, idUpper)) {
    throw new AuthError(400, "Built-in translations cannot be deleted.");
  }

  const customRootDir = opts?.customRootDir ?? resolveCustomScriptureRoot();
  const slug = idUpper.toLowerCase();
  const filePath = findCustomFilePathOnDisk(col, slug, customRootDir);

  let deletedFile = false;
  if (filePath && existsSync(filePath)) {
    unlinkSync(filePath);
    scanCache.delete(filePath);
    deletedFile = true;
  }

  const result = db
    .prepare("DELETE FROM custom_scriptures WHERE collection = ? AND id = ?")
    .run(col, idUpper);
  const deletedRow = Number(result.changes || 0) > 0;

  if (!deletedFile && !deletedRow) {
    throw new AuthError(404, `Custom translation "${idUpper}" not found.`);
  }

  logActivity(db, {
    userId: actor.id,
    username: actor.username,
    action: "admin_scripture_delete",
    detail: `Removed ${col === "bibles" ? "Bible" : "Quran"} translation ${idUpper}`,
    meta: { collection: col, id: idUpper },
  });
}
