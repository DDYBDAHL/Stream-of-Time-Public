import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ExternalLink,
  Globe,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Square,
} from "lucide-react";
import { MarkdownText } from "@/components/ask-panel";
import { BOOKS } from "@/data/books";
import { SURAHS } from "@/data/surahs";
import { recordById } from "@/data/timeline";
import { streamAskAi } from "@/lib/ai-client";
import type { AskContextPayload, AskWebSource } from "@/lib/ai-types";
import { askChart } from "@/lib/ask-chart";
import {
  type AskScrollMode,
  computeTargetScrollTop,
  distanceFromBottom,
  isUserScrollDeviation,
} from "@/lib/ask-scroll";
import { useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import type { ChartSource } from "@/lib/chart-notes";
import { useStream } from "@/lib/store";
import { useRovingGroup } from "@/lib/use-roving-group";

const ASK_MODES = ["ai", "chart"] as const;

const STARTER_PROMPTS = [
  "Who was alive during the time of Noah?",
  "Who was ruling when Isaiah was preaching?",
  "What happened during the Exodus?",
  "Compare Moses in the Bible and Quran",
];

interface ConversationTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
  error?: boolean;
  chartSources?: ChartSource[];
  webSources?: AskWebSource[];
  webSearchError?: string;
  model?: string;
  endpointLabel?: string;
  durationMs?: number;
}

export interface AndroidAskPaneProps {
  onSelectRecord: (id: string) => void;
  onOpenAuth?: () => void;
  trailingHeaderAction?: ReactNode;
}

export function AndroidAskPane({
  onSelectRecord,
  onOpenAuth,
  trailingHeaderAction,
}: AndroidAskPaneProps) {
  const [modeOverride, setModeOverride] = useState<"ai" | "chart" | null>(null);
  const [selectedEndpointId, setSelectedEndpointId] = useState("");
  const [useWebSearch, setUseWebSearch] = useState(false);

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<ChartSource[]>([]);
  const [failed, setFailed] = useState(false);

  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const turnNodesRef = useRef(new Map<string, HTMLDivElement>());
  const scrollModeRef = useRef<AskScrollMode>("manual");
  const anchorTurnIdRef = useRef<string | null>(null);
  const anchorAssistantTurnIdRef = useRef<string | null>(null);
  const lastProgrammaticScrollTopRef = useRef<number | null>(null);

  const pendingPrompt = useAskWindow((state) => state.pendingPrompt);
  const pendingPromptNonce = useAskWindow((state) => state.pendingPromptNonce);
  const consumePendingPrompt = useAskWindow((state) => state.consumePendingPrompt);

  useEffect(() => {
    if (!pendingPrompt) return;
    setQuestion(pendingPrompt);
    consumePendingPrompt();
    requestAnimationFrame(() => {
      const node = textareaRef.current;
      if (!node) return;
      node.style.height = "auto";
      node.style.height = `${Math.min(node.scrollHeight, 128)}px`;
      node.focus();
    });
  }, [pendingPrompt, pendingPromptNonce, consumePendingPrompt]);

  const user = useAuthStore((state) => state.user);
  const ai = useAuthStore((state) => state.config.ai);

  const selectedId = useStream((state) => state.selectedId);
  const selectedRecord = selectedId ? recordById(selectedId) : undefined;
  const bookIndex = useStream((state) => state.bookIndex);
  const chapter = useStream((state) => state.chapter);
  const verse = useStream((state) => state.verse);
  const translation = useStream((state) => state.translation);
  const surah = useStream((state) => state.surah);
  const ayah = useStream((state) => state.ayah);
  const quranTranslation = useStream((state) => state.quranTranslation);

  const aiEnabled = Boolean(ai?.enabled && ai.endpoints.length > 0);
  const effectiveMode = aiEnabled ? (modeOverride ?? "ai") : "chart";
  const maxChars = effectiveMode === "ai" ? 1500 : 400;
  const trimmedLen = question.trim().length;
  const overChartLimit = effectiveMode === "chart" && trimmedLen > 400;

  const modeTabs = useRovingGroup(ASK_MODES, effectiveMode, (next) => setModeOverride(next));

  const canSwitchEndpoint = Boolean(
    ai &&
      ai.endpoints.length > 1 &&
      (user?.role === "admin" || ai.allowUserEndpointSwitch),
  );

  const activeEndpointId = useMemo(() => {
    if (!ai?.endpoints.length) return "";
    if (selectedEndpointId && ai.endpoints.some((ep) => ep.id === selectedEndpointId)) {
      return selectedEndpointId;
    }
    return ai.activeEndpointId || ai.endpoints[0]?.id || "";
  }, [ai, selectedEndpointId]);

  const activeEndpoint = useMemo(
    () => ai?.endpoints.find((ep) => ep.id === activeEndpointId) ?? ai?.endpoints[0],
    [ai, activeEndpointId],
  );

  const contextSummary = useMemo(() => {
    const parts: string[] = [];
    if (selectedRecord) parts.push(selectedRecord.name);
    const book = BOOKS[bookIndex];
    if (book) parts.push(`${book.name} ${chapter}${verse ? `:${verse}` : ""}`);
    const s = SURAHS[surah - 1];
    if (s && (surah !== 1 || ayah != null)) {
      parts.push(`Surah ${s.number}${ayah ? `:${ayah}` : ""}`);
    }
    return parts.join(" · ");
  }, [selectedRecord, bookIndex, chapter, verse, surah, ayah]);

  useEffect(() => {
    const container = scrollRef.current;
    if (effectiveMode !== "ai" || !container) return;

    if (scrollModeRef.current !== "manual") {
      let anchorOffsetTop: number | null = null;
      if (scrollModeRef.current === "anchor-start" && anchorTurnIdRef.current) {
        const userEl = turnNodesRef.current.get(anchorTurnIdRef.current) ?? null;
        const assistantEl = anchorAssistantTurnIdRef.current
          ? (turnNodesRef.current.get(anchorAssistantTurnIdRef.current) ?? null)
          : null;
        if (userEl) {
          const containerRect = container.getBoundingClientRect();
          const userRect = userEl.getBoundingClientRect();
          const targetEl =
            assistantEl && userRect.height > container.clientHeight * 0.45 ? assistantEl : userEl;
          const targetRect = targetEl.getBoundingClientRect();
          anchorOffsetTop = targetRect.top - containerRect.top + container.scrollTop;
        }
      }

      const target = computeTargetScrollTop({
        mode: scrollModeRef.current,
        scrollHeight: container.scrollHeight,
        clientHeight: container.clientHeight,
        anchorOffsetTop,
      });

      if (target !== null && Math.abs(container.scrollTop - target) >= 1) {
        lastProgrammaticScrollTopRef.current = target;
        container.scrollTop = target;
        lastProgrammaticScrollTopRef.current = container.scrollTop;
      }
    }

    setShowJumpToBottom(
      distanceFromBottom(container.scrollHeight, container.scrollTop, container.clientHeight) > 28,
    );
  }, [turns, effectiveMode]);

  useEffect(() => {
    const container = scrollRef.current;
    if (effectiveMode !== "ai" || !container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setShowJumpToBottom(
        distanceFromBottom(container.scrollHeight, container.scrollTop, container.clientHeight) >
          28,
      );
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [effectiveMode]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  function clearConversation() {
    scrollModeRef.current = "manual";
    anchorTurnIdRef.current = null;
    anchorAssistantTurnIdRef.current = null;
    lastProgrammaticScrollTopRef.current = null;
    setShowJumpToBottom(false);
    setTurns([]);
  }

  function jumpToBottom() {
    const container = scrollRef.current;
    if (!container) return;
    scrollModeRef.current = streaming ? "follow-bottom" : "manual";
    const target = Math.max(0, container.scrollHeight - container.clientHeight);
    lastProgrammaticScrollTopRef.current = target;
    container.scrollTop = target;
    lastProgrammaticScrollTopRef.current = container.scrollTop;
    setShowJumpToBottom(false);
  }

  function buildContextPayload(): AskContextPayload {
    return {
      selectedRecordId: selectedId,
      bibleBookIndex: bookIndex,
      bibleChapter: chapter,
      bibleVerse: verse,
      bibleTranslation: translation,
      quranSurah: surah,
      quranAyah: ayah,
      quranTranslation,
    };
  }

  function runChartQuery(rawText: string) {
    const text = rawText.trim().slice(0, 400);
    if (text.length < 2) return;
    try {
      const result = askChart(text, selectedId);
      setAnswer(result.answer);
      setSources(result.sources);
      setFailed(!result.ok);
    } catch {
      setAnswer("The chart couldn’t answer just now. Try again in a moment.");
      setSources([]);
      setFailed(true);
    }
  }

  async function runAiQuery(rawText: string) {
    const text = rawText.trim();
    if (text.length < 2 || streaming) return;

    if (ai?.requireAuth && !user) {
      scrollModeRef.current = "follow-bottom";
      setTurns((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Sign in to use AI Study, or switch to Chart (Offline).",
          error: true,
        },
      ]);
      return;
    }

    const userTurnId = `u-${Date.now()}`;
    const assistantTurnId = `a-${Date.now() + 1}`;
    const historyForApi = [
      ...turns
        .filter((t) => !t.error && t.content.trim().length > 0)
        .map((t) => ({ role: t.role, content: t.content })),
      { role: "user" as const, content: text },
    ];

    anchorTurnIdRef.current = userTurnId;
    anchorAssistantTurnIdRef.current = assistantTurnId;
    scrollModeRef.current = "anchor-start";
    setQuestion("");
    setTurns((prev) => [
      ...prev,
      { id: userTurnId, role: "user", content: text },
      { id: assistantTurnId, role: "assistant", content: "", streaming: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);

    await streamAskAi({
      messages: historyForApi,
      context: buildContextPayload(),
      endpointId: activeEndpointId || undefined,
      useWebSearch: Boolean(ai?.webSearchEnabled && useWebSearch),
      signal: controller.signal,
      onMeta: (meta) => {
        setTurns((prev) =>
          prev.map((turn) =>
            turn.id === assistantTurnId
              ? {
                  ...turn,
                  endpointLabel: meta.endpointLabel,
                  model: meta.model,
                  chartSources: meta.chartSources,
                  webSources: meta.webSources,
                  webSearchError: meta.webSearchError,
                }
              : turn,
          ),
        );
      },
      onDelta: (delta) => {
        setTurns((prev) =>
          prev.map((turn) =>
            turn.id === assistantTurnId
              ? { ...turn, content: `${turn.content}${delta}` }
              : turn,
          ),
        );
      },
      onDone: (done) => {
        setStreaming(false);
        abortRef.current = null;
        setTurns((prev) =>
          prev.map((turn) =>
            turn.id === assistantTurnId
              ? { ...turn, streaming: false, durationMs: done.durationMs }
              : turn,
          ),
        );
      },
      onError: (message) => {
        setStreaming(false);
        abortRef.current = null;
        setTurns((prev) =>
          prev.map((turn) =>
            turn.id === assistantTurnId
              ? {
                  ...turn,
                  streaming: false,
                  error: !turn.content,
                  content: turn.content ? `${turn.content}\n\n_${message}_` : message,
                }
              : turn,
          ),
        );
      },
    });
  }

  function stopStreaming() {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setTurns((prev) =>
      prev.map((turn) => (turn.streaming ? { ...turn, streaming: false } : turn)),
    );
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (effectiveMode === "ai") {
      void runAiQuery(question);
    } else {
      if (overChartLimit) return;
      runChartQuery(question);
    }
  }

  const aiBlocked = effectiveMode === "ai" && Boolean(ai?.requireAuth && !user);
  const submitDisabled =
    trimmedLen < 2 || aiBlocked || (effectiveMode === "chart" && overChartLimit);

  return (
    <section
      id="android-ask-pane"
      className="flex h-full min-h-0 flex-col bg-surface text-fg"
      aria-label={effectiveMode === "ai" ? "Ask Study AI" : "Ask the chart"}
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-chrome px-4">
        <h1 className="shrink-0 font-serif text-xl font-semibold leading-tight text-fg">Ask</h1>

        <div className="flex min-w-0 items-center gap-2">
          {aiEnabled ? (
            <div
              role="tablist"
              aria-label="Ask mode"
              className="inline-flex shrink-0 rounded-lg border border-border bg-surface p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === "ai"}
                onClick={() => setModeOverride("ai")}
                {...modeTabs.getItemProps("ai", 0)}
                className={`inline-flex min-h-11 items-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors active:opacity-80 ${
                  effectiveMode === "ai"
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:text-fg"
                }`}
              >
                <Sparkles className="size-4" aria-hidden="true" />
                AI
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === "chart"}
                onClick={() => setModeOverride("chart")}
                {...modeTabs.getItemProps("chart", 1)}
                className={`inline-flex min-h-11 items-center rounded-md px-3 text-xs font-semibold transition-colors active:opacity-80 ${
                  effectiveMode === "chart"
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:text-fg"
                }`}
              >
                Chart
              </button>
            </div>
          ) : null}
          {trailingHeaderAction}
        </div>
      </header>

      <div className="shrink-0 border-b border-border bg-chrome/60 px-4 py-2">
        <div className="mx-auto flex max-w-xl flex-wrap items-center gap-x-2 gap-y-2">
          <p className="min-w-0 flex-1 truncate text-xs text-fg-muted">
            {effectiveMode === "ai"
              ? contextSummary
                ? `Context: ${contextSummary}`
                : "Grounded in Ussher chronology & scripture"
              : selectedRecord
                ? `Offline chart · ${selectedRecord.name}`
                : "Offline chart · Chronology, kinship & notes"}
          </p>

          {effectiveMode === "chart" && answer ? (
            <button
              type="button"
              onClick={() => {
                setAnswer(null);
                setSources([]);
                setFailed(false);
                setQuestion("");
              }}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs text-fg-muted hover:text-fg active:bg-inset"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              Clear
            </button>
          ) : null}

          {effectiveMode === "ai" && ai && (canSwitchEndpoint || activeEndpoint || ai.webSearchEnabled || (turns.length > 0 && !streaming)) ? (
            <div className="flex w-full flex-nowrap items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              {canSwitchEndpoint ? (
                <select
                  aria-label="AI model endpoint"
                  value={activeEndpointId}
                  onChange={(event) => setSelectedEndpointId(event.target.value)}
                  className="min-h-11 min-w-0 max-w-full flex-1 rounded-lg border border-border bg-surface px-3 text-base font-medium text-fg desk:text-sm"
                >
                  {ai.endpoints.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {ep.label} ({ep.model})
                    </option>
                  ))}
                </select>
              ) : activeEndpoint ? (
                <span className="inline-flex min-h-9 min-w-0 shrink items-center truncate rounded-lg border border-border bg-inset px-3 text-xs text-fg-muted">
                  <span className="truncate">
                    {activeEndpoint.label} · {activeEndpoint.model}
                  </span>
                </span>
              ) : null}

              {ai.webSearchEnabled ? (
                <button
                  type="button"
                  aria-pressed={useWebSearch}
                  onClick={() => setUseWebSearch((prev) => !prev)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors active:opacity-80 ${
                    useWebSearch
                      ? "border-accent bg-highlight text-accent"
                      : "border-border bg-surface text-fg-soft hover:text-fg"
                  }`}
                >
                  <Globe className="size-4" aria-hidden="true" />
                  Web
                </button>
              ) : null}

              {turns.length > 0 && !streaming ? (
                <button
                  type="button"
                  onClick={clearConversation}
                  className="ml-auto inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs text-fg-muted hover:text-fg active:bg-inset"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Clear
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {effectiveMode === "ai" ? (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={scrollRef}
            role="log"
            onWheel={() => {
              scrollModeRef.current = "manual";
            }}
            onTouchMove={() => {
              scrollModeRef.current = "manual";
            }}
            onPointerDown={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              if (event.clientX >= rect.right - 20) {
                scrollModeRef.current = "manual";
              }
            }}
            onScroll={(event) => {
              const el = event.currentTarget;
              if (isUserScrollDeviation(el.scrollTop, lastProgrammaticScrollTopRef.current)) {
                scrollModeRef.current = "manual";
                lastProgrammaticScrollTopRef.current = null;
              }
              setShowJumpToBottom(
                distanceFromBottom(el.scrollHeight, el.scrollTop, el.clientHeight) > 28,
              );
            }}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
          >
            <div className="mx-auto max-w-xl space-y-3 pb-4">
              {ai?.requireAuth && !user ? (
                <div className="rounded-xl border border-border bg-inset/70 p-4 text-sm">
                  <p className="font-semibold text-fg">Sign in to ask Study AI</p>
                  <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                    This server restricts AI queries to signed-in family &amp; friend accounts. You
                    can sign in or switch to offline Chart Ask at any time.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {onOpenAuth ? (
                      <button
                        type="button"
                        onClick={onOpenAuth}
                        className="min-h-11 rounded-lg bg-accent-solid px-4 text-xs font-semibold text-on-accent active:opacity-80"
                      >
                        Sign in
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setModeOverride("chart")}
                      className="min-h-11 rounded-lg border border-border bg-surface px-4 text-xs font-semibold text-fg hover:bg-inset active:bg-inset"
                    >
                      Use Chart (Offline)
                    </button>
                  </div>
                </div>
              ) : null}

              {turns.length === 0 ? (
                <div className="space-y-4">
                  <p className="text-sm leading-relaxed text-fg-muted">
                    Ask a one-shot question or hold a short conversation grounded in your open
                    passage and Ussher’s chart.
                  </p>
                  <div>
                    <p className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                      Try a question
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          disabled={Boolean(ai?.requireAuth && !user)}
                          onClick={() => void runAiQuery(prompt)}
                          className="min-h-11 rounded-xl border border-border bg-inset px-4 py-3 text-left text-sm text-fg hover:bg-subtle/70 active:bg-subtle disabled:opacity-50"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                turns.map((turn) => (
                  <div
                    key={turn.id}
                    data-ask-turn-id={turn.id}
                    ref={(node) => {
                      if (node) turnNodesRef.current.set(turn.id, node);
                      else turnNodesRef.current.delete(turn.id);
                    }}
                    className={
                      turn.role === "user"
                        ? "ml-auto w-fit max-w-[85%] rounded-2xl bg-inset px-4 py-3 text-sm text-fg"
                        : "space-y-3 rounded-2xl border border-border bg-chrome/50 p-4 text-fg"
                    }
                  >
                    {turn.role === "user" ? (
                      <p className="leading-relaxed whitespace-pre-wrap">{turn.content}</p>
                    ) : (
                      <>
                        {turn.content ? (
                          <div className={turn.error ? "text-accent" : "text-fg"}>
                            <MarkdownText text={turn.content} />
                          </div>
                        ) : turn.streaming ? (
                          <p className="text-xs text-fg-muted">Thinking…</p>
                        ) : null}

                        {turn.webSearchError ? (
                          <p className="text-xs text-fg-muted">
                            Web search skipped: {turn.webSearchError}
                          </p>
                        ) : null}

                        {turn.chartSources && turn.chartSources.length > 0 ? (
                          <div className="border-t border-border/70 pt-3">
                            <p className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                              Tap to open on map
                            </p>
                            <ul className="flex flex-wrap gap-2">
                              {turn.chartSources.map((source) => (
                                <li key={source.id}>
                                  <button
                                    type="button"
                                    className="min-h-11 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-accent hover:bg-inset active:bg-inset"
                                    onClick={() => onSelectRecord(source.id)}
                                  >
                                    {source.name}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        {turn.webSources && turn.webSources.length > 0 ? (
                          <div className="border-t border-border/70 pt-3">
                            <p className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                              Web sources
                            </p>
                            <ul className="space-y-2">
                              {turn.webSources.map((src) => (
                                <li key={src.url}>
                                  <a
                                    href={src.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex min-h-11 max-w-full items-center gap-2 text-xs text-accent hover:underline"
                                  >
                                    <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{src.title}</span>
                                    <span className="sr-only"> (opens in a new tab)</span>
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        {!turn.streaming && (turn.model || turn.durationMs) ? (
                          <p className="text-xs text-fg-muted">
                            {[
                              turn.endpointLabel || turn.model,
                              turn.model && turn.endpointLabel ? turn.model : "",
                              turn.durationMs ? `${(turn.durationMs / 1000).toFixed(1)}s` : "",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {showJumpToBottom && turns.length > 0 ? (
            <button
              type="button"
              data-ask-jump-bottom="true"
              onClick={jumpToBottom}
              className="absolute bottom-3 left-1/2 z-10 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-surface/95 px-4 py-2 text-xs font-semibold text-fg shadow-[var(--shadow-popover)] backdrop-blur-sm hover:bg-inset active:bg-inset"
            >
              {streaming ? (
                <span className="size-2 animate-pulse rounded-full bg-accent" aria-hidden="true" />
              ) : null}
              <ArrowDown className="size-4 text-accent" aria-hidden="true" />
              Jump to bottom
            </button>
          ) : null}
        </div>
      ) : (
        <div
          role="log"
          aria-live="polite"
          className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
        >
          <div className="mx-auto max-w-xl space-y-4 pb-4">
            {answer ? (
              <div className="rounded-xl border border-border bg-chrome/60 p-4">
                <div className={failed ? "text-fg-muted" : "text-fg"}>
                  {failed ? (
                    <p className="text-sm leading-relaxed text-pretty">{answer}</p>
                  ) : (
                    <MarkdownText text={answer} />
                  )}
                </div>
                {sources.length > 0 ? (
                  <div className="mt-3 border-t border-border pt-3">
                    <p className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                      Tap to open on map
                    </p>
                    <ul className="flex flex-wrap gap-2">
                      {sources.map((source) => (
                        <li key={source.id}>
                          <button
                            type="button"
                            className="min-h-11 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-accent hover:bg-inset active:bg-inset"
                            onClick={() => onSelectRecord(source.id)}
                          >
                            {source.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-fg-muted">
                Search names, lifespans, reigns, family lines, and dates locally — works offline.
              </p>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                Try a question
              </p>
              <div className="grid grid-cols-1 gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      setQuestion("");
                      runChartQuery(prompt);
                    }}
                    className="min-h-11 rounded-xl border border-border bg-inset px-4 py-3 text-left text-sm text-fg hover:bg-subtle/70 active:bg-subtle"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-t border-border bg-surface px-4 py-2 pb-3 medium:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto max-w-xl space-y-2">
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor="android-chart-ask">
              Question
            </label>
            <textarea
              ref={textareaRef}
              id="android-chart-ask"
              value={question}
              rows={1}
              enterKeyHint="send"
              maxLength={effectiveMode === "ai" ? 1500 : undefined}
              disabled={aiBlocked}
              placeholder={
                effectiveMode === "ai"
                  ? "Ask about this passage…"
                  : "Ask about the timeline…"
              }
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-border bg-inset px-4 py-2 text-base leading-6 text-fg placeholder:truncate placeholder:text-fg-muted disabled:opacity-60"
              onChange={(event) => {
                setQuestion(event.target.value);
                event.target.style.height = "auto";
                event.target.style.height = `${Math.min(event.target.scrollHeight, 128)}px`;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  if (!submitDisabled && !streaming) {
                    if (effectiveMode === "ai") void runAiQuery(question);
                    else runChartQuery(question);
                  }
                }
              }}
            />
            {effectiveMode === "ai" && streaming ? (
              <button
                type="button"
                aria-label="Stop response"
                onClick={stopStreaming}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-inset text-fg hover:bg-subtle/70 active:bg-subtle"
              >
                <Square className="size-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                aria-label="Send question"
                disabled={submitDisabled}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-solid text-on-accent active:opacity-80 disabled:opacity-45"
              >
                {effectiveMode === "ai" ? (
                  <Sparkles className="size-4" aria-hidden="true" />
                ) : (
                  <MessageCircle className="size-4" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
          {overChartLimit ? (
            <p role="alert" className="text-xs font-medium text-accent">
              Offline Chart search supports up to 400 characters ({trimmedLen}/{maxChars}). Shorten your question or switch to AI.
            </p>
          ) : trimmedLen > maxChars * 0.85 ? (
            <p className="text-right text-xs text-fg-muted tabular-nums">
              {trimmedLen}/{maxChars}
            </p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
