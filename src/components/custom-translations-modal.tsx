import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Edit3,
  HardDrive,
  Shield,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAuthStore } from "@/lib/auth-store";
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
  BibleTranslationMeta,
  QuranTranslationMeta,
  ScriptureCollection,
} from "@/lib/scripture-types";
import { useStream } from "@/lib/store";

export interface CustomTranslationsModalProps {
  onClose: () => void;
  initialCollection?: ScriptureCollection;
  onOpenAdminScripture?: () => void;
}

interface ParsedPreview {
  collection: ScriptureCollection;
  suggestedId: string;
  label: string;
  shortLabel?: string;
  note: string;
  count: number;
  sizeBytes: number;
  canonicalData: unknown;
}

const MAX_CLIENT_RAW_BYTES = 25 * 1024 * 1024;

export function CustomTranslationsModal({
  onClose,
  initialCollection = "bibles",
  onOpenAdminScripture,
}: CustomTranslationsModalProps) {
  const user = useAuthStore((state) => state.user);
  const localBibles = useScriptureCatalog((state) => state.localBibles);
  const localQuran = useScriptureCatalog((state) => state.localQuran);
  const serverBibles = useScriptureCatalog((state) => state.serverBibles);
  const serverQuran = useScriptureCatalog((state) => state.serverQuran);
  const importLocalScripture = useScriptureCatalog((state) => state.importLocalScripture);
  const updateLocalMeta = useScriptureCatalog((state) => state.updateLocalMeta);
  const removeLocalTranslation = useScriptureCatalog((state) => state.removeLocalTranslation);
  const setTranslation = useStream((state) => state.setTranslation);
  const setQuranTranslation = useStream((state) => state.setQuranTranslation);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [collection, setCollection] = useState<ScriptureCollection>(initialCollection);
  const [filename, setFilename] = useState("");
  const [rawParsed, setRawParsed] = useState<unknown>(null);
  const [rawSizeBytes, setRawSizeBytes] = useState(0);
  const [parseError, setParseError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParsedPreview | null>(null);

  const [idDraft, setIdDraft] = useState("");
  const [labelDraft, setLabelDraft] = useState("");
  const [shortLabelDraft, setShortLabelDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [switchAfter, setSwitchAfter] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editShortLabel, setEditShortLabel] = useState("");
  const [editNote, setEditNote] = useState("");
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const serverBibleIds = useMemo(
    () => new Set(serverBibles.map((item) => item.id.toUpperCase())),
    [serverBibles],
  );
  const serverQuranIds = useMemo(
    () => new Set(serverQuran.map((item) => item.id.toUpperCase())),
    [serverQuran],
  );

  const normalizedId = useMemo(() => normalizeTranslationId(idDraft), [idDraft]);
  const isBuiltinCollision = normalizedId
    ? isBuiltinScriptureId(collection, normalizedId)
    : false;
  const isLocalOverwrite = useMemo(() => {
    if (!normalizedId) return false;
    return collection === "bibles"
      ? localBibles.some((item) => item.id === normalizedId)
      : localQuran.some((item) => item.id === normalizedId);
  }, [collection, normalizedId, localBibles, localQuran]);
  const isServerShadowed = useMemo(() => {
    if (!normalizedId) return false;
    return collection === "bibles"
      ? serverBibleIds.has(normalizedId)
      : serverQuranIds.has(normalizedId);
  }, [collection, normalizedId, serverBibleIds, serverQuranIds]);

  function validateParsedPayload(
    data: unknown,
    targetCollection: ScriptureCollection,
    targetFilename: string,
    targetIdHint?: string,
    preserveMeta = false,
  ) {
    setParseError(null);
    setSaveError(null);
    try {
      if (targetCollection === "bibles") {
        const result = normalizeBibleJson(data, {
          id: targetIdHint || undefined,
          filename: targetFilename || undefined,
        });
        const sizeBytes = new Blob([JSON.stringify(result.data)]).size;
        setPreview({
          collection: "bibles",
          suggestedId: result.id,
          label: result.label,
          note: result.note,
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
        const result = normalizeQuranJson(data, {
          id: targetIdHint || undefined,
          filename: targetFilename || undefined,
        });
        const sizeBytes = new Blob([JSON.stringify(result.data)]).size;
        setPreview({
          collection: "quran",
          suggestedId: result.id,
          label: result.label,
          shortLabel: result.shortLabel,
          note: result.note,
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
    } catch (error) {
      setPreview(null);
      setParseError(error instanceof Error ? error.message : "Could not validate JSON file.");
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setNotice(null);
    setSaveError(null);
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
      validateParsedPayload(parsed, detected, file.name);
    } catch (error) {
      setRawParsed(null);
      setParseError(error instanceof Error ? error.message : "Could not read JSON file.");
    }
  }

  function handleSwitchCollection(next: ScriptureCollection) {
    setCollection(next);
    setSaveError(null);
    setNotice(null);
    if (rawParsed) {
      validateParsedPayload(rawParsed, next, filename);
    } else if (normalizedId) {
      if (next === "bibles") {
        const meta = getDefaultBibleMeta(normalizedId);
        setLabelDraft(meta.label);
        setNoteDraft(meta.note);
        setShortLabelDraft("");
      } else {
        const meta = getDefaultQuranMeta(normalizedId);
        setLabelDraft(meta.label);
        setShortLabelDraft(meta.shortLabel);
        setNoteDraft(meta.note);
      }
    }
  }

  async function handleImport(event: React.FormEvent) {
    event.preventDefault();
    setSaveError(null);
    setNotice(null);
    if (!preview || !rawParsed) {
      setSaveError("Choose a valid Bible or Quran JSON file first.");
      return;
    }
    if (!isValidCustomTranslationId(collection, normalizedId)) {
      setSaveError(
        isBuiltinCollision
          ? `"${normalizedId}" is a built-in translation ID. Choose a different ID.`
          : "Translation ID must be 1-24 uppercase letters, numbers, hyphens, or underscores.",
      );
      return;
    }
    if (preview.sizeBytes > MAX_SCRIPTURE_FILE_BYTES) {
      setSaveError(
        `Normalized JSON is ${formatByteSize(preview.sizeBytes)}, above the ${Math.round(MAX_SCRIPTURE_FILE_BYTES / (1024 * 1024))} MB storage limit.`,
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await importLocalScripture({
        collection,
        id: normalizedId,
        label: labelDraft.trim() || undefined,
        shortLabel: collection === "quran" ? shortLabelDraft.trim() || undefined : undefined,
        note: noteDraft.trim(),
        data: preview.canonicalData,
      });
      if (switchAfter) {
        if (collection === "bibles") setTranslation(saved.id);
        else setQuranTranslation(saved.id);
      }
      setNotice(
        `Saved ${saved.label} (${saved.id}) privately on this device.${
          isServerShadowed
            ? " Note: a server-wide translation currently shares this ID and takes priority."
            : ""
        }`,
      );
      setRawParsed(null);
      setPreview(null);
      setFilename("");
      setRawSizeBytes(0);
      setIdDraft("");
      setLabelDraft("");
      setShortLabelDraft("");
      setNoteDraft("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save custom translation.");
    } finally {
      setSaving(false);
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
    setSaveError(null);
    setNotice(null);
  }

  async function saveEdit(col: ScriptureCollection, id: string) {
    const key = `${col}:${id}`;
    if (!editLabel.trim()) {
      setSaveError("Label cannot be empty.");
      return;
    }
    setBusyKey(key);
    setSaveError(null);
    try {
      await updateLocalMeta(col, id, {
        label: editLabel.trim(),
        ...(col === "quran" ? { shortLabel: editShortLabel.trim() || editLabel.trim().slice(0, 16) } : {}),
        note: editNote.trim(),
      });
      setEditingKey(null);
      setNotice(`Updated ${id} details.`);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not update translation.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDelete(col: ScriptureCollection, id: string) {
    const key = `${col}:${id}`;
    setBusyKey(key);
    setSaveError(null);
    try {
      await removeLocalTranslation(col, id);
      setConfirmDeleteKey(null);
      setNotice(`Removed ${id} from this device.`);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not remove translation.");
    } finally {
      setBusyKey(null);
    }
  }

  const totalLocal = localBibles.length + localQuran.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 desk:items-center desk:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Custom JSON Translations"
        data-custom-translations-modal="true"
        onClick={(event) => event.stopPropagation()}
        className="flex h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)] desk:h-auto desk:max-h-[88dvh] desk:rounded-2xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border bg-chrome/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-accent" aria-hidden="true" />
            <h2 className="font-serif text-xl leading-tight">Custom JSON Translations</h2>
          </div>
          <button
            type="button"
            aria-label="Close custom translations"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="space-y-2 rounded-xl border border-border bg-inset/60 p-3 text-xs text-fg-soft">
            <div className="flex items-start gap-2">
              <HardDrive className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <p>
                Translations imported here are stored privately on{" "}
                <strong className="text-fg">this browser or device</strong> (IndexedDB) and work
                offline. Only import translations you are licensed or permitted to use.
              </p>
            </div>
            {user?.role === "admin" && onOpenAdminScripture ? (
              <button
                type="button"
                onClick={onOpenAdminScripture}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-accent/40 bg-highlight/40 px-2.5 text-xs font-semibold text-accent hover:bg-highlight/70"
              >
                <Shield className="size-3.5" aria-hidden="true" />
                <span>Manage server-wide translations in Admin Console →</span>
              </button>
            ) : null}
          </div>

          <form
            onSubmit={handleImport}
            className="space-y-3 rounded-xl border border-border bg-canvas/50 p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                Import JSON File
              </h3>
              <div
                role="radiogroup"
                aria-label="Scripture collection"
                className="inline-flex rounded-lg border border-border bg-surface p-0.5"
              >
                {(
                  [
                    { id: "bibles", label: "Bible" },
                    { id: "quran", label: "Quran" },
                  ] as const
                ).map((item) => {
                  const active = collection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleSwitchCollection(item.id)}
                      className={`min-h-7 rounded-md px-2.5 text-xs font-semibold transition-colors ${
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
                htmlFor="custom-scripture-file"
                className="block text-xs font-medium text-fg-soft"
              >
                Choose a `.json` file (up to 20 MB normalized)
              </label>
              <input
                ref={fileInputRef}
                id="custom-scripture-file"
                type="file"
                accept=".json,application/json"
                onChange={(event) => void handleFileChange(event)}
                className="mt-1.5 block w-full cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-2 text-xs text-fg file:mr-3 file:rounded-md file:border-0 file:bg-inset file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-fg hover:file:bg-subtle/70"
              />
            </div>

            {parseError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-accent/50 bg-highlight/60 px-3 py-2 text-xs text-accent"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{parseError}</span>
              </div>
            ) : null}

            {preview ? (
              <div className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-fg">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    Ready:{" "}
                    {preview.collection === "bibles"
                      ? `Bible · 66 books · ${preview.count.toLocaleString()} verses`
                      : `Quran · 114 surahs · ${preview.count.toLocaleString()} ayahs`}{" "}
                    · {formatByteSize(preview.sizeBytes)}
                  </p>
                  {rawSizeBytes > 0 && rawSizeBytes !== preview.sizeBytes ? (
                    <p className="text-[11px] text-fg-muted">
                      Source file {formatByteSize(rawSizeBytes)} → normalized canonical JSON{" "}
                      {formatByteSize(preview.sizeBytes)}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="custom-scripture-id"
                  className="block text-[11px] font-medium text-fg-soft"
                >
                  Translation ID
                </label>
                <input
                  id="custom-scripture-id"
                  type="text"
                  value={idDraft}
                  onChange={(event) => {
                    const next = event.target.value;
                    setIdDraft(next);
                    const norm = normalizeTranslationId(next);
                    if (norm && !labelDraft) {
                      setLabelDraft(
                        collection === "bibles"
                          ? getDefaultBibleMeta(norm).label
                          : getDefaultQuranMeta(norm).label,
                      );
                    }
                  }}
                  placeholder={collection === "bibles" ? "ESV" : "SAHIH"}
                  maxLength={24}
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-fg uppercase placeholder:text-fg-muted"
                />
                {isBuiltinCollision ? (
                  <p className="mt-1 text-[11px] text-accent">
                    Conflicts with a built-in translation ID.
                  </p>
                ) : isServerShadowed ? (
                  <p className="mt-1 text-[11px] text-fg-muted">
                    Server already provides {normalizedId}; the server copy takes priority.
                  </p>
                ) : isLocalOverwrite ? (
                  <p className="mt-1 text-[11px] text-fg-muted">
                    Replaces existing local copy of {normalizedId}.
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="custom-scripture-label"
                  className="block text-[11px] font-medium text-fg-soft"
                >
                  Display label
                </label>
                <input
                  id="custom-scripture-label"
                  type="text"
                  value={labelDraft}
                  onChange={(event) => setLabelDraft(event.target.value)}
                  placeholder={collection === "bibles" ? "ESV" : "Sahih International"}
                  maxLength={80}
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                />
              </div>

              {collection === "quran" ? (
                <div>
                  <label
                    htmlFor="custom-scripture-short"
                    className="block text-[11px] font-medium text-fg-soft"
                  >
                    Short label (top bar)
                  </label>
                  <input
                    id="custom-scripture-short"
                    type="text"
                    value={shortLabelDraft}
                    onChange={(event) => setShortLabelDraft(event.target.value)}
                    placeholder="Sahih"
                    maxLength={24}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                  />
                </div>
              ) : null}

              <div className={collection === "quran" ? "" : "sm:col-span-2"}>
                <label
                  htmlFor="custom-scripture-note"
                  className="block text-[11px] font-medium text-fg-soft"
                >
                  Note / attribution (optional)
                </label>
                <input
                  id="custom-scripture-note"
                  type="text"
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value)}
                  placeholder="Personal copy or translation attribution"
                  maxLength={300}
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-fg">
              <input
                type="checkbox"
                checked={switchAfter}
                onChange={(event) => setSwitchAfter(event.target.checked)}
                className="size-4 accent-current"
              />
              <span>Switch to this translation after importing</span>
            </label>

            {saveError ? (
              <p
                role="alert"
                className="rounded-md border border-accent/40 bg-highlight/60 px-2.5 py-1.5 text-xs text-accent"
              >
                {saveError}
              </p>
            ) : null}
            {notice ? (
              <p
                role="status"
                className="rounded-md border border-border bg-inset px-2.5 py-1.5 text-xs text-fg-soft"
              >
                {notice}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={!preview || saving || isBuiltinCollision || !normalizedId}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent-solid px-3 text-sm font-semibold text-on-accent hover:opacity-95 disabled:opacity-50"
            >
              <Upload className="size-4" aria-hidden="true" />
              <span>
                {saving
                  ? "Saving to device…"
                  : isLocalOverwrite
                    ? `Replace ${normalizedId} on This Device`
                    : "Save to This Device"}
              </span>
            </button>

            <details className="rounded-lg border border-border/80 bg-surface px-3 py-2 text-xs text-fg-soft">
              <summary className="cursor-pointer font-semibold text-fg">
                Supported JSON formats
              </summary>
              <div className="mt-2 space-y-2 text-[11px] leading-relaxed">
                <p>
                  <strong className="text-fg">Canonical Bible:</strong>{" "}
                  <code className="rounded bg-inset px-1 py-0.5">
                    {"{ \"id\": \"ESV\", \"books\": [[[\"In the beginning...\"]]] }"}
                  </code>{" "}
                  (66 books, 1,189 chapters; <code>null</code> allowed for omitted verses).
                </p>
                <p>
                  <strong className="text-fg">Canonical Quran:</strong>{" "}
                  <code className="rounded bg-inset px-1 py-0.5">
                    {"{ \"id\": \"SAHIH\", \"surahs\": [[\"In the name...\"]] }"}
                  </code>{" "}
                  (114 surahs, 6,236 ayahs).
                </p>
                <p>
                  Also auto-converts 66-book object arrays (<code>{"[{ chapters: [...] }]"}</code>),
                  book-name maps (<code>{"{ \"Genesis\": { \"1\": { \"1\": \"...\" } } }"}</code>),
                  114-surah object arrays, numbered surah maps, and flat verse/ayah lists.
                </p>
              </div>
            </details>
          </form>

          <section className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
              Saved on This Device ({totalLocal})
            </h3>
            {totalLocal === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-fg-muted">
                No custom translations saved on this device yet.
              </p>
            ) : (
              <div className="space-y-3">
                {(
                  [
                    { col: "bibles" as const, title: "Bibles", items: localBibles },
                    { col: "quran" as const, title: "Quran", items: localQuran },
                  ] as const
                ).map(({ col, title, items }) =>
                  items.length === 0 ? null : (
                    <div key={col} className="space-y-2">
                      <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
                        {title}
                      </p>
                      {items.map((item) => {
                        const key = `${col}:${item.id}`;
                        const isEditing = editingKey === key;
                        const isConfirming = confirmDeleteKey === key;
                        const shadowed =
                          col === "bibles"
                            ? serverBibleIds.has(item.id)
                            : serverQuranIds.has(item.id);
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
                            data-local-scripture-item={key}
                            className="space-y-2 rounded-xl border border-border bg-inset/50 p-3"
                          >
                            {isEditing ? (
                              <div className="space-y-2">
                                <div className="grid gap-2 sm:grid-cols-2">
                                  <input
                                    type="text"
                                    value={editLabel}
                                    onChange={(e) => setEditLabel(e.target.value)}
                                    maxLength={80}
                                    placeholder="Label"
                                    className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg"
                                  />
                                  {col === "quran" ? (
                                    <input
                                      type="text"
                                      value={editShortLabel}
                                      onChange={(e) => setEditShortLabel(e.target.value)}
                                      maxLength={24}
                                      placeholder="Short label"
                                      className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg"
                                    />
                                  ) : null}
                                </div>
                                <input
                                  type="text"
                                  value={editNote}
                                  onChange={(e) => setEditNote(e.target.value)}
                                  maxLength={300}
                                  placeholder="Note / attribution"
                                  className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={busyKey === key}
                                    onClick={() => void saveEdit(col, item.id)}
                                    className="inline-flex min-h-8 items-center gap-1 rounded-md bg-accent-solid px-2.5 text-xs font-semibold text-on-accent disabled:opacity-50"
                                  >
                                    <Check className="size-3.5" aria-hidden="true" />
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingKey(null)}
                                    className="inline-flex min-h-8 items-center rounded-md border border-border bg-surface px-2.5 text-xs text-fg hover:bg-inset"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-sm font-semibold text-fg">
                                      {item.label}
                                    </span>
                                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-fg-muted">
                                      {item.id}
                                    </span>
                                    <span className="rounded-full bg-inset px-2 py-0.5 text-[10px] font-semibold text-accent border border-border">
                                      Local
                                    </span>
                                    {shadowed ? (
                                      <span className="rounded-full border border-accent/40 bg-highlight/50 px-2 py-0.5 text-[10px] font-semibold text-accent">
                                        Overridden by server
                                      </span>
                                    ) : null}
                                  </div>
                                  <p className="mt-0.5 text-[11px] text-fg-muted">
                                    {[
                                      countLabel,
                                      item.sizeBytes ? formatByteSize(item.sizeBytes) : null,
                                      item.note || null,
                                    ]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (col === "bibles") setTranslation(item.id);
                                      else setQuranTranslation(item.id);
                                      onClose();
                                    }}
                                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-medium text-fg hover:bg-inset"
                                  >
                                    <Check className="size-3" aria-hidden="true" />
                                    Use
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEdit(col, item)}
                                    aria-label={`Edit ${item.id}`}
                                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2 text-xs text-fg hover:bg-inset"
                                  >
                                    <Edit3 className="size-3" aria-hidden="true" />
                                    Edit
                                  </button>
                                  {isConfirming ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={busyKey === key}
                                        onClick={() => void handleDelete(col, item.id)}
                                        className="inline-flex min-h-8 items-center rounded-md bg-accent-solid px-2 text-xs font-semibold text-on-accent disabled:opacity-50"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(null)}
                                        className="inline-flex min-h-8 items-center rounded-md border border-border bg-surface px-2 text-xs text-fg"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(key)}
                                      aria-label={`Remove ${item.id}`}
                                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2 text-xs text-accent hover:bg-highlight/50"
                                    >
                                      <Trash2 className="size-3" aria-hidden="true" />
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  ),
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
