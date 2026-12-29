import type { DatabaseSync } from "node:sqlite";
import { logActivity } from "./activity.ts";

export class AuthError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function isTruthyEnv(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === "true";
}

export function isTrustedProxyMode(): boolean {
  return (
    isTruthyEnv(process.env.TRUST_PROXY) ||
    isTruthyEnv(process.env.TRUST_CF_HEADERS) ||
    isTruthyEnv(process.env.TRUST_CF_ACCESS)
  );
}

export function areNativeClientsAllowed(): boolean {
  return process.env.ALLOW_NATIVE_CLIENTS?.trim().toLowerCase() !== "false";
}

function readDirectPeerIp(request: Request): string | null {
  const reqAny = request as unknown as {
    context?: { clientAddress?: unknown };
    ip?: unknown;
    runtime?: { node?: { req?: { socket?: { remoteAddress?: unknown } } } };
  };
  const candidates = [
    reqAny.context?.clientAddress,
    reqAny.ip,
    reqAny.runtime?.node?.req?.socket?.remoteAddress,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}

export function getClientIp(request: Request): string {
  const trustCf =
    isTruthyEnv(process.env.TRUST_CF_HEADERS) || isTruthyEnv(process.env.TRUST_CF_ACCESS);
  if (trustCf) {
    const cfIp = request.headers.get("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;
  }

  if (isTruthyEnv(process.env.TRUST_PROXY)) {
    const xff = request.headers.get("x-forwarded-for");
    if (xff) {
      const parts = xff
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) {
        const parsedHops = Number.parseInt(process.env.TRUST_PROXY_HOPS || "1", 10);
        const hops = Math.max(1, Number.isFinite(parsedHops) ? parsedHops : 1);
        const index = Math.max(0, parts.length - hops);
        const chosen = parts[index];
        if (chosen) return chosen;
      }
    }
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  }

  return readDirectPeerIp(request) ?? "unknown";
}

export class SlidingWindowRateLimiter {
  readonly windowMs: number;
  readonly maxAttempts: number;
  readonly maxBuckets: number;
  private buckets = new Map<string, number[]>();

  constructor(opts: { windowMs: number; maxAttempts: number; maxBuckets?: number }) {
    this.windowMs = opts.windowMs;
    this.maxAttempts = opts.maxAttempts;
    this.maxBuckets = opts.maxBuckets ?? 5000;
  }

  private evictIfNeeded(now: number): void {
    if (this.buckets.size < this.maxBuckets) return;
    for (const [bucketKey, timestamps] of this.buckets.entries()) {
      const latest = timestamps[timestamps.length - 1];
      if (latest === undefined || now - latest >= this.windowMs) {
        this.buckets.delete(bucketKey);
      }
    }
    while (this.buckets.size >= this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
  }

  check(key: string, now = Date.now()): number | null {
    const existing = this.buckets.get(key);
    if (!existing) return null;
    const active = existing.filter((ts) => now - ts < this.windowMs);
    if (active.length === 0) {
      this.buckets.delete(key);
      return null;
    }
    this.buckets.set(key, active);
    if (active.length >= this.maxAttempts) {
      const oldest = active[0] ?? now;
      return Math.max(1, Math.ceil((this.windowMs - (now - oldest)) / 1000));
    }
    return null;
  }

  record(key: string, now = Date.now()): void {
    const existing = this.buckets.get(key);
    const active = existing ? existing.filter((ts) => now - ts < this.windowMs) : [];
    if (!existing) {
      this.evictIfNeeded(now);
    }
    active.push(now);
    this.buckets.set(key, active);
  }

  checkAndRecord(key: string, now = Date.now()): number | null {
    const existing = this.buckets.get(key);
    const active = existing ? existing.filter((ts) => now - ts < this.windowMs) : [];
    if (active.length >= this.maxAttempts) {
      const oldest = active[0] ?? now;
      this.buckets.set(key, active);
      return Math.max(1, Math.ceil((this.windowMs - (now - oldest)) / 1000));
    }
    if (!existing) {
      this.evictIfNeeded(now);
    }
    active.push(now);
    this.buckets.set(key, active);
    return null;
  }

  clearKey(key: string): void {
    this.buckets.delete(key);
  }

  reset(): void {
    this.buckets.clear();
  }

  size(): number {
    return this.buckets.size;
  }
}

export function assertSameOriginForCookieAuth(request: Request, isHttps: boolean): void {
  const authHeader = request.headers.get("authorization");
  if (
    authHeader &&
    authHeader.toLowerCase().startsWith("bearer ") &&
    authHeader.slice(7).trim().length > 0
  ) {
    return;
  }

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site" || secFetchSite === "same-site") {
    throw new AuthError(403, "Cross-site request blocked.", "CSRF_BLOCKED");
  }

  const allowedHosts = new Set<string>();
  try {
    const parsedReqUrl = new URL(request.url);
    if (parsedReqUrl.host) {
      allowedHosts.add(parsedReqUrl.host.toLowerCase());
    }
  } catch {
    // Ignore malformed request.url
  }

  const hostHeader = request.headers.get("host")?.trim().toLowerCase();
  if (hostHeader) {
    allowedHosts.add(hostHeader);
  }

  if (isTrustedProxyMode()) {
    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    if (forwardedHost) {
      allowedHosts.add(forwardedHost);
    }
  }

  const expectedProto = isHttps ? "https:" : "http:";

  const originHeader = request.headers.get("origin");
  if (originHeader !== null) {
    const trimmedOrigin = originHeader.trim();
    if (!trimmedOrigin || trimmedOrigin === "null") {
      throw new AuthError(403, "Cross-site request blocked.", "CSRF_BLOCKED");
    }
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(trimmedOrigin);
    } catch {
      throw new AuthError(403, "Cross-site request blocked.", "CSRF_BLOCKED");
    }
    const hostAllowed = allowedHosts.has(parsedOrigin.host.toLowerCase());
    const protoAllowed = parsedOrigin.protocol === expectedProto;
    if (!hostAllowed || !protoAllowed) {
      throw new AuthError(403, "Cross-site request blocked.", "CSRF_BLOCKED");
    }
    return;
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader !== null && refererHeader.trim() !== "") {
    let parsedReferer: URL;
    try {
      parsedReferer = new URL(refererHeader.trim());
    } catch {
      throw new AuthError(403, "Cross-site request blocked.", "CSRF_BLOCKED");
    }
    if (
      !allowedHosts.has(parsedReferer.host.toLowerCase()) ||
      parsedReferer.protocol !== expectedProto
    ) {
      throw new AuthError(403, "Cross-site request blocked.", "CSRF_BLOCKED");
    }
    return;
  }

  if (request.headers.has("cookie") && secFetchSite !== "same-origin") {
    throw new AuthError(403, "Cross-site request blocked.", "CSRF_BLOCKED");
  }
}

export async function readJsonBody<T = Record<string, unknown>>(
  request: Request,
  maxBytes: number,
): Promise<T> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    throw new AuthError(415, "Content-Type must be application/json.");
  }

  const contentLengthRaw = request.headers.get("content-length");
  if (contentLengthRaw !== null && contentLengthRaw.trim() !== "") {
    const contentLength = Number.parseInt(contentLengthRaw.trim(), 10);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      throw new AuthError(413, "Request payload is too large.");
    }
  }

  let rawText: string;
  if (!request.body) {
    rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
      throw new AuthError(413, "Request payload is too large.");
    }
  } else {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new AuthError(413, "Request payload is too large.");
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    rawText = Buffer.concat(chunks, totalBytes).toString("utf8");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new AuthError(400, "Invalid JSON body.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new AuthError(400, "Invalid JSON body.");
  }

  return parsed as T;
}

export function isNativeClientRequest(request: Request): boolean {
  if (!areNativeClientsAllowed()) {
    return false;
  }
  if (request.headers.get("x-auth-client")?.trim().toLowerCase() === "native") {
    return true;
  }
  const origin = request.headers.get("origin")?.trim();
  return (
    origin === "capacitor://localhost" ||
    origin === "http://localhost" ||
    origin === "https://localhost"
  );
}

const SECURITY_LOG_MAX_KEYS = 2000;
const securityLogLastWritten = new Map<string, number>();

export interface SecurityEventInput {
  action: string;
  userId?: string | null;
  username?: string | null;
  detail?: string | null;
  meta?: Record<string, unknown> | null;
  throttleMs?: number;
}

export function logSecurityEvent(
  db: DatabaseSync | null,
  request: Request | null,
  input: SecurityEventInput,
): void {
  const action = input.action.trim().slice(0, 64);
  if (!action) return;
  const ip = request ? getClientIp(request) : "unknown";
  let path = "";
  if (request) {
    try {
      path = new URL(request.url).pathname;
    } catch {
      path = "";
    }
  }
  const username = input.username?.trim().slice(0, 64) || null;
  const detail = input.detail ? String(input.detail).trim().slice(0, 300) : null;
  const throttleMs = input.throttleMs ?? 60_000;
  const key = `${action}:${ip}:${username ?? ""}`;
  const now = Date.now();

  const last = securityLogLastWritten.get(key);
  if (last !== undefined && throttleMs > 0 && now - last < throttleMs) {
    return;
  }
  if (!securityLogLastWritten.has(key) && securityLogLastWritten.size >= SECURITY_LOG_MAX_KEYS) {
    for (const [k, ts] of securityLogLastWritten.entries()) {
      if (now - ts >= 60_000) {
        securityLogLastWritten.delete(k);
      }
    }
    while (securityLogLastWritten.size >= SECURITY_LOG_MAX_KEYS) {
      const oldest = securityLogLastWritten.keys().next().value;
      if (oldest === undefined) break;
      securityLogLastWritten.delete(oldest);
    }
  }
  securityLogLastWritten.set(key, now);

  console.warn(
    "[security]",
    JSON.stringify({
      ts: new Date(now).toISOString(),
      action,
      ip,
      ...(path ? { path } : {}),
      ...(username ? { username } : {}),
      ...(detail ? { detail } : {}),
    }),
  );

  if (db) {
    try {
      logActivity(db, {
        userId: input.userId ?? null,
        username,
        action,
        detail,
        meta: {
          ip,
          ...(path ? { path } : {}),
          ...(input.meta ?? {}),
        },
      });
    } catch {
      // Never break request handling due to audit logging errors
    }
  }
}

export function resetSecurityLogThrottleForTests(): void {
  securityLogLastWritten.clear();
}

const PRODUCTION_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://server.arcgisonline.com; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";

export function getBaseSecurityHeaders(isHttps: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  };
  if (isHttps) {
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  }
  return headers;
}

export function applySecurityHeaders(
  headers: Headers,
  opts: { isHttps: boolean; isHtml?: boolean; isProd?: boolean },
): void {
  const base = getBaseSecurityHeaders(opts.isHttps);
  for (const [name, value] of Object.entries(base)) {
    if (!headers.has(name)) {
      headers.set(name, value);
    }
  }
  if (opts.isHtml && opts.isProd && !headers.has("Content-Security-Policy")) {
    headers.set("Content-Security-Policy", PRODUCTION_CSP);
  }
}
