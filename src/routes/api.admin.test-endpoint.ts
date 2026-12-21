import { createFileRoute } from "@tanstack/react-router";
import type { AiProviderKind, AiThinkingMode } from "@/lib/ai-types";
import {
  fetchEndpointModels,
  testLlmEndpoint,
  testSearxngEndpoint,
} from "@/lib/server/ai";
import {
  AiConfigError,
  canReuseStoredApiKey,
  getStoredEndpointById,
  normalizeHttpUrl,
} from "@/lib/server/ai-config";
import {
  AuthError,
  handleCorsPreflight,
  isHttpsRequest,
  jsonResponse,
  requireAdmin,
} from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { assertSameOriginForCookieAuth, readJsonBody } from "@/lib/server/security";

export const Route = createFileRoute("/api/admin/test-endpoint")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => handleCorsPreflight(request),
      POST: async ({ request }) => {
        try {
          assertSameOriginForCookieAuth(request, isHttpsRequest(request));
          const db = getDb();
          requireAdmin(db, request);

          const body = await readJsonBody(request, 64 * 1024);

          const kind = body.kind;
          if (kind === "searxng") {
            const url = normalizeHttpUrl(
              typeof body.url === "string" ? body.url : "",
              "SearXNG URL",
            );
            const result = await testSearxngEndpoint(url);
            return jsonResponse(request, result);
          }

          if (kind !== "llm" && kind !== "models") {
            return jsonResponse(
              request,
              { error: "Test kind must be 'llm', 'models', or 'searxng'." },
              { status: 400 },
            );
          }

          const rawEndpoint =
            body.endpoint && typeof body.endpoint === "object" && !Array.isArray(body.endpoint)
              ? (body.endpoint as Record<string, unknown>)
              : null;
          if (!rawEndpoint) {
            return jsonResponse(request, { error: "Endpoint details are required." }, { status: 400 });
          }

          const baseUrl = normalizeHttpUrl(
            typeof rawEndpoint.baseUrl === "string" ? rawEndpoint.baseUrl : "",
            "Endpoint URL",
          );
          const provider: AiProviderKind =
            rawEndpoint.provider === "ollama" || rawEndpoint.provider === "openai"
              ? rawEndpoint.provider
              : baseUrl.toLowerCase().includes(":11434") || baseUrl.toLowerCase().includes("ollama")
                ? "ollama"
                : "openai";

          const storedId =
            typeof body.storedEndpointId === "string"
              ? body.storedEndpointId.trim()
              : typeof rawEndpoint.id === "string"
                ? rawEndpoint.id.trim()
                : "";
          const stored = storedId ? getStoredEndpointById(db, storedId) : undefined;
          const incomingKey =
            typeof rawEndpoint.apiKey === "string" ? rawEndpoint.apiKey.trim() : "";
          const apiKey = rawEndpoint.clearApiKey
            ? ""
            : incomingKey ||
              (stored && canReuseStoredApiKey(stored.baseUrl, baseUrl) ? stored.apiKey : "");

          if (kind === "models") {
            const result = await fetchEndpointModels({ provider, baseUrl, apiKey });
            return jsonResponse(request, result);
          }

          const model = typeof rawEndpoint.model === "string" ? rawEndpoint.model.trim() : "";
          if (!model) {
            return jsonResponse(
              request,
              { error: "Model name is required to test the endpoint." },
              { status: 400 },
            );
          }
          const thinking: AiThinkingMode =
            rawEndpoint.thinking === "off" ||
            rawEndpoint.thinking === "default" ||
            rawEndpoint.thinking === "on"
              ? rawEndpoint.thinking
              : provider === "ollama"
                ? "off"
                : "default";
          const numCtx =
            typeof rawEndpoint.numCtx === "number" && Number.isFinite(rawEndpoint.numCtx)
              ? rawEndpoint.numCtx
              : 8192;

          const result = await testLlmEndpoint({
            provider,
            baseUrl,
            model,
            apiKey,
            thinking,
            numCtx,
          });
          return jsonResponse(request, result);
        } catch (error) {
          if (error instanceof AuthError || error instanceof AiConfigError) {
            return jsonResponse(request, { error: error.message }, { status: error.status });
          }
          return jsonResponse(
            request,
            { error: "Could not test endpoint." },
            { status: 500 },
          );
        }
      },
    },
  },
});
