import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import type { PublicUser } from "../auth-types.ts";
import { getEffectiveAccessConfig } from "./access-config.ts";
import { authenticateRequest, corsHeaders, isHttpsRequest } from "./auth.ts";
import { AuthError, getBaseSecurityHeaders } from "./security.ts";

const SCRIPTURE_ALLOWLIST: Record<"bibles" | "quran", ReadonlySet<string>> = {
  bibles: new Set(["bsb", "web", "asv", "kjv"]),
  quran: new Set(["itani", "pickthall", "arabic"]),
};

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

export function resolveScriptureFilePath(
  collection: string,
  id: string,
  rootDir = resolveScriptureRoot(),
): string {
  const col = typeof collection === "string" ? collection.trim().toLowerCase() : "";
  if (col !== "bibles" && col !== "quran") {
    throw new AuthError(404, "Scripture text not found.");
  }

  const normalizedId =
    typeof id === "string" ? id.trim().toLowerCase().replace(/\.json$/, "") : "";
  if (!normalizedId || !SCRIPTURE_ALLOWLIST[col].has(normalizedId)) {
    throw new AuthError(404, "Scripture text not found.");
  }

  return join(rootDir, col, `${normalizedId}.json`);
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

export async function serveScriptureResponse(
  request: Request,
  collection: string,
  id: string,
  rootDir?: string,
): Promise<Response> {
  const filePath = resolveScriptureFilePath(collection, id, rootDir);
  let fileStat: Awaited<ReturnType<typeof stat>>;
  try {
    fileStat = await stat(filePath);
  } catch {
    throw new AuthError(404, "Scripture text not found.");
  }
  if (!fileStat.isFile()) {
    throw new AuthError(404, "Scripture text not found.");
  }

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
