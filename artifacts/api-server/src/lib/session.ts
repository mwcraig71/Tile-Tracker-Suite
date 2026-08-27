import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import type { Request, Response } from "express";

export const SESSION_COOKIE_NAME = "fieldtrack_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

function sessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  return secret || null;
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function isSessionConfigured(): boolean {
  return Boolean(process.env.APP_PASSWORD && sessionSecret());
}

export function createSessionToken(now = Date.now()): string {
  const secret = sessionSecret();
  if (!secret) throw new Error("SESSION_SECRET is not configured.");

  const expiresAt = now + SESSION_TTL_SECONDS * 1000;
  const payload = `${expiresAt}.${randomBytes(18).toString("base64url")}`;
  return `${payload}.${signature(payload, secret)}`;
}

export function isValidSessionToken(token: string | null | undefined, now = Date.now()): boolean {
  const secret = sessionSecret();
  if (!secret || !token) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [expiresAtText, nonce, providedSignature] = parts;
  const expiresAt = Number(expiresAtText);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now || !nonce || !providedSignature) {
    return false;
  }

  return safeEqual(providedSignature, signature(`${expiresAtText}.${nonce}`, secret));
}

export function getSessionToken(req: Request): string | null {
  const cookies = req.headers.cookie?.split(";") ?? [];
  for (const cookie of cookies) {
    const separator = cookie.indexOf("=");
    if (separator < 0) continue;
    const name = cookie.slice(0, separator).trim();
    if (name === SESSION_COOKIE_NAME) {
      return cookie.slice(separator + 1).trim() || null;
    }
  }
  return null;
}

export function hasValidSession(req: Request): boolean {
  return isSessionConfigured() && isValidSessionToken(getSessionToken(req));
}

function cookieAttributes(maxAge: number): string {
  const attributes = [
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (process.env.NODE_ENV === "production") attributes.push("Secure");
  return attributes.join("; ");
}

export function setSessionCookie(res: Response): void {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=${createSessionToken()}; ${cookieAttributes(SESSION_TTL_SECONDS)}`,
  );
}

export function clearSessionCookie(res: Response): void {
  res.setHeader("Set-Cookie", `${SESSION_COOKIE_NAME}=; ${cookieAttributes(0)}`);
}