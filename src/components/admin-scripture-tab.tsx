import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Edit3,
  FolderOpen,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  deleteAdminScripture,
  fetchAdminScriptures,
  updateAdminScripture,
  uploadAdminScripture,
} from "@/lib/ai-client";
import { dropBible } from "@/lib/bible/load";
import { dropQuran } from "@/lib/quran/load";
import {
  MAX_SCRIPTURE_FILE_BYTES,
  detectScriptureCollection,
  formatByteSize,
  getDefaultBibleMeta,
  getDefaultQuranMeta,
  isBuiltinScriptureId,
  isValidCustomTranslationId,
  normalizeBibleJson,
  normalizeQuranJson,
  normalizeTranslationId,
  parseScriptureJsonText,
} from "@/lib/scripture-import";
import { useScriptureCatalog } from "@/lib/scripture-store";
import type {
  AdminScripturesView,
  BibleTranslationMeta,
  QuranTranslationMeta,
  ScriptureCollection,
} from "@/lib/scripture-types";
import { useRovingGroup } from "@/lib/use-roving-group";

interface ParsedPreview {
  collection: ScriptureCollection;
  id: string;
  count: number;
  sizeBytes: number;
  canonicalData: unknown;
}

const MAX_CLIENT_RAW_BYTES = 25 * 1024 * 1024;
const COLLECTIONS: readonly ScriptureCollection[] = ["bibles", "quran"];

export function AdminScriptureTab() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [view, setView] = useState<AdminScripturesView | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [collection, setCollection] = useState<ScriptureCollection>("bibles");
  const [filename, setFilename] = useState("");
  const [rawParsed, setRawParsed] = useState<unknown>(null);
  const [rawSizeBytes, setRawSizeBytes] = useState(0);
  const [parseError, setParseError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [idDraft, setIdDraft] = useState("");
  const [labelDraft, setLabelDraft] = useState("");
  const [shortLabelDraft, setShortLabelDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [overwrite, setOverwrite] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editShortLabel, setEditShortLabel] = useState("");
  const [editNote, setEditNote] = useState("");
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadList = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const next = await fetchAdminScriptures({ refresh });
      setView(next);
      useScriptureCatalog.getState().setServerCatalog({
        bibles: next.bibles,
        quran: next.quran,
      });
      if (refresh) {
        setNotice("Rescanned server scripture folders.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scripture translations.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadList(false);
  }, [loadList]);

  const normalizedId = useMemo(() => normalizeTranslationId(idDraft), [idDraft]);
  const isBuiltinCollision = normalizedId
    ? isBuiltinScriptureId(collection, normalizedId)
    : false;
  const existingCustomCollision = useMemo(() => {
    if (!view || !normalizedId) return false;
    const list = collection === "bibles" ? view.bibles : view.quran;
    return list.some((item) => item.source === "server" && item.id === normalizedId);
  }, [view, collection, normalizedId]);

  function validateParsed(
    data: unknown,
    targetCollection: ScriptureCollection,
    targetFilename: string,
    preserveMeta = false,
  ) {
    setParseError(null);
    setError(null);
    try {
      if (targetCollection === "bibles") {
        const result = normalizeBibleJson(data, { filename: targetFilename || undefined });
        const sizeBytes = new Blob([JSON.stringify(result.data)]).size;
        setPreview({
          collection: "bibles",
          id: result.id,
          count: result.verseCount,
          sizeBytes,
          canonicalData: result.data,
        });
        if (!preserveMeta) {
          setIdDraft(result.id);
          setLabelDraft(result.label);
          setShortLabelDraft("");
          setNoteDraft(result.note);
        }
      } else {
        const result = normalizeQuranJson(data, { filename: targetFilename || undefined });
        const sizeBytes = new Blob([JSON.stringify(result.data)]).size;
        setPreview({
          collection: "quran",
          id: result.id,
          count: result.ayahCount,
          sizeBytes,
          canonicalData: result.data,
        });
        if (!preserveMeta) {
          setIdDraft(result.id);
          setLabelDraft(result.label);
          setShortLabelDraft(result.shortLabel);
          setNoteDraft(result.note);
        }
      }
    } catch (err) {
      setPreview(null);
      setParseError(err instanceof Error ? err.message : "Could not validate JSON file.");
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setNotice(null);
    setError(null);
    setParseError(null);
    setPreview(null);
    if (!file) {
      setRawParsed(null);
      setFilename("");
      setRawSizeBytes(0);
      return;
    }
    if (file.size > MAX_CLIENT_RAW_BYTES) {
      setParseError(
        `File is ${formatByteSize(file.size)}, exceeding the ${Math.round(MAX_CLIENT_RAW_BYTES / (1024 * 1024))} MB limit.`,
      );
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseScriptureJsonText(text);
      const detected = detectScriptureCollection(parsed) ?? collection;
      setCollection(detected);
      setFilename(file.name);
      setRawParsed(parsed);
      setRawSizeBytes(file.size);
      validateParsed(parsed, detected, file.name);
    } catch (err) {
      setRawParsed(null);
      setParseError(err instanceof Error ? err.message : "Could not read JSON file.");
    }
  }

  function handleCollectionToggle(next: ScriptureCollection) {
    setCollection(next);
    setError(null);
    setNotice(null);
    if (rawParsed) {
      validateParsed(rawParsed, next, filename);
    } else if (normalizedId) {
      if (next === "bibles") {
        const meta = getDefaultBibleMeta(normalizedId);
        setLabelDraft(meta.label);
        setShortLabelDraft("");
        setNoteDraft(meta.note);
      } else {
        const meta = getDefaultQuranMeta(normalizedId);
        setLabelDraft(meta.label);
        setShortLabelDraft(meta.shortLabel);
        setNoteDraft(meta.note);
      }
    }
  }

  const collectionRadio = useRovingGroup(COLLECTIONS, collection, handleCollectionToggle);

  async function handleUpload(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!preview || !rawParsed) {
      setError("Choose a valid Bible or Quran JSON file first.");
      return;
    }
    if (!isValidCustomTranslationId(collection, normalizedId)) {
      setError(
        isBuiltinCollision
          ? `"${normalizedId}" is a reserved built-in translation ID.`
          : "Translation ID must be 1-24 uppercase letters, numbers, hyphens, or underscores.",
      );
      return;
    }
    if (preview.sizeBytes > (view?.maxUploadBytes ?? MAX_SCRIPTURE_FILE_BYTES)) {
      setError(
        `Normalized JSON is ${formatByteSize(preview.sizeBytes)}, above the server upload limit.`,
      );
      return;
    }

    setUploading(true);
    try {
      const res = await uploadAdminScripture({
        collection,
        id: normalizedId,
        label: labelDraft.trim() || undefined,
        shortLabel: collection === "quran" ? shortLabelDraft.trim() || undefined : undefined,
        note: noteDraft.trim(),
        overwrite,
        data: preview.canonicalData,
      });
      if (collection === "bibles") dropBible(res.item.id);
      else dropQuran(res.item.id);
      setView(res.view);
      useScriptureCatalog.getState().setServerCatalog(res.catalog);
      setNotice(`Published ${res.item.label} (${res.item.id}) for all users.`);
      setRawParsed(null);
      setPreview(null);
      setFilename("");
      setRawSizeBytes(0);
      setIdDraft("");
      setLabelDraft("");
      setShortLabelDraft("");
      setNoteDraft("");
      setOverwrite(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload translation.");
    } finally {
      setUploading(false);
    }
  }

  function startEdit(
    col: ScriptureCollection,
    item: BibleTranslationMeta | QuranTranslationMeta,
  ) {
    setEditingKey(`${col}:${item.id}`);
    setConfirmDeleteKey(null);
    setEditLabel(item.label);
    setEditShortLabel(col === "quran" ? (item as QuranTranslationMeta).shortLabel : "");
    setEditNote(item.note);
    setError(null);
    setNotice(null);
  }

  async function handleSaveEdit(col: ScriptureCollection, id: string) {
    const key = `${col}:${id}`;
    if (!editLabel.trim()) {
      setError("Label cannot be empty.");
      return;
    }
    setBusyKey(key);
    setError(null);
    try {
      const res = await updateAdminScripture({
        collection: col,
        id,
        label: editLabel.trim(),
        ...(col === "quran" ? { shortLabel: editShortLabel.trim() || undefined } : {}),
        note: editNote.trim(),
      });
      setView(res.view);
      useScriptureCatalog.getState().setServerCatalog(res.catalog);
      setEditingKey(null);
      setNotice(`Updated metadata for ${id}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update translation metadata.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDelete(col: ScriptureCollection, id: string) {
    const key = `${col}:${id}`;
    setBusyKey(key);
    setError(null);
    try {
      const res = await deleteAdminScripture(col, id);
      if (col === "bibles") dropBible(id);
      else dropQuran(id);
      setView(res.view);
      useScriptureCatalog.getState().setServerCatalog(res.catalog);
      setConfirmDeleteKey(null);
      setNotice(`Deleted custom translation ${id} from server.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete translation.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {loading && !view ? (
        <p className="text-sm text-fg-muted">Loading server scripture library…</p>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-inset/60 px-4 py-3 text-xs">
            <div className="flex min-w-0 items-start gap-2">
              <FolderOpen className="mt-1 size-4 shrink-0 text-accent" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <p className="font-semibold text-fg">Drop-in Server Folders</p>
                <p className="break-all font-mono text-xs text-fg-soft">
                  {view?.customDir ?? "/app/data/scripture"}/bibles/ &amp;{" "}
                  {view?.customDir ?? "/app/data/scripture"}/quran/
                </p>
                <p className="text-xs text-fg-muted">
                  On Unraid, drop <code>.json</code> files directly into{" "}
                  <code className="rounded bg-surface px-1 py-1">
                    /mnt/user/appdata/stream-of-time/scripture/
                  </code>{" "}
                  (e.g., <code>esv.json</code>, <code>nlt.json</code>, <code>clear.json</code>,{" "}
                  <code>sahih.json</code>) or upload below. Built-in filenames are skipped
                  automatically.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void loadList(true)}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium text-fg hover:bg-inset disabled:opacity-50 desk:min-h-9"
            >
              <RefreshCw
                className={`size-4 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Rescan Folder</span>
            </button>
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-accent/50 bg-highlight/60 px-3 py-2 text-xs text-accent"
            >
              <AlertCircle className="mt-1 size-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}
          {notice ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border border-border bg-inset px-3 py-2 text-xs text-fg-soft"
            >
              {notice}
            </div>
          ) : null}

          <form
            onSubmit={handleUpload}
            className="space-y-3 rounded-xl border border-border bg-canvas/50 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                Upload Server-Wide Translation
              </h3>
              <div
                role="radiogroup"
                aria-label="Target scripture collection"
                className="inline-flex rounded-lg border border-border bg-surface p-1"
              >
                {(
                  [
                    { id: "bibles", label: "Bible" },
                    { id: "quran", label: "Quran" },
                  ] as const
                ).map((item, idx) => {
                  const active = collection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleCollectionToggle(item.id)}
                      {...collectionRadio.getItemProps(item.id, idx)}
                      className={`min-h-11 rounded-md px-3 text-xs font-semibold transition-colors desk:min-h-9 ${
                        active ? "bg-fg text-fg-inverse" : "text-fg-soft hover:text-fg"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-scripture-file"
                className="block text-xs font-medium text-fg-soft"
              >
                JSON file (canonical or auto-converted format, max{" "}
                {Math.round((view?.maxUploadBytes ?? MAX_SCRIPTURE_FILE_BYTES) / (1024 * 1024))}{" "}
                MB)
              </label>
              <input
                ref={fileInputRef}
                id="admin-scripture-file"
                type="file"
                accept=".json,application/json"
                onChange={(event) => void handleFileChange(event)}
                className="mt-2 block min-h-11 w-full cursor-pointer rounded-lg border border-border bg-surface px-3 py-2 text-xs text-fg file:mr-3 file:rounded-md file:border-0 file:bg-inset file:px-3 file:py-1 file:text-xs file:font-semibold file:text-fg hover:file:bg-subtle/70"
              />
            </div>

            {parseError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-accent/50 bg-highlight/60 px-3 py-2 text-xs text-accent"
              >
                <AlertCircle className="mt-1 size-4 shrink-0" aria-hidden="true" />
                <span>{parseError}</span>
              </div>
            ) : null}

            {preview ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-fg"
              >
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    Validated:{" "}
                    {preview.collection === "bibles"
                      ? `Bible · 66 books · ${preview.count.toLocaleString()} verses`
                      : `Quran · 114 surahs · ${preview.count.toLocaleString()} ayahs`}{" "}
                    · {formatByteSize(preview.sizeBytes)}
                  </p>
                  {rawSizeBytes > 0 && rawSizeBytes !== preview.sizeBytes ? (
                    <p className="text-xs text-fg-muted">
                      Will upload compact canonical JSON ({formatByteSize(preview.sizeBytes)} vs{" "}
                      {formatByteSize(rawSizeBytes)} source).
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="grid gap-3 medium:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-scripture-id"
                  className="block text-xs font-medium text-fg-soft"
                >
                  Translation ID
                </label>
                <input
                  id="admin-scripture-id"
                  type="text"
                  value={idDraft}
                  onChange={(event) => setIdDraft(event.target.value)}
                  aria-describedby={isBuiltinCollision ? "admin-scripture-id-error" : undefined}
                  aria-invalid={isBuiltinCollision || undefined}
                  placeholder={collection === "bibles" ? "ESV" : "CLEAR"}
                  maxLength={24}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 font-mono text-base text-fg uppercase placeholder:text-fg-muted desk:min-h-10 desk:text-sm"
                />
                {isBuiltinCollision ? (
                  <p
                    id="admin-scripture-id-error"
                    role="alert"
                    className="mt-1 text-xs text-accent"
                  >
                    Conflicts with a reserved built-in translation ID.
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="admin-scripture-label"
                  className="block text-xs font-medium text-fg-soft"
                >
                  Display label
                </label>
                <input
                  id="admin-scripture-label"
                  type="text"
                  value={labelDraft}
                  onChange={(event) => setLabelDraft(event.target.value)}
                  placeholder={
                    collection === "bibles" ? "ESV" : "The Clear Quran (Dr. Mustafa Khattab)"
                  }
                  maxLength={80}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:min-h-10 desk:text-sm"
                />
              </div>

              {collection === "quran" ? (
                <div>
                  <label
                    htmlFor="admin-scripture-short"
                    className="block text-xs font-medium text-fg-soft"
                  >
                    Short label (top bar)
                  </label>
                  <input
                    id="admin-scripture-short"
                    type="text"
                    value={shortLabelDraft}
                    onChange={(event) => setShortLabelDraft(event.target.value)}
                    placeholder="Clear"
                    maxLength={24}
                    className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:min-h-10 desk:text-sm"
                  />
                </div>
              ) : null}

              <div className={collection === "quran" ? "" : "medium:col-span-2"}>
                <label
                  htmlFor="admin-scripture-note"
                  className="block text-xs font-medium text-fg-soft"
                >
                  Attribution / note
                </label>
                <input
                  id="admin-scripture-note"
                  type="text"
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value)}
                  placeholder="Optional license or copyright notice shown in reader footer"
                  maxLength={300}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-fg placeholder:text-fg-muted desk:min-h-10 desk:text-sm"
                />
              </div>
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs text-fg desk:min-h-9">
              <input
                type="checkbox"
                checked={overwrite}
                onChange={(event) => setOverwrite(event.target.checked)}
                className="size-4 accent-current"
              />
              <span>
                Replace existing custom translation if ID already exists
                {existingCustomCollision ? ` (${normalizedId} currently exists)` : ""}
              </span>
            </label>

            <button
              type="submit"
              disabled={!preview || uploading || isBuiltinCollision || !normalizedId}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent hover:opacity-95 disabled:opacity-50"
            >
              <Upload className="size-4" aria-hidden="true" />
              <span>{uploading ? "Uploading…" : "Upload to Server"}</span>
            </button>
          </form>

          {view && view.invalidFiles.length > 0 ? (
            <section className="space-y-2 rounded-xl border border-accent/40 bg-highlight/30 p-4">
              <h3 className="text-xs font-semibold tracking-wide text-accent uppercase">
                Folder Diagnostics ({view.invalidFiles.length} skipped)
              </h3>
              <ul className="space-y-2 text-xs text-fg">
                {view.invalidFiles.map((bad) => (
                  <li
                    key={`${bad.collection}:${bad.filename}`}
                    className="rounded-md border border-border bg-surface px-3 py-2"
                  >
                    <span className="font-mono font-semibold">
                      {bad.collection}/{bad.filename}
                    </span>
                    <span className="text-fg-muted"> — {bad.error}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {view ? (
            <div className="space-y-4">
              {(
                [
                  { col: "bibles" as const, title: "Bible Translations", items: view.bibles },
                  { col: "quran" as const, title: "Quran Translations", items: view.quran },
                ] as const
              ).map(({ col, title, items }) => (
                <section key={col} className="space-y-2">
                  <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                    {title} ({items.length})
                  </h3>
                  <div className="space-y-2">
                    {items.map((item) => {
                      const key = `${col}:${item.id}`;
                      const isCustom = item.source === "server";
                      const isEditing = editingKey === key;
                      const isConfirming = confirmDeleteKey === key;
                      const countLabel =
                        col === "bibles"
                          ? (item as BibleTranslationMeta).verseCount
                            ? `${(item as BibleTranslationMeta).verseCount!.toLocaleString()} verses`
                            : null
                          : (item as QuranTranslationMeta).ayahCount
                            ? `${(item as QuranTranslationMeta).ayahCount!.toLocaleString()} ayahs`
                            : null;

                      return (
                        <article
                          key={key}
                          data-admin-scripture-item={key}
                          className="space-y-2 rounded-xl border border-border bg-inset/50 p-3"
                        >
                          {isEditing ? (
                            <div className="space-y-2">
                              <div className="grid gap-2 medium:grid-cols-2">
                                <input
                                  type="text"
                                  aria-label={`Display label for ${item.id}`}
                                  value={editLabel}
                                  onChange={(e) => setEditLabel(e.target.value)}
                                  maxLength={80}
                                  placeholder="Display label"
                                  className="min-h-11 rounded-md border border-border bg-surface px-3 py-2 text-base text-fg desk:min-h-10 desk:text-sm"
                                />
                                {col === "quran" ? (
                                  <input
                                    type="text"
                                    aria-label={`Short label for ${item.id}`}
                                    value={editShortLabel}
                                    onChange={(e) => setEditShortLabel(e.target.value)}
                                    maxLength={24}
                                    placeholder="Short label"
                                    className="min-h-11 rounded-md border border-border bg-surface px-3 py-2 text-base text-fg desk:min-h-10 desk:text-sm"
                                  />
                                ) : null}
                              </div>
                              <input
                                type="text"
                                aria-label={`Attribution note for ${item.id}`}
                                value={editNote}
                                onChange={(e) => setEditNote(e.target.value)}
                                maxLength={300}
                                placeholder="Attribution / note"
                                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 py-2 text-base text-fg desk:min-h-10 desk:text-sm"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busyKey === key}
                                  aria-label={`Save metadata for ${item.label}`}
                                  onClick={() => void handleSaveEdit(col, item.id)}
                                  className="inline-flex min-h-11 items-center gap-1 rounded-md bg-accent-solid px-3 text-xs font-semibold text-on-accent disabled:opacity-50 desk:min-h-9"
                                >
                                  <Check className="size-4" aria-hidden="true" />
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingKey(null)}
                                  className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-3 text-xs text-fg hover:bg-inset desk:min-h-9"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-fg">
                                    {item.label}
                                  </span>
                                  <span className="rounded bg-surface px-2 py-1 font-mono text-xs font-semibold text-fg-muted">
                                    {item.id}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-1 text-xs font-semibold ${
                                      isCustom
                                        ? "border border-accent/40 bg-highlight/40 text-accent"
                                        : "border border-border bg-surface text-fg-muted"
                                    }`}
                                  >
                                    {item.origin === "upload"
                                      ? "Uploaded"
                                      : item.origin === "folder"
                                        ? "Drop-in Folder"
                                        : "Built-in"}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-fg-muted">
                                  {[
                                    countLabel,
                                    item.sizeBytes ? formatByteSize(item.sizeBytes) : null,
                                    item.addedBy ? `added by @${item.addedBy}` : null,
                                    item.note || null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                              </div>

                              {isCustom ? (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    aria-label={`Edit ${item.label}`}
                                    onClick={() => startEdit(col, item)}
                                    className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs text-fg hover:bg-inset desk:min-h-9"
                                  >
                                    <Edit3 className="size-4" aria-hidden="true" />
                                    Edit
                                  </button>
                                  {isConfirming ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={busyKey === key}
                                        aria-label={`Confirm delete ${item.label}`}
                                        onClick={() => void handleDelete(col, item.id)}
                                        className="inline-flex min-h-11 items-center rounded-md bg-accent-solid px-3 text-xs font-semibold text-on-accent disabled:opacity-50 desk:min-h-9"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(null)}
                                        className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-3 text-xs text-fg desk:min-h-9"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Delete ${item.label}`}
                                      onClick={() => setConfirmDeleteKey(key)}
                                      className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs text-accent hover:bg-highlight/50 desk:min-h-9"
                                    >
                                      <Trash2 className="size-4" aria-hidden="true" />
                                      Delete
                                    </button>
                                  )}
                                </div>
                              ) : null}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
