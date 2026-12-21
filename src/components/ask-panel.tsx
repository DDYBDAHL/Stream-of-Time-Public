import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ExternalLink,
  Globe,
  GripVertical,
  MessageCircle,
  PanelLeft,
  PanelRight,
  PictureInPicture2,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from "lucide-react";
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
import { clampDockWidth, clampFloatRect, useAskWindow } from "@/lib/ask-window";
import { useAuthStore } from "@/lib/auth-store";
import type { ChartSource } from "@/lib/chart-notes";
import { useStream } from "@/lib/store";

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

export function AskToggleButton() {
  const open = useAskWindow((state) => state.open);
  const toggleOpen = useAskWindow((state) => state.toggleOpen);
  const ai = useAuthStore((state) => state.config.ai);
  const aiEnabled = Boolean(ai?.enabled && ai.endpoints.length > 0);

  return (
    <button
      type="button"
      data-ask-toggle="true"
      className={`inline-flex min-h-11 items-center gap-1 rounded-md border border-border px-3 text-sm transition-colors ${open ? "bg-fg text-fg-inverse" : "bg-surface text-fg hover:bg-inset"}`}
      aria-expanded={open}
      onClick={toggleOpen}
    >
      {aiEnabled ? (
        <Sparkles className="size-4 text-accent" aria-hidden="true" />
      ) : (
        <MessageCircle className="size-4" aria-hidden="true" />
      )}
      Ask
    </button>
  );
}

export function AskPanel() {
  const open = useAskWindow((state) => state.open);
  const placement = useAskWindow((state) => state.placement);
  const dockWidth = useAskWindow((state) => state.dockWidth);
  const floatX = useAskWindow((state) => state.floatX);
  const floatY = useAskWindow((state) => state.floatY);
  const floatWidth = useAskWindow((state) => state.floatWidth);
  const floatHeight = useAskWindow((state) => state.floatHeight);
  const setOpen = useAskWindow((state) => state.setOpen);
  const setPlacement = useAskWindow((state) => state.setPlacement);
  const setDockWidth = useAskWindow((state) => state.setDockWidth);
  const setFloatRect = useAskWindow((state) => state.setFloatRect);

  const [viewport, setViewport] = useState(() =>
    typeof window !== "undefined"
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 800 },
  );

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
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const turnNodesRef = useRef(new Map<string, HTMLDivElement>());
  const scrollModeRef = useRef<AskScrollMode>("manual");
  const anchorTurnIdRef = useRef<string | null>(null);
  const anchorAssistantTurnIdRef = useRef<string | null>(null);
  const lastProgrammaticScrollTopRef = useRef<number | null>(null);

  const user = useAuthStore((state) => state.user);
  const ai = useAuthStore((state) => state.config.ai);

  const selectedId = useStream((state) => state.selectedId);
  const bookIndex = useStream((state) => state.bookIndex);
  const chapter = useStream((state) => state.chapter);
  const verse = useStream((state) => state.verse);
  const translation = useStream((state) => state.translation);
  const surah = useStream((state) => state.surah);
  const ayah = useStream((state) => state.ayah);
  const quranTranslation = useStream((state) => state.quranTranslation);
  const quranOpen = useStream((state) => state.quranOpen);
  const selectRecord = useStream((state) => state.selectRecord);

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
    const rec = selectedId ? recordById(selectedId) : undefined;
    if (rec) parts.push(rec.name);
    const book = BOOKS[bookIndex];
    if (book) parts.push(`${book.abbr} ${chapter}${verse ? `:${verse}` : ""}`);
    if (quranOpen) {
      const s = SURAHS[surah - 1];
      if (s) parts.push(`Surah ${s.number}${ayah ? `:${ayah}` : ""}`);
    }
    return parts.join(" · ");
  }, [selectedId, bookIndex, chapter, verse, quranOpen, surah, ayah]);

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

  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    offsetXInPanel: number;
    offsetYInHeader: number;
    promotedToFloat: boolean;
  } | null>(null);

  const resizeRef = useRef<{
    kind: "dock-left" | "dock-right" | "float";
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startDockWidth: number;
    startFloatX: number;
    startFloatY: number;
    startFloatWidth: number;
    startFloatHeight: number;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const effectiveDockWidth = clampDockWidth(dockWidth, viewport.width);
  const floatRect = clampFloatRect(
    { x: floatX, y: floatY, width: floatWidth, height: floatHeight },
    viewport,
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (drag && drag.pointerId === event.pointerId) {
        const dx = event.clientX - drag.startClientX;
        const dy = event.clientY - drag.startClientY;
        if (!drag.promotedToFloat) {
          if (Math.hypot(dx, dy) < 12) return;
          drag.promotedToFloat = true;
          const clamped = clampFloatRect(
            {
              x: event.clientX - drag.offsetXInPanel,
              y: event.clientY - drag.offsetYInHeader,
              width: floatWidth,
              height: floatHeight,
            },
            viewport,
          );
          setPlacement("float");
          setFloatRect({ x: clamped.x, y: clamped.y });
          drag.startClientX = event.clientX;
          drag.startClientY = event.clientY;
          drag.startX = clamped.x;
          drag.startY = clamped.y;
          return;
        }
        const clamped = clampFloatRect(
          {
            x: drag.startX + dx,
            y: drag.startY + dy,
            width: floatWidth,
            height: floatHeight,
          },
          viewport,
        );
        setFloatRect({ x: clamped.x, y: clamped.y });
        return;
      }

      const resize = resizeRef.current;
      if (resize && resize.pointerId === event.pointerId) {
        if (resize.kind === "dock-right") {
          const delta = resize.startClientX - event.clientX;
          setDockWidth(clampDockWidth(resize.startDockWidth + delta, viewport.width));
        } else if (resize.kind === "dock-left") {
          const delta = event.clientX - resize.startClientX;
          setDockWidth(clampDockWidth(resize.startDockWidth + delta, viewport.width));
        } else {
          const clamped = clampFloatRect(
            {
              x: resize.startFloatX,
              y: resize.startFloatY,
              width: resize.startFloatWidth + (event.clientX - resize.startClientX),
              height: resize.startFloatHeight + (event.clientY - resize.startClientY),
            },
            viewport,
          );
          setFloatRect({ width: clamped.width, height: clamped.height });
        }
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      if (dragRef.current?.pointerId === event.pointerId) {
        dragRef.current = null;
      }
      if (resizeRef.current?.pointerId === event.pointerId) {
        resizeRef.current = null;
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [floatWidth, floatHeight, setDockWidth, setFloatRect, setPlacement, viewport]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  function handleHeaderPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, select, input, textarea, a")) return;
    const panelRect = panelRef.current?.getBoundingClientRect();
    if (!panelRect) return;
    event.preventDefault();
    dragRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: placement === "float" ? floatRect.x : panelRect.left,
      startY: placement === "float" ? floatRect.y : Math.max(panelRect.top, 68),
      offsetXInPanel: Math.min(Math.max(event.clientX - panelRect.left, 24), floatRect.width - 24),
      offsetYInHeader: Math.min(Math.max(event.clientY - panelRect.top, 12), 48),
      promotedToFloat: placement === "float",
    };
  }

  function handleResizePointerDown(
    kind: "dock-left" | "dock-right" | "float",
    event: React.PointerEvent<HTMLDivElement>,
  ) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    resizeRef.current = {
      kind,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startDockWidth: effectiveDockWidth,
      startFloatX: floatRect.x,
      startFloatY: floatRect.y,
      startFloatWidth: floatRect.width,
      startFloatHeight: floatRect.height,
    };
  }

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
      ...(quranOpen
        ? {
            quranSurah: surah,
            quranAyah: ayah,
            quranTranslation,
          }
        : {}),
    };
  }

  function submitChart(text: string) {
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

  async function submitAi(text: string) {
    if (streaming) return;
    if (ai?.requireAuth && !user) {
      scrollModeRef.current = "follow-bottom";
      setTurns((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Sign in to your account to ask AI questions, or switch to Chart (Offline).",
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

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (text.length < 2) return;
    if (effectiveMode === "ai") {
      void submitAi(text);
    } else {
      submitChart(text);
    }
  }

  function stopStreaming() {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setTurns((prev) =>
      prev.map((turn) => (turn.streaming ? { ...turn, streaming: false } : turn)),
    );
  }

  const maxChars = effectiveMode === "ai" ? 1500 : 400;

  if (!open) return null;

  const isFloat = placement === "float";
  const panelStyle: React.CSSProperties = isFloat
    ? {
        left: floatRect.x,
        top: floatRect.y,
        width: floatRect.width,
        height: floatRect.height,
      }
    : {
        width: effectiveDockWidth,
      };
  const panelClassName = isFloat
    ? "fixed z-50 flex flex-col overflow-hidden rounded-xl border border-border bg-surface text-fg shadow-[var(--shadow-popover)]"
    : placement === "dock-left"
      ? "relative order-1 flex h-full shrink-0 flex-col overflow-hidden border-r border-border bg-surface text-fg"
      : "relative order-3 flex h-full shrink-0 flex-col overflow-hidden border-l border-border bg-surface text-fg";

  return (
    <aside
      ref={panelRef}
      aria-label={effectiveMode === "ai" ? "Ask Study AI" : "Ask the chart"}
      data-ask-window="true"
      data-ask-placement={placement}
      style={panelStyle}
      className={panelClassName}
    >
      {!isFloat ? (
        <div
          data-ask-dock-resize="true"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Ask panel"
          onPointerDown={(event) =>
            handleResizePointerDown(
              placement === "dock-left" ? "dock-left" : "dock-right",
              event,
            )
          }
          className={`absolute inset-y-0 z-20 w-1.5 cursor-col-resize transition-colors hover:bg-accent/30 ${
            placement === "dock-left" ? "right-0" : "left-0"
          }`}
        />
      ) : null}

      <div
        data-ask-drag-handle="true"
        onPointerDown={handleHeaderPointerDown}
        className="shrink-0 cursor-grab border-b border-border bg-chrome/60 px-3 py-2.5 select-none active:cursor-grabbing"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-1.5">
            <GripVertical className="mt-1 size-3.5 shrink-0 text-fg-muted" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-serif text-lg leading-tight">
                {effectiveMode === "ai" ? "Ask Study AI" : "Ask the chart"}
              </p>
              <p className="truncate text-[11px] text-fg-muted">
                {effectiveMode === "ai"
                  ? contextSummary
                    ? `Context: ${contextSummary}`
                    : "Grounded in Ussher chronology & scripture"
                  : "Searches names, lifespans, reigns, family lines, and dates locally."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <div
              role="group"
              aria-label="Ask window placement"
              className="inline-flex shrink-0 items-center rounded-md border border-border bg-surface p-0.5"
            >
              <button
                type="button"
                data-ask-place="dock-left"
                aria-label="Dock Ask panel left"
                title="Dock left"
                aria-pressed={placement === "dock-left"}
                onClick={() => setPlacement("dock-left")}
                className={`inline-flex size-7 items-center justify-center rounded transition-colors ${
                  placement === "dock-left"
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:bg-inset hover:text-fg"
                }`}
              >
                <PanelLeft className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-ask-place="float"
                aria-label="Float Ask window"
                title="Float & move anywhere"
                aria-pressed={placement === "float"}
                onClick={() => setPlacement("float")}
                className={`inline-flex size-7 items-center justify-center rounded transition-colors ${
                  placement === "float"
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:bg-inset hover:text-fg"
                }`}
              >
                <PictureInPicture2 className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-ask-place="dock-right"
                aria-label="Dock Ask panel right"
                title="Dock right"
                aria-pressed={placement === "dock-right"}
                onClick={() => setPlacement("dock-right")}
                className={`inline-flex size-7 items-center justify-center rounded transition-colors ${
                  placement === "dock-right"
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:bg-inset hover:text-fg"
                }`}
              >
                <PanelRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              data-ask-close="true"
              aria-label="Close Ask panel"
              title="Close"
              onClick={() => setOpen(false)}
              className="inline-flex size-7 items-center justify-center rounded-md text-fg-soft hover:bg-inset hover:text-fg"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {aiEnabled ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <div
              role="tablist"
              aria-label="Ask mode"
              className="inline-flex shrink-0 rounded-md border border-border bg-surface p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === "ai"}
                onClick={() => setModeOverride("ai")}
                className={`inline-flex min-h-6 items-center gap-1 rounded px-2 text-[11px] font-semibold transition-colors ${
                  effectiveMode === "ai"
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:text-fg"
                }`}
              >
                <Sparkles className="size-3" aria-hidden="true" />
                AI
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === "chart"}
                onClick={() => setModeOverride("chart")}
                className={`inline-flex min-h-6 items-center rounded px-2 text-[11px] font-semibold transition-colors ${
                  effectiveMode === "chart"
                    ? "bg-fg text-fg-inverse"
                    : "text-fg-soft hover:text-fg"
                }`}
              >
                Chart
              </button>
            </div>

            {effectiveMode === "ai" && ai ? (
              <>
                {canSwitchEndpoint ? (
                  <select
                    aria-label="AI model endpoint"
                    value={activeEndpointId}
                    onChange={(event) => setSelectedEndpointId(event.target.value)}
                    className="min-h-7 max-w-full rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-fg"
                  >
                    {ai.endpoints.map((ep) => (
                      <option key={ep.id} value={ep.id}>
                        {ep.label} ({ep.model})
                      </option>
                    ))}
                  </select>
                ) : activeEndpoint ? (
                  <span className="inline-flex min-h-7 items-center rounded-md border border-border bg-inset px-2 text-[11px] text-fg-muted">
                    {activeEndpoint.label} · {activeEndpoint.model}
                  </span>
                ) : null}

                {ai.webSearchEnabled ? (
                  <button
                    type="button"
                    aria-pressed={useWebSearch}
                    onClick={() => setUseWebSearch((prev) => !prev)}
                    className={`inline-flex min-h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                      useWebSearch
                        ? "border-accent bg-highlight text-accent"
                        : "border-border bg-surface text-fg-soft hover:text-fg"
                    }`}
                  >
                    <Globe className="size-3" aria-hidden="true" />
                    Web search
                  </button>
                ) : null}

                {turns.length > 0 && !streaming ? (
                  <button
                    type="button"
                    onClick={clearConversation}
                    className="ml-auto inline-flex min-h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] text-fg-muted hover:text-fg"
                  >
                    <RotateCcw className="size-3" aria-hidden="true" />
                    Clear
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}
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
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3"
                >
                  {ai?.requireAuth && !user ? (
                    <div className="rounded-lg border border-border bg-inset/70 p-3 text-xs text-fg-muted">
                      <p className="font-semibold text-fg">Sign in required for AI Study</p>
                      <p className="mt-1">
                        Use the Sign in button in the top bar to ask AI questions, or switch to{" "}
                        <button
                          type="button"
                          onClick={() => setModeOverride("chart")}
                          className="font-semibold text-accent underline"
                        >
                          Chart (Offline)
                        </button>
                        .
                      </p>
                    </div>
                  ) : turns.length === 0 ? (
                    <p className="text-xs leading-relaxed text-fg-muted">
                      Ask a one-shot question or start a short study conversation grounded in the
                      currently open passage and Ussher chart.
                    </p>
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
                            ? "ml-6 rounded-lg bg-inset px-3 py-2 text-sm text-fg"
                            : "space-y-2 rounded-lg border border-border bg-canvas/50 px-3 py-2.5 text-fg"
                        }
                      >
                        {turn.role === "user" ? (
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">
                            {turn.content}
                          </p>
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
                              <p className="text-[11px] text-fg-muted">
                                Web search skipped: {turn.webSearchError}
                              </p>
                            ) : null}

                            {turn.chartSources && turn.chartSources.length > 0 ? (
                              <ul className="flex flex-wrap gap-1.5 pt-1">
                                {turn.chartSources.map((source) => (
                                  <li key={source.id}>
                                    <button
                                      type="button"
                                      className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-accent hover:bg-inset"
                                      onClick={() => {
                                        selectRecord(source.id, { keepPassage: true });
                                      }}
                                    >
                                      {source.name}
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            ) : null}

                            {turn.webSources && turn.webSources.length > 0 ? (
                              <div className="border-t border-border/70 pt-1.5">
                                <p className="mb-1 text-[10px] font-semibold tracking-wide text-fg-muted uppercase">
                                  Web sources
                                </p>
                                <ul className="space-y-1">
                                  {turn.webSources.map((src) => (
                                    <li key={src.url}>
                                      <a
                                        href={src.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex max-w-full items-center gap-1 text-[11px] text-accent hover:underline"
                                      >
                                        <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                                        <span className="truncate">{src.title}</span>
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ) : null}

                            {!turn.streaming && (turn.model || turn.durationMs) ? (
                              <p className="text-[10px] text-fg-muted">
                                {[
                                  turn.model,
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

                {showJumpToBottom && turns.length > 0 ? (
                  <button
                    type="button"
                    data-ask-jump-bottom="true"
                    onClick={jumpToBottom}
                    className="absolute right-3 bottom-3 z-10 inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-surface/95 px-3 py-1 text-xs font-semibold text-fg shadow-[var(--shadow-popover)] backdrop-blur-sm hover:bg-inset"
                  >
                    {streaming ? (
                      <span
                        className="size-1.5 animate-pulse rounded-full bg-accent"
                        aria-hidden="true"
                      />
                    ) : null}
                    <ArrowDown className="size-3.5 text-accent" aria-hidden="true" />
                    Jump to bottom
                  </button>
                ) : null}
              </div>

              <form onSubmit={submit} className="shrink-0 border-t border-border bg-surface p-3">
                <label className="sr-only" htmlFor="chart-ask">
                  Question
                </label>
                <textarea
                  id="chart-ask"
                  value={question}
                  rows={2}
                  maxLength={maxChars}
                  disabled={Boolean(ai?.requireAuth && !user)}
                  placeholder="Ask about this passage, chronology, or parallels…"
                  className="w-full resize-none rounded-md border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted disabled:opacity-60"
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.stopPropagation();
                      setOpen(false);
                    }
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      const text = question.trim();
                      if (text.length >= 2 && !streaming) {
                        void submitAi(text);
                      }
                    }
                  }}
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-fg-muted">
                    Enter to send · Shift+Enter newline
                  </span>
                  {streaming ? (
                    <button
                      type="button"
                      onClick={stopStreaming}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-inset px-3 text-xs font-semibold text-fg hover:bg-subtle/70"
                    >
                      <Square className="size-3" aria-hidden="true" />
                      Stop
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={question.trim().length < 2 || Boolean(ai?.requireAuth && !user)}
                      className="min-h-9 rounded-md bg-accent-solid px-3 text-xs font-semibold text-on-accent disabled:opacity-50"
                    >
                      Ask
                    </button>
                  )}
                </div>
              </form>
            </>
          ) : (
            <form onSubmit={submit} className="min-h-0 flex-1 overflow-y-auto p-3">
              <label className="sr-only" htmlFor="chart-ask">
                Question
              </label>
              <textarea
                id="chart-ask"
                value={question}
                rows={3}
                maxLength={400}
                placeholder="Who was alive during the time of Noah?"
                className="w-full resize-none rounded-md border border-border bg-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted"
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.stopPropagation();
                    setOpen(false);
                  }
                }}
              />
              <button
                type="submit"
                disabled={question.trim().length < 2}
                className="mt-2 min-h-11 rounded-md bg-accent-solid px-3 text-sm font-semibold text-on-accent disabled:opacity-50"
              >
                Ask
              </button>
              {answer ? (
                <div className={`mt-3 ${failed ? "text-fg-muted" : "text-fg"}`}>
                  {failed ? (
                    <p className="text-sm leading-relaxed text-pretty">{answer}</p>
                  ) : (
                    <MarkdownText text={answer} />
                  )}
                </div>
              ) : null}
              {sources.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {sources.map((source) => (
                    <li key={source.id}>
                      <button
                        type="button"
                        className="rounded-md border border-border bg-inset/60 px-2 py-1 text-xs text-fg hover:bg-inset"
                        onClick={() => {
                          selectRecord(source.id, { keepPassage: true });
                        }}
                      >
                        {source.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </form>
          )}

      {isFloat ? (
        <div
          data-ask-resize-handle="true"
          role="separator"
          aria-label="Resize Ask window"
          onPointerDown={(event) => handleResizePointerDown("float", event)}
          className="absolute right-0 bottom-0 z-20 flex size-5 cursor-nwse-resize items-end justify-end p-1 text-fg-muted hover:text-fg"
        >
          <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden="true">
            <path
              d="M11 1L1 11M11 5L5 11M11 9L9 11"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      ) : null}
    </aside>
  );
}

export function MarkdownText({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let para: string[] = [];
  let list: { kind: "ul" | "ol"; items: string[] } | null = null;
  let key = 0;

  function flushPara() {
    const body = para.join(" ").trim();
    para = [];
    if (!body) return;
    blocks.push(
      <p key={key} className="text-sm leading-relaxed text-pretty">
        {renderInline(body, key)}
      </p>,
    );
    key += 1;
  }

  function flushList() {
    if (!list) return;
    const current = list;
    list = null;
    const Tag = current.kind === "ul" ? "ul" : "ol";
    blocks.push(
      <Tag
        key={key}
        className={`text-sm ${current.kind === "ul" ? "list-disc" : "list-decimal"} space-y-1 pl-4`}
      >
        {current.items.map((item, index) => (
          <li key={index} className="leading-relaxed text-pretty">
            {renderInline(item, key + index + 1)}
          </li>
        ))}
      </Tag>,
    );
    key += 1;
  }

  for (const raw of lines) {
    const line = raw.trim();
    const heading = /^#{1,3}\s+(.+)$/.exec(line);
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    if (heading) {
      flushPara();
      flushList();
      blocks.push(
        <p key={key} className="text-sm font-semibold leading-snug text-fg">
          {renderInline(heading[1] ?? "", key)}
        </p>,
      );
      key += 1;
      continue;
    }
    if (bullet && !line.startsWith("**")) {
      flushPara();
      if (!list || list.kind !== "ul") {
        flushList();
        list = { kind: "ul", items: [] };
      }
      list.items.push(bullet[1] ?? "");
      continue;
    }
    if (numbered) {
      flushPara();
      if (!list || list.kind !== "ol") {
        flushList();
        list = { kind: "ol", items: [] };
      }
      list.items.push(numbered[1] ?? "");
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();

  return <div className="space-y-2">{blocks}</div>;
}

const INLINE =
  /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|`([^`]+)`|\*([^*]+)\*|_([^_\s][^_]*)_/g;

function renderInline(text: string, keyBase: number): React.ReactNode[] {
  INLINE.lastIndex = 0;
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(INLINE)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(text.slice(last, start));
    const key = `${keyBase}-${index}`;
    if (match[1] && match[2]) {
      nodes.push(
        <a key={key} href={match[2]} target="_blank" rel="noreferrer" className="underline">
          {match[1]}
        </a>,
      );
    } else if (match[3] || match[4]) {
      nodes.push(
        <strong key={key} className="font-semibold">
          {match[3] || match[4]}
        </strong>,
      );
    } else if (match[5]) {
      nodes.push(
        <code key={key} className="rounded bg-inset px-1">
          {match[5]}
        </code>,
      );
    } else if (match[6] || match[7]) {
      nodes.push(<em key={key}>{match[6] || match[7]}</em>);
    }
    last = start + match[0].length;
    index += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}
