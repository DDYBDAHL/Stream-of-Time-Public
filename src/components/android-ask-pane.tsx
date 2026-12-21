import { useEffect, useMemo, useRef, useState } from "react";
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
import { useAuthStore } from "@/lib/auth-store";
import type { ChartSource } from "@/lib/chart-notes";
import { useStream } from "@/lib/store";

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
}

export function AndroidAskPane({ onSelectRecord, onOpenAuth }: AndroidAskPaneProps) {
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
  const turnNodesRef = useRef(new Map<string, HTMLDivElement>());
  const scrollModeRef = useRef<AskScrollMode>("manual");
  const anchorTurnIdRef = useRef<string | null>(null);
  const anchorAssistantTurnIdRef = useRef<string | null>(null);
  const lastProgrammaticScrollTopRef = useRef<number | null>(null);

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
    const text = rawText.trim();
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
      runChartQuery(question);
    }
  }

  return (
    <section
      id="android-ask-pane"
      className="flex h-full min-h-0 flex-col bg-surface text-fg"
      aria-label={effectiveMode === "ai" ? "Ask Study AI" : "Ask the chart"}
    >
      <div className="shrink-0 border-b border-border bg-chrome/60 px-4 py-3">
        <div className="mx-auto max-w-xl">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-serif text-2xl leading-tight">
                {effectiveMode === "ai" ? "Ask Study AI" : "Ask the chart"}
              </h2>
              <p className="mt-0.5 truncate text-xs text-fg-muted">
                {effectiveMode === "ai"
                  ? contextSummary
                    ? `Context: ${contextSummary}`
                    : "Grounded in Ussher chronology & scripture"
                  : "Grounded in Ussher chronology, kinship, and notes — works offline."}
              </p>
            </div>

            {aiEnabled ? (
              <div
                role="tablist"
                aria-label="Ask mode"
                className="inline-flex shrink-0 rounded-lg border border-border bg-surface p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === "ai"}
                  onClick={() => setModeOverride("ai")}
                  className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                    effectiveMode === "ai"
                      ? "bg-fg text-fg-inverse"
                      : "text-fg-soft hover:text-fg"
                  }`}
                >
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  AI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === "chart"}
                  onClick={() => setModeOverride("chart")}
                  className={`inline-flex min-h-8 items-center rounded-md px-2.5 text-xs font-semibold transition-colors ${
                    effectiveMode === "chart"
                      ? "bg-fg text-fg-inverse"
                      : "text-fg-soft hover:text-fg"
                  }`}
                >
                  Chart
                </button>
              </div>
            ) : null}
          </div>

          {effectiveMode === "ai" && ai ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {canSwitchEndpoint ? (
                <select
                  aria-label="AI model endpoint"
                  value={activeEndpointId}
                  onChange={(event) => setSelectedEndpointId(event.target.value)}
                  className="min-h-8 max-w-full rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-fg"
                >
                  {ai.endpoints.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {ep.label} ({ep.model})
                    </option>
                  ))}
                </select>
              ) : activeEndpoint ? (
                <span className="inline-flex min-h-8 items-center rounded-lg border border-border bg-inset px-2.5 text-xs text-fg-muted">
                  {activeEndpoint.label} · {activeEndpoint.model}
                </span>
              ) : null}

              {ai.webSearchEnabled ? (
                <button
                  type="button"
                  aria-pressed={useWebSearch}
                  onClick={() => setUseWebSearch((prev) => !prev)}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    useWebSearch
                      ? "border-accent bg-highlight text-accent"
                      : "border-border bg-surface text-fg-soft hover:text-fg"
                  }`}
                >
                  <Globe className="size-3.5" aria-hidden="true" />
                  Web search
                </button>
              ) : null}

              {turns.length > 0 && !streaming ? (
                <button
                  type="button"
                  onClick={clearConversation}
                  className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs text-fg-muted hover:text-fg"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Clear
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {effectiveMode === "ai" ? (
        <>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div
              ref={scrollRef}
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
                      This server restricts AI queries to signed-in family & friend accounts. You
                      can sign in or switch to offline Chart Ask at any time.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {onOpenAuth ? (
                        <button
                          type="button"
                          onClick={onOpenAuth}
                          className="min-h-9 rounded-lg bg-accent-solid px-3.5 text-xs font-semibold text-on-accent"
                        >
                          Sign in
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setModeOverride("chart")}
                        className="min-h-9 rounded-lg border border-border bg-surface px-3.5 text-xs font-semibold text-fg hover:bg-inset"
                      >
                        Use Chart (Offline)
                      </button>
                    </div>
                  </div>
                ) : null}

                {turns.length === 0 ? (
                  <div className="space-y-3">
                    <p className="text-xs leading-relaxed text-fg-muted">
                      Ask a one-shot question or hold a short conversation grounded in your open
                      passage and Ussher’s chart.
                    </p>
                    <div>
                      <p className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                        Try a question
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {STARTER_PROMPTS.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            disabled={Boolean(ai?.requireAuth && !user)}
                            onClick={() => void runAiQuery(prompt)}
                            className="min-h-9 rounded-full border border-border bg-inset px-3 py-1.5 text-left text-xs text-fg hover:bg-subtle/70 disabled:opacity-50"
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
                          ? "ml-8 rounded-2xl bg-inset px-3.5 py-2.5 text-sm text-fg"
                          : "space-y-2.5 rounded-2xl border border-border bg-chrome/50 p-3.5 text-fg"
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
                            <div className="border-t border-border/70 pt-2">
                              <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
                                Tap to open on map
                              </p>
                              <ul className="flex flex-wrap gap-1.5">
                                {turn.chartSources.map((source) => (
                                  <li key={source.id}>
                                    <button
                                      type="button"
                                      className="min-h-8 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-accent hover:bg-inset"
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
                            <div className="border-t border-border/70 pt-2">
                              <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
                                Web sources
                              </p>
                              <ul className="space-y-1.5">
                                {turn.webSources.map((src) => (
                                  <li key={src.url}>
                                    <a
                                      href={src.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex max-w-full items-center gap-1.5 text-xs text-accent hover:underline"
                                    >
                                      <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                                      <span className="truncate">{src.title}</span>
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}

                          {!turn.streaming && (turn.model || turn.durationMs) ? (
                            <p className="text-[11px] text-fg-muted">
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
                className="absolute right-4 bottom-3 z-10 inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-surface/95 px-3 py-1 text-xs font-semibold text-fg shadow-[var(--shadow-popover)] backdrop-blur-sm hover:bg-inset"
              >
                {streaming ? (
                  <span className="size-1.5 animate-pulse rounded-full bg-accent" aria-hidden="true" />
                ) : null}
                <ArrowDown className="size-3.5 text-accent" aria-hidden="true" />
                Jump to bottom
              </button>
            ) : null}
          </div>

          <form
            onSubmit={handleSubmit}
            className="shrink-0 border-t border-border bg-surface px-4 py-3"
          >
            <div className="mx-auto max-w-xl space-y-2">
              <label className="sr-only" htmlFor="android-chart-ask">
                Question
              </label>
              <textarea
                id="android-chart-ask"
                value={question}
                rows={2}
                maxLength={1500}
                disabled={Boolean(ai?.requireAuth && !user)}
                placeholder="Ask about this passage, timeline, or parallels…"
                className="w-full resize-none rounded-lg border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted disabled:opacity-60"
                onChange={(event) => setQuestion(event.target.value)}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-fg-muted">{question.trim().length}/1500</span>
                {streaming ? (
                  <button
                    type="button"
                    onClick={stopStreaming}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-inset px-4 text-sm font-semibold text-fg hover:bg-subtle/70"
                  >
                    <Square className="size-3.5" aria-hidden="true" />
                    Stop
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={question.trim().length < 2 || Boolean(ai?.requireAuth && !user)}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent disabled:opacity-50"
                  >
                    <Sparkles className="size-4" aria-hidden="true" />
                    Ask
                  </button>
                )}
              </div>
            </div>
          </form>
        </>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="mx-auto max-w-xl space-y-4 pb-6">
            {selectedRecord ? (
              <p className="text-xs text-fg-muted">
                Chart context includes{" "}
                <span className="font-semibold text-fg">{selectedRecord.name}</span>.
              </p>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-2.5">
              <label className="sr-only" htmlFor="android-chart-ask">
                Question
              </label>
              <textarea
                id="android-chart-ask"
                value={question}
                rows={3}
                maxLength={400}
                placeholder="Who was alive during the time of Noah?"
                className="w-full resize-none rounded-lg border border-border bg-inset px-3 py-2.5 text-sm text-fg placeholder:text-fg-muted"
                onChange={(event) => setQuestion(event.target.value)}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-fg-muted">{question.trim().length}/400</span>
                <button
                  type="submit"
                  disabled={question.trim().length < 2}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent-solid px-4 text-sm font-semibold text-on-accent disabled:opacity-50"
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Ask
                </button>
              </div>
            </form>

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
                    <p className="mb-2 text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
                      Tap to open on map
                    </p>
                    <ul className="flex flex-wrap gap-2">
                      {sources.map((source) => (
                        <li key={source.id}>
                          <button
                            type="button"
                            className="min-h-9 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-accent hover:bg-inset"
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
            ) : null}

            <div>
              <p className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">
                Try a question
              </p>
              <div className="flex flex-wrap gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      setQuestion(prompt);
                      runChartQuery(prompt);
                    }}
                    className="min-h-9 rounded-full border border-border bg-inset px-3 py-1.5 text-left text-xs text-fg hover:bg-subtle/70"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
