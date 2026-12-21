import { createFileRoute } from "@tanstack/react-router";
import type { AskContextPayload, AskWebSource } from "@/lib/ai-types";
import { askChart } from "@/lib/ask-chart";
import {
  acquireAiStreamSlot,
  buildAskSystemPrompt,
  checkAiRateLimit,
  sanitizeAskMessages,
  searchSearxng,
  streamAiCompletion,
} from "@/lib/server/ai";
import { getEffectiveAccessConfig } from "@/lib/server/access-config";
import { getEffectiveAiConfig } from "@/lib/server/ai-config";
import {
  AuthError,
  authenticateRequest,
  corsHeaders,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  logActivity,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import {
  assertSameOriginForCookieAuth,
  getBaseSecurityHeaders,
  getClientIp,
  isNativeClientRequest,
  readJsonBody,
} from "@/lib/server/security";

function formatSseEvent(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function sanitizeContext(raw: unknown): AskContextPayload | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  return {
    selectedRecordId:
      typeof obj.selectedRecordId === "string" ? obj.selectedRecordId.slice(0, 120) : null,
    bibleBookIndex:
      typeof obj.bibleBookIndex === "number" && Number.isInteger(obj.bibleBookIndex)
        ? obj.bibleBookIndex
        : undefined,
    bibleChapter:
      typeof obj.bibleChapter === "number" && Number.isInteger(obj.bibleChapter)
        ? obj.bibleChapter
        : undefined,
    bibleVerse:
      typeof obj.bibleVerse === "number" && Number.isInteger(obj.bibleVerse)
        ? obj.bibleVerse
        : null,
    bibleTranslation:
      typeof obj.bibleTranslation === "string" ? obj.bibleTranslation.slice(0, 20) : undefined,
    quranSurah:
      typeof obj.quranSurah === "number" && Number.isInteger(obj.quranSurah)
        ? obj.quranSurah
        : undefined,
    quranAyah:
      typeof obj.quranAyah === "number" && Number.isInteger(obj.quranAyah) ? obj.quranAyah : null,
    quranTranslation:
      typeof obj.quranTranslation === "string" ? obj.quranTranslation.slice(0, 20) : undefined,
  };
}

export const Route = createFileRoute("/api/ask")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      POST: async ({ request }) => {
        try {
          const https = isHttpsRequest(request);
          if (!isNativeClientRequest(request) || request.headers.has("cookie")) {
            assertSameOriginForCookieAuth(request, https);
          }

          const db = getDb();
          const { config } = getEffectiveAiConfig(db);
          if (!config.enabled || config.endpoints.length === 0) {
            return jsonResponse(
              request,
              { error: "AI assistant is not configured on this server." },
              { status: 503 },
            );
          }

          const access = getEffectiveAccessConfig(db).config;
          const user = authenticateRequest(db, request);
          if ((config.requireAuth || access.requireLogin) && !user) {
            return jsonResponse(request, { error: "Sign in to use AI Ask." }, { status: 401 });
          }

          const ip = getClientIp(request);
          const rateKey = user?.id ?? ip;
          const retryAfter = checkAiRateLimit(rateKey);
          if (retryAfter != null) {
            return jsonResponse(
              request,
              { error: "Too many AI questions in a short period. Please wait a moment." },
              { status: 429, headers: { "Retry-After": String(retryAfter) } },
            );
          }

          const body = await readJsonBody(request, 128 * 1024);

          const messages = sanitizeAskMessages(body.messages, config.maxTurns);
          const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
          if (!lastUserMessage) {
            return jsonResponse(request, { error: "A question is required." }, { status: 400 });
          }

          const requestedEndpointId =
            typeof body.endpointId === "string" ? body.endpointId.trim() : "";
          const canSwitch = user?.role === "admin" || config.allowUserEndpointSwitch;
          const endpoint =
            (canSwitch && requestedEndpointId
              ? config.endpoints.find((ep) => ep.id === requestedEndpointId)
              : undefined) ??
            config.endpoints.find((ep) => ep.id === config.activeEndpointId) ??
            config.endpoints[0];

          const releaseSlot = acquireAiStreamSlot(rateKey);
          if (!releaseSlot) {
            return jsonResponse(
              request,
              { error: "Too many active AI requests. Please wait for the current reply to finish." },
              { status: 429, headers: { "Retry-After": "10" } },
            );
          }

          const isAdmin = user?.role === "admin";
          try {
            const context = sanitizeContext(body.context);
            const chartResult = askChart(
              lastUserMessage.content.slice(0, 400),
              context?.selectedRecordId,
            );

            const wantsWebSearch = Boolean(body.useWebSearch);
            let webSources: AskWebSource[] = [];
            let webSearchError: string | undefined;
            if (wantsWebSearch && config.searxngEnabled && config.searxngUrl) {
              try {
                webSources = await searchSearxng(config.searxngUrl, lastUserMessage.content);
              } catch (error) {
                console.error("[api/ask] SearXNG search failed:", error);
                webSearchError = isAdmin
                  ? error instanceof Error
                    ? error.message
                    : "SearXNG web search failed."
                  : "Web search is temporarily unavailable.";
              }
            }

            const systemPrompt = buildAskSystemPrompt({
              question: lastUserMessage.content,
              context,
              chartResult,
              webSources,
              extraPrompt: config.systemPromptExtra,
            });

            const startedAt = Date.now();
            const abortController = new AbortController();
            const timeout = setTimeout(() => abortController.abort(), 300_000);
            const onRequestAbort = () => abortController.abort();
            request.signal.addEventListener("abort", onRequestAbort, { once: true });

            const stream = new ReadableStream<Uint8Array>({
              async start(controller) {
                let closed = false;
                const safeEnqueue = (chunk: Uint8Array) => {
                  if (closed) return;
                  try {
                    controller.enqueue(chunk);
                  } catch {
                    closed = true;
                  }
                };
                const safeClose = () => {
                  if (closed) return;
                  closed = true;
                  try {
                    controller.close();
                  } catch {
                    // Ignore already closed stream
                  }
                };

                try {
                  safeEnqueue(
                    formatSseEvent("meta", {
                      endpointId: endpoint.id,
                      endpointLabel: endpoint.label,
                      model: endpoint.model,
                      chartSources: chartResult.sources,
                      webSources,
                      ...(webSearchError ? { webSearchError } : {}),
                    }),
                  );

                  await streamAiCompletion({
                    endpoint,
                    messages: [{ role: "system", content: systemPrompt }, ...messages],
                    maxTokens: config.maxTokens,
                    signal: abortController.signal,
                    onDelta: (text) => {
                      safeEnqueue(formatSseEvent("delta", { text }));
                    },
                  });

                  const durationMs = Date.now() - startedAt;
                  safeEnqueue(formatSseEvent("done", { durationMs }));

                  try {
                    logActivity(db, {
                      userId: user?.id ?? null,
                      username: user?.username ?? null,
                      action: "ask_ai",
                      detail: lastUserMessage.content.slice(0, 140),
                      meta: {
                        ok: true,
                        endpointId: endpoint.id,
                        model: endpoint.model,
                        webSearch: webSources.length > 0,
                        durationMs,
                      },
                    });
                  } catch {
                    // Never fail response due to activity logging
                  }
                } catch (error) {
                  const durationMs = Date.now() - startedAt;
                  if (!abortController.signal.aborted) {
                    const rawMessage =
                      error instanceof Error ? error.message : "AI endpoint failed to respond.";
                    console.error("[api/ask] AI completion failed:", error);
                    const clientMessage = isAdmin
                      ? rawMessage
                      : "AI service failed to respond. Please try again shortly.";
                    safeEnqueue(formatSseEvent("error", { error: clientMessage }));
                    try {
                      logActivity(db, {
                        userId: user?.id ?? null,
                        username: user?.username ?? null,
                        action: "ask_ai",
                        detail: lastUserMessage.content.slice(0, 140),
                        meta: {
                          ok: false,
                          endpointId: endpoint.id,
                          model: endpoint.model,
                          durationMs,
                          error: rawMessage.slice(0, 180),
                        },
                      });
                    } catch {
                      // Ignore logging errors
                    }
                  }
                } finally {
                  clearTimeout(timeout);
                  request.signal.removeEventListener("abort", onRequestAbort);
                  releaseSlot();
                  safeClose();
                }
              },
              cancel() {
                abortController.abort();
                releaseSlot();
              },
            });

            return new Response(stream, {
              status: 200,
              headers: {
                "Content-Type": "text/event-stream; charset=utf-8",
                "Cache-Control": "no-store, no-transform",
                Connection: "keep-alive",
                "X-Accel-Buffering": "no",
                ...getBaseSecurityHeaders(https),
                ...corsHeaders(request),
              },
            });
          } catch (innerError) {
            releaseSlot();
            throw innerError;
          }
        } catch (error) {
          if (error instanceof AuthError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(
            request,
            { error: "AI request failed." },
            { status: 500 },
          );
        }
      },
    },
  },
});
