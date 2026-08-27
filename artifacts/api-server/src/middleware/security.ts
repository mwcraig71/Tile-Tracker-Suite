import { timingSafeEqual } from "crypto";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../lib/logger";
import { hasValidSession, isSessionConfigured } from "../lib/session";

// ── Security headers ─────────────────────────────────────────────────────────

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  next();
}

// ── Rate limiting (in-memory sliding window, per IP) ────────────────────────

interface Bucket {
  count: number;
  windowStart: number;
}

export function rateLimit(options: { windowMs: number; max: number; name: string }) {
  const { windowMs, max, name } = options;
  const buckets = new Map<string, Bucket>();

  // Periodically drop stale buckets so the map can't grow unbounded.
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (now - bucket.windowStart > windowMs) buckets.delete(key);
    }
  }, windowMs);
  sweep.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip ?? "unknown";
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || now - bucket.windowStart > windowMs) {
      buckets.set(key, { count: 1, windowStart: now });
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > max) {
      logger.warn({ ip: key, limiter: name }, "Rate limit exceeded");
      res.status(429).json({ error: "Too many requests. Try again shortly." });
      return;
    }
    next();
  };
}

// ── API-key auth ─────────────────────────────────────────────────────────────

const PUBLIC_PATHS: Array<{ method?: string; pattern: RegExp }> = [
  { pattern: /^\/healthz$/ },
  { pattern: /^\/auth\/(?:login|session|logout)$/ },
  // The QR scan flow is intentionally public: anyone who scans a printed QR
  // label can view basic equipment info and report a GPS location.
  { pattern: /^\/scan\/[^/]+$/ },
];

function isPublic(req: Request): boolean {
  return PUBLIC_PATHS.some(
    (p) => p.pattern.test(req.path) && (!p.method || p.method === req.method),
  );
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function providedApiKey(req: Request): string | null {
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const headerKey = req.headers["x-api-key"];
  return bearer ?? (typeof headerKey === "string" ? headerKey : null);
}

export function hasValidApiKey(req: Request): boolean {
  const configuredKey = process.env.APP_API_KEY;
  const provided = providedApiKey(req);
  return Boolean(configuredKey && provided && safeEqual(provided, configuredKey));
}

function firstHeaderValue(value: string | undefined): string | null {
  return value?.split(",", 1)[0]?.trim() || null;
}

function configuredOrigins(): Set<string> {
  return new Set(
    (process.env.ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
}

/**
 * Cookie-authenticated writes need an origin check because Replit's routing
 * proxy may rewrite SameSite=Lax cookies to SameSite=None; Secure.
 */
export function hasTrustedMutationOrigin(req: Request): boolean {
  const fetchSite = req.get("sec-fetch-site");
  if (fetchSite === "same-origin" || fetchSite === "none") return true;
  if (fetchSite === "cross-site") return false;

  const origin = req.get("origin");
  if (!origin) return false;

  const allowed = configuredOrigins();
  if (allowed.has(origin)) return true;

  const forwardedHost = firstHeaderValue(req.get("x-forwarded-host"));
  const host = forwardedHost ?? req.get("host");
  const forwardedProtocol = firstHeaderValue(req.get("x-forwarded-proto"));
  const protocol = forwardedProtocol ?? req.protocol;
  return Boolean(host && origin === `${protocol}://${host}`);
}

function isReadOnlyMethod(method: string): boolean {
  return method === "GET" || method === "HEAD" || method === "OPTIONS";
}

/**
 * Gate every /api route behind a shared API key or signed browser session.
 *
 * The legacy key is supplied via APP_API_KEY. Browser clients can instead
 * authenticate with the signed HTTP-only session created by /auth/login.
 *
 * Fails closed in production when neither authentication path can be
 * validated. In development only, a missing legacy API key keeps the
 * previous bypass behavior with a loud warning.
 */
export function requireApiKey(req: Request, res: Response, next: NextFunction): void {
  if (isPublic(req)) {
    next();
    return;
  }

  if (hasValidApiKey(req)) {
    next();
    return;
  }

  if (hasValidSession(req)) {
    if (!isReadOnlyMethod(req.method) && !hasTrustedMutationOrigin(req)) {
      res.status(403).json({ error: "Forbidden: invalid request origin." });
      return;
    }
    next();
    return;
  }

  const configuredKey = process.env.APP_API_KEY;
  if (!configuredKey) {
    if (isSessionConfigured()) {
      res.status(401).json({ error: "Unauthorized: missing or invalid credentials." });
      return;
    }
    if (process.env.NODE_ENV === "production") {
      res.status(503).json({
        error: "Server is not configured: no authentication method is available.",
      });
      return;
    }
    warnOnceMissingKey();
    next();
    return;
  }

  res.status(401).json({ error: "Unauthorized: missing or invalid credentials." });
}

let warnedMissingKey = false;
function warnOnceMissingKey(): void {
  if (warnedMissingKey) return;
  warnedMissingKey = true;
  logger.warn(
    "APP_API_KEY is not set — API auth is DISABLED (development only). Set APP_API_KEY before exposing this server.",
  );
}
